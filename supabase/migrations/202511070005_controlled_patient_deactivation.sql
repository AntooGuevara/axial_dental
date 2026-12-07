-- Controlled soft-deactivation with appointment cleanup and an audit trail.

create table public.patient_status_events (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid not null references public.patients(id),
  action text not null check (action in ('deactivated', 'reactivated')),
  reason text not null check (char_length(btrim(reason)) between 5 and 500),
  affected_appointments integer not null default 0
    check (affected_appointments >= 0),
  affected_appointment_ids uuid[] not null default '{}',
  performed_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  check (affected_appointments = cardinality(affected_appointment_ids))
);

create index patient_status_events_patient_created_idx
  on public.patient_status_events (patient_id, created_at desc);

create index appointments_open_patient_idx
  on public.appointments (patient_id)
  where status in ('pending', 'confirmed', 'waiting', 'in_progress');

alter table public.patient_status_events enable row level security;

create policy "admins read patient status events"
  on public.patient_status_events
  for select to authenticated
  using (
    private.has_clinic_role(
      clinic_id,
      array['admin']::public.clinic_role[]
    )
  );

create or replace function private.protect_patient_immutable_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id <> old.id
    or new.clinic_id <> old.clinic_id
    or new.created_by is distinct from old.created_by
    or new.created_at <> old.created_at
    or (
      new.active is distinct from old.active
      and coalesce(
        current_setting('axial.allow_patient_status_change', true),
        'off'
      ) <> 'on'
    )
  then
    raise exception 'Protected patient fields cannot be changed directly'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function private.protect_patient_immutable_fields() from public;

drop trigger if exists protect_patient_immutable_fields on public.patients;
create trigger protect_patient_immutable_fields
  before update on public.patients
  for each row execute function private.protect_patient_immutable_fields();

create or replace function private.require_active_patient_for_open_appointment()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.patient_id is not null
    and new.status in (
      'pending'::public.appointment_status,
      'confirmed'::public.appointment_status,
      'waiting'::public.appointment_status,
      'in_progress'::public.appointment_status
    )
  then
    perform 1
    from public.patients
    where id = new.patient_id
      and clinic_id = new.clinic_id
      and active = true
    for key share;

    if not found then
      raise exception 'Open appointments require an active patient'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function private.require_active_patient_for_open_appointment()
  from public;

drop trigger if exists require_active_patient_for_open_appointment
  on public.appointments;
create trigger require_active_patient_for_open_appointment
  before insert or update of patient_id, clinic_id, status
  on public.appointments
  for each row
  execute function private.require_active_patient_for_open_appointment();

create or replace function public.deactivate_patient(
  target_patient_id uuid,
  deactivation_reason text,
  cancel_open_appointments boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_clinic_id uuid;
  patient_is_active boolean;
  open_appointment_count integer;
  cancelled_appointment_ids uuid[] := '{}';
  cancelled_appointment_count integer := 0;
  normalized_reason text := regexp_replace(
    btrim(deactivation_reason),
    '\s+',
    ' ',
    'g'
  );
begin
  if deactivation_reason is null
    or char_length(normalized_reason) not between 5 and 500
  then
    raise exception 'A deactivation reason between 5 and 500 characters is required'
      using errcode = '22023';
  end if;

  select clinic_id, active
    into target_clinic_id, patient_is_active
  from public.patients
  where id = target_patient_id
    and private.has_clinic_role(
      clinic_id,
      array['admin']::public.clinic_role[]
    )
  for update;

  if target_clinic_id is null then
    raise exception 'Patient not found or administrator role required'
      using errcode = '42501';
  end if;

  if not patient_is_active then
    raise exception 'Patient is already inactive' using errcode = '55000';
  end if;

  select count(*)::integer
    into open_appointment_count
  from public.appointments
  where patient_id = target_patient_id
    and clinic_id = target_clinic_id
    and status in (
      'pending'::public.appointment_status,
      'confirmed'::public.appointment_status,
      'waiting'::public.appointment_status,
      'in_progress'::public.appointment_status
    );

  if open_appointment_count > 0
    and not coalesce(cancel_open_appointments, false)
  then
    raise exception 'Open appointments must be cancelled explicitly'
      using errcode = '23514';
  end if;

  if open_appointment_count > 0 then
    with cancelled as (
      update public.appointments
      set status = 'cancelled'::public.appointment_status
      where patient_id = target_patient_id
        and clinic_id = target_clinic_id
        and status in (
          'pending'::public.appointment_status,
          'confirmed'::public.appointment_status,
          'waiting'::public.appointment_status,
          'in_progress'::public.appointment_status
        )
      returning id
    )
    select coalesce(array_agg(id), '{}'::uuid[])
      into cancelled_appointment_ids
    from cancelled;

    cancelled_appointment_count := cardinality(cancelled_appointment_ids);
  end if;

  perform set_config('axial.allow_patient_status_change', 'on', true);

  update public.patients
  set active = false
  where id = target_patient_id
    and clinic_id = target_clinic_id;

  insert into public.patient_status_events (
    clinic_id,
    patient_id,
    action,
    reason,
    affected_appointments,
    affected_appointment_ids,
    performed_by
  )
  values (
    target_clinic_id,
    target_patient_id,
    'deactivated',
    normalized_reason,
    cancelled_appointment_count,
    cancelled_appointment_ids,
    (select auth.uid())
  );

  return jsonb_build_object(
    'patientId', target_patient_id,
    'cancelledAppointments', cancelled_appointment_count
  );
end;
$$;

revoke all on function public.deactivate_patient(uuid, text, boolean)
  from public, anon;
grant execute on function public.deactivate_patient(uuid, text, boolean)
  to authenticated;
