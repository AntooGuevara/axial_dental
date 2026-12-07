-- Controlled appointment status transitions with role checks and audit history.

create table public.appointment_status_events (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  appointment_id uuid not null references public.appointments(id),
  from_status public.appointment_status not null,
  to_status public.appointment_status not null,
  reason text check (reason is null or char_length(reason) <= 500),
  source text not null default 'system'
    check (source in ('manual', 'system')),
  performed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (from_status <> to_status)
);

create index appointment_status_events_appointment_created_idx
  on public.appointment_status_events (appointment_id, created_at desc);

alter table public.appointment_status_events enable row level security;

create policy "staff read appointment status events"
  on public.appointment_status_events
  for select to authenticated
  using (
    private.has_clinic_role(
      clinic_id,
      array['admin', 'doctor', 'receptionist']::public.clinic_role[]
    )
  );

create or replace function private.validate_initial_appointment_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status not in (
    'pending'::public.appointment_status,
    'confirmed'::public.appointment_status,
    'waiting'::public.appointment_status
  ) then
    raise exception 'New appointments require an initial scheduling status'
      using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.validate_initial_appointment_status()
  from public;

drop trigger if exists validate_initial_appointment_status
  on public.appointments;
create trigger validate_initial_appointment_status
  before insert on public.appointments
  for each row
  execute function private.validate_initial_appointment_status();

create or replace function private.audit_appointment_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  audit_reason text := nullif(
    current_setting('axial.appointment_status_reason', true),
    ''
  );
  audit_source text := coalesce(
    nullif(current_setting('axial.appointment_status_source', true), ''),
    'system'
  );
begin
  if new.status is distinct from old.status then
    insert into public.appointment_status_events (
      clinic_id,
      appointment_id,
      from_status,
      to_status,
      reason,
      source,
      performed_by
    )
    values (
      new.clinic_id,
      new.id,
      old.status,
      new.status,
      audit_reason,
      audit_source,
      (select auth.uid())
    );
  end if;
  return new;
end;
$$;

revoke all on function private.audit_appointment_status_change() from public;

drop trigger if exists audit_appointment_status_change
  on public.appointments;
create trigger audit_appointment_status_change
  after update of status on public.appointments
  for each row
  execute function private.audit_appointment_status_change();

-- Keep normal appointment editing available, but reserve status for RPCs.
revoke update on public.appointments from authenticated;
grant update (
  patient_id,
  service_id,
  contact_name,
  contact_phone,
  starts_at,
  duration_minutes,
  reason,
  notes
) on public.appointments to authenticated;

create or replace function public.transition_appointment_status(
  target_appointment_id uuid,
  expected_current_status public.appointment_status,
  next_status public.appointment_status,
  transition_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_clinic_id uuid;
  current_appointment_status public.appointment_status;
  appointment_starts_at timestamptz;
  normalized_reason text := nullif(
    regexp_replace(btrim(coalesce(transition_reason, '')), '\s+', ' ', 'g'),
    ''
  );
  transition_is_valid boolean := false;
begin
  if normalized_reason is not null
    and char_length(normalized_reason) > 500
  then
    raise exception 'Transition reason cannot exceed 500 characters'
      using errcode = '22023';
  end if;

  select clinic_id, status, starts_at
    into target_clinic_id, current_appointment_status, appointment_starts_at
  from public.appointments
  where id = target_appointment_id
    and private.has_clinic_role(
      clinic_id,
      array['admin', 'doctor', 'receptionist']::public.clinic_role[]
    )
  for update;

  if target_clinic_id is null then
    raise exception 'Appointment not found or staff role required'
      using errcode = '42501';
  end if;

  if current_appointment_status <> expected_current_status then
    raise exception 'Appointment status changed concurrently'
      using errcode = '40001';
  end if;

  transition_is_valid := case current_appointment_status
    when 'pending' then next_status in (
      'confirmed'::public.appointment_status,
      'waiting'::public.appointment_status,
      'cancelled'::public.appointment_status,
      'no_show'::public.appointment_status
    )
    when 'confirmed' then next_status in (
      'waiting'::public.appointment_status,
      'in_progress'::public.appointment_status,
      'cancelled'::public.appointment_status,
      'no_show'::public.appointment_status
    )
    when 'waiting' then next_status in (
      'in_progress'::public.appointment_status,
      'cancelled'::public.appointment_status,
      'no_show'::public.appointment_status
    )
    when 'in_progress' then next_status in (
      'completed'::public.appointment_status,
      'cancelled'::public.appointment_status
    )
    else false
  end;

  if not transition_is_valid then
    raise exception 'Invalid appointment status transition'
      using errcode = '22023';
  end if;

  if (
    current_appointment_status = 'in_progress'::public.appointment_status
    or next_status in (
      'in_progress'::public.appointment_status,
      'completed'::public.appointment_status
    )
  ) and not private.has_clinic_role(
    target_clinic_id,
    array['admin', 'doctor']::public.clinic_role[]
  ) then
    raise exception 'Clinical role required for this transition'
      using errcode = '42501';
  end if;

  if next_status = 'no_show'::public.appointment_status
    and appointment_starts_at > now()
  then
    raise exception 'Future appointments cannot be marked as no-show'
      using errcode = '22007';
  end if;

  if next_status in (
    'cancelled'::public.appointment_status,
    'no_show'::public.appointment_status
  ) and (
    normalized_reason is null
    or char_length(normalized_reason) < 5
  ) then
    raise exception 'Cancellation and no-show transitions require a reason'
      using errcode = '23514';
  end if;

  perform set_config(
    'axial.appointment_status_reason',
    coalesce(normalized_reason, ''),
    true
  );
  perform set_config('axial.appointment_status_source', 'manual', true);

  update public.appointments
  set status = next_status
  where id = target_appointment_id
    and clinic_id = target_clinic_id;

  return jsonb_build_object(
    'appointmentId', target_appointment_id,
    'previousStatus', current_appointment_status,
    'status', next_status
  );
end;
$$;

revoke all on function public.transition_appointment_status(
  uuid,
  public.appointment_status,
  public.appointment_status,
  text
) from public, anon;
grant execute on function public.transition_appointment_status(
  uuid,
  public.appointment_status,
  public.appointment_status,
  text
) to authenticated;
