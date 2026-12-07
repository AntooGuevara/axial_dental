-- Controlled service deactivation, reactivation and safe hard deletion.

create table public.service_status_events (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  service_id uuid not null,
  service_name text not null,
  action text not null
    check (action in ('deactivated', 'reactivated', 'deleted')),
  reason text not null check (char_length(btrim(reason)) between 5 and 500),
  appointment_references integer not null default 0
    check (appointment_references >= 0),
  treatment_plan_references integer not null default 0
    check (treatment_plan_references >= 0),
  performed_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create index service_status_events_service_created_idx
  on public.service_status_events (service_id, created_at desc);

alter table public.service_status_events enable row level security;

create policy "admins read service status events"
  on public.service_status_events
  for select to authenticated
  using (
    private.has_clinic_role(
      clinic_id,
      array['admin']::public.clinic_role[]
    )
  );

drop policy if exists "members read services" on public.services;
create policy "members read active services"
  on public.services
  for select to authenticated
  using (
    active
    and private.is_clinic_member(clinic_id)
  );

create policy "admins read inactive services"
  on public.services
  for select to authenticated
  using (
    private.has_clinic_role(
      clinic_id,
      array['admin']::public.clinic_role[]
    )
  );

create or replace function private.protect_service_status()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if not new.active then
      raise exception 'New services must be active'
        using errcode = '42501';
    end if;
    return new;
  end if;

  if new.id <> old.id
    or new.clinic_id <> old.clinic_id
    or new.created_at <> old.created_at
    or (
      new.active is distinct from old.active
      and coalesce(
        current_setting('axial.allow_service_status_change', true),
        'off'
      ) <> 'on'
    )
  then
    raise exception 'Protected service fields cannot be changed directly'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function private.protect_service_status() from public;

drop trigger if exists protect_service_status on public.services;
create trigger protect_service_status
  before insert or update on public.services
  for each row
  execute function private.protect_service_status();

revoke delete on public.services from authenticated;

create or replace function public.get_service_removal_impact(
  target_service_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  target_clinic_id uuid;
  service_is_active boolean;
  appointment_count integer;
  treatment_plan_count integer;
begin
  select clinic_id, active
    into target_clinic_id, service_is_active
  from public.services
  where id = target_service_id
    and private.has_clinic_role(
      clinic_id,
      array['admin']::public.clinic_role[]
    );

  if target_clinic_id is null then
    raise exception 'Service not found or administrator role required'
      using errcode = '42501';
  end if;

  select count(*)::integer into appointment_count
  from public.appointments
  where service_id = target_service_id;

  select count(*)::integer into treatment_plan_count
  from public.treatment_plan_items
  where service_id = target_service_id;

  return jsonb_build_object(
    'active', service_is_active,
    'appointmentReferences', appointment_count,
    'treatmentPlanReferences', treatment_plan_count,
    'canDelete', appointment_count = 0 and treatment_plan_count = 0
  );
end;
$$;

revoke all on function public.get_service_removal_impact(uuid)
  from public, anon;
grant execute on function public.get_service_removal_impact(uuid)
  to authenticated;

create or replace function public.manage_service_status(
  target_service_id uuid,
  requested_action text,
  action_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_clinic_id uuid;
  target_service_name text;
  service_is_active boolean;
  appointment_count integer;
  treatment_plan_count integer;
  normalized_reason text := regexp_replace(
    btrim(coalesce(action_reason, '')),
    '\s+',
    ' ',
    'g'
  );
begin
  if requested_action is null
    or requested_action not in ('deactivate', 'reactivate', 'delete')
  then
    raise exception 'Unsupported service action' using errcode = '22023';
  end if;

  if char_length(normalized_reason) not between 5 and 500 then
    raise exception 'A reason between 5 and 500 characters is required'
      using errcode = '22023';
  end if;

  select clinic_id, name, active
    into target_clinic_id, target_service_name, service_is_active
  from public.services
  where id = target_service_id
    and private.has_clinic_role(
      clinic_id,
      array['admin']::public.clinic_role[]
    )
  for update;

  if target_clinic_id is null then
    raise exception 'Service not found or administrator role required'
      using errcode = '42501';
  end if;

  select count(*)::integer into appointment_count
  from public.appointments
  where service_id = target_service_id;

  select count(*)::integer into treatment_plan_count
  from public.treatment_plan_items
  where service_id = target_service_id;

  if requested_action = 'delete'
    and (appointment_count > 0 or treatment_plan_count > 0)
  then
    raise exception 'Referenced services cannot be deleted'
      using errcode = '23503';
  end if;

  if requested_action = 'deactivate' and not service_is_active then
    raise exception 'Service is already inactive' using errcode = '55000';
  end if;

  if requested_action = 'reactivate' and service_is_active then
    raise exception 'Service is already active' using errcode = '55000';
  end if;

  if requested_action in ('deactivate', 'reactivate') then
    perform set_config('axial.allow_service_status_change', 'on', true);
    update public.services
    set active = requested_action = 'reactivate'
    where id = target_service_id
      and clinic_id = target_clinic_id;
  else
    delete from public.services
    where id = target_service_id
      and clinic_id = target_clinic_id;
  end if;

  insert into public.service_status_events (
    clinic_id,
    service_id,
    service_name,
    action,
    reason,
    appointment_references,
    treatment_plan_references,
    performed_by
  )
  values (
    target_clinic_id,
    target_service_id,
    target_service_name,
    case requested_action
      when 'deactivate' then 'deactivated'
      when 'reactivate' then 'reactivated'
      else 'deleted'
    end,
    normalized_reason,
    appointment_count,
    treatment_plan_count,
    (select auth.uid())
  );

  return jsonb_build_object(
    'serviceId', target_service_id,
    'action', requested_action,
    'appointmentReferences', appointment_count,
    'treatmentPlanReferences', treatment_plan_count
  );
end;
$$;

revoke all on function public.manage_service_status(uuid, text, text)
  from public, anon;
grant execute on function public.manage_service_status(uuid, text, text)
  to authenticated;
