-- Harden patient writes and support indexed directory searches.

create extension if not exists pg_trgm;

alter table public.patients
  alter column created_by set default auth.uid();

alter table public.patients
  add constraint patients_full_name_length_check
    check (char_length(btrim(full_name)) between 2 and 160) not valid,
  add constraint patients_phone_length_check
    check (
      char_length(btrim(phone)) <= 30
      and char_length(regexp_replace(phone, '[^0-9]', '', 'g')) between 7 and 15
    ) not valid,
  add constraint patients_whatsapp_length_check
    check (
      whatsapp is null
      or (
        char_length(btrim(whatsapp)) <= 30
        and char_length(
          regexp_replace(whatsapp, '[^0-9]', '', 'g')
        ) between 7 and 15
      )
    ) not valid,
  add constraint patients_email_length_check
    check (email is null or char_length(email) <= 320) not valid,
  add constraint patients_address_length_check
    check (address is null or char_length(address) <= 500) not valid;

create index if not exists patients_full_name_trgm_idx
  on public.patients using gin (full_name gin_trgm_ops);

create index if not exists patients_phone_trgm_idx
  on public.patients using gin (phone gin_trgm_ops);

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
  then
    raise exception 'Patient identity and ownership fields are immutable'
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

drop policy if exists "staff create patients" on public.patients;
create policy "staff create patients" on public.patients
  for insert to authenticated with check (
    private.has_clinic_role(
      clinic_id,
      array['admin', 'doctor', 'receptionist']::public.clinic_role[]
    )
    and created_by = (select auth.uid())
  );
