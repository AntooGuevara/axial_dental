-- Preserve the scheduling snapshot once an appointment reaches a terminal state.

create or replace function private.protect_terminal_appointment()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status in (
    'completed'::public.appointment_status,
    'cancelled'::public.appointment_status,
    'no_show'::public.appointment_status
  ) and (
    new.clinic_id is distinct from old.clinic_id
    or new.patient_id is distinct from old.patient_id
    or new.service_id is distinct from old.service_id
    or new.contact_name is distinct from old.contact_name
    or new.contact_phone is distinct from old.contact_phone
    or new.starts_at is distinct from old.starts_at
    or new.duration_minutes is distinct from old.duration_minutes
    or new.status is distinct from old.status
    or new.reason is distinct from old.reason
    or new.notes is distinct from old.notes
    or new.source is distinct from old.source
    or new.created_by is distinct from old.created_by
    or new.created_at is distinct from old.created_at
  ) then
    raise exception 'Terminal appointments are immutable'
      using errcode = '55000';
  end if;
  return new;
end;
$$;

revoke all on function private.protect_terminal_appointment() from public;

drop trigger if exists protect_terminal_appointment on public.appointments;
create trigger protect_terminal_appointment
  before update on public.appointments
  for each row
  execute function private.protect_terminal_appointment();
