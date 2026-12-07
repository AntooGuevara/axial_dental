-- Secure public booking entry point. This avoids granting anonymous users
-- direct INSERT access to the appointments table.

create or replace function public.request_public_appointment(
  patient_name text,
  patient_phone text,
  requested_start timestamptz,
  requested_service text,
  comments text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_appointment_id uuid;
  matched_service_id uuid;
begin
  if length(trim(patient_name)) < 2 or length(patient_name) > 120 then
    raise exception 'Nombre inválido';
  end if;
  if length(trim(patient_phone)) < 7 or length(patient_phone) > 30 then
    raise exception 'Teléfono inválido';
  end if;
  if requested_start <= now() then
    raise exception 'La cita debe estar en el futuro';
  end if;
  if length(coalesce(comments, '')) > 1000 then
    raise exception 'Los comentarios exceden el límite permitido';
  end if;

  select id into matched_service_id
  from public.services
  where clinic_id = '00000000-0000-0000-0000-000000000001'
    and name = requested_service
    and active = true
  limit 1;

  insert into public.appointments (
    clinic_id,
    service_id,
    contact_name,
    contact_phone,
    starts_at,
    status,
    reason,
    notes,
    source
  )
  values (
    '00000000-0000-0000-0000-000000000001',
    matched_service_id,
    trim(patient_name),
    trim(patient_phone),
    requested_start,
    'pending',
    trim(requested_service),
    nullif(trim(coalesce(comments, '')), ''),
    'website'
  )
  returning id into new_appointment_id;

  return new_appointment_id;
end;
$$;

revoke all on function public.request_public_appointment(
  text,
  text,
  timestamptz,
  text,
  text
) from public;

grant execute on function public.request_public_appointment(
  text,
  text,
  timestamptz,
  text,
  text
) to anon, authenticated;
