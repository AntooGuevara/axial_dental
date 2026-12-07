-- Align the public booking RPC with the browser contract and reject malformed
-- or cross-clinic catalog requests before writing appointment data.

alter table public.appointments
  add column if not exists contact_email text;

alter table public.appointments
  drop constraint if exists appointments_contact_email_check;

alter table public.appointments
  add constraint appointments_contact_email_check
  check (
    contact_email is null
    or (
      char_length(contact_email) <= 320
      and contact_email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    )
  ) not valid;

revoke all on function public.request_public_appointment(
  text,
  text,
  timestamptz,
  text,
  text
) from public, anon, authenticated;

drop function public.request_public_appointment(
  text,
  text,
  timestamptz,
  text,
  text
);

create or replace function public.request_public_appointment(
  patient_name text,
  patient_phone text,
  patient_email text,
  requested_start timestamptz,
  requested_service text,
  comments text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  axial_clinic_id constant uuid := '00000000-0000-0000-0000-000000000001';
  new_appointment_id uuid;
  matched_service_id uuid;
  normalized_name text := regexp_replace(btrim(coalesce(patient_name, '')), '\s+', ' ', 'g');
  normalized_phone text := btrim(coalesce(patient_phone, ''));
  normalized_email text := lower(btrim(coalesce(patient_email, '')));
  normalized_service text := btrim(coalesce(requested_service, ''));
  normalized_comments text := nullif(btrim(coalesce(comments, '')), '');
begin
  if char_length(normalized_name) not between 2 and 120 then
    raise exception 'Nombre inválido' using errcode = '22023';
  end if;

  if char_length(normalized_phone) > 30
    or char_length(regexp_replace(normalized_phone, '[^0-9]', '', 'g'))
      not between 7 and 15
  then
    raise exception 'Teléfono inválido' using errcode = '22023';
  end if;

  if char_length(normalized_email) > 320
    or normalized_email !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  then
    raise exception 'Correo inválido' using errcode = '22023';
  end if;

  if requested_start is null
    or requested_start <= now()
    or requested_start > now() + interval '1 year'
  then
    raise exception 'Fecha de cita inválida' using errcode = '22023';
  end if;

  if char_length(coalesce(normalized_comments, '')) > 1000 then
    raise exception 'Los comentarios exceden el límite permitido'
      using errcode = '22023';
  end if;

  select id into matched_service_id
  from public.services
  where clinic_id = axial_clinic_id
    and name = normalized_service
    and active = true
  limit 1;

  if matched_service_id is null then
    raise exception 'Servicio no disponible' using errcode = '22023';
  end if;

  insert into public.appointments (
    clinic_id,
    service_id,
    contact_name,
    contact_phone,
    contact_email,
    starts_at,
    status,
    reason,
    notes,
    source
  )
  values (
    axial_clinic_id,
    matched_service_id,
    normalized_name,
    normalized_phone,
    normalized_email,
    requested_start,
    'pending',
    normalized_service,
    normalized_comments,
    'website'
  )
  returning id into new_appointment_id;

  return new_appointment_id;
end;
$$;

revoke all on function public.request_public_appointment(
  text,
  text,
  text,
  timestamptz,
  text,
  text
) from public;

grant execute on function public.request_public_appointment(
  text,
  text,
  text,
  timestamptz,
  text,
  text
) to anon, authenticated;

drop policy if exists "public reads active services" on public.services;
create policy "public reads active axial services"
on public.services
for select
to anon
using (
  active = true
  and clinic_id = '00000000-0000-0000-0000-000000000001'
);
