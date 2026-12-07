-- Axial Dental relational schema.
-- Apply with the Supabase SQL editor or `supabase db push`.

create extension if not exists pgcrypto;

create type public.clinic_role as enum ('admin', 'doctor', 'receptionist');
create type public.patient_sex as enum ('female', 'male', 'other', 'unspecified');
create type public.appointment_status as enum (
  'pending',
  'confirmed',
  'waiting',
  'in_progress',
  'completed',
  'cancelled',
  'no_show'
);
create type public.tooth_condition as enum (
  'healthy',
  'caries',
  'resin',
  'extraction',
  'missing',
  'crown',
  'implant',
  'endodontics'
);
create type public.treatment_plan_status as enum (
  'draft',
  'proposed',
  'accepted',
  'in_progress',
  'completed',
  'cancelled'
);

create table public.clinics (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  email text,
  address text,
  timezone text not null default 'America/Mexico_City',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.clinic_members (
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.clinic_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (clinic_id, user_id)
);

create table public.patients (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  record_number bigint generated always as identity,
  full_name text not null,
  birth_date date,
  phone text not null,
  whatsapp text,
  email text,
  sex public.patient_sex not null default 'unspecified',
  address text,
  active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (clinic_id, record_number)
);

create index patients_clinic_name_idx
  on public.patients (clinic_id, full_name);
create index patients_clinic_phone_idx
  on public.patients (clinic_id, phone);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null,
  description text,
  category text,
  min_price numeric(12, 2) not null check (min_price >= 0),
  max_price numeric(12, 2),
  duration_minutes integer not null default 60 check (duration_minutes > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (clinic_id, name),
  check (max_price is null or max_price >= min_price)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid references public.patients(id) on delete set null,
  service_id uuid references public.services(id) on delete set null,
  contact_name text,
  contact_phone text,
  starts_at timestamptz not null,
  duration_minutes integer not null default 60 check (duration_minutes > 0),
  status public.appointment_status not null default 'pending',
  reason text,
  notes text,
  source text not null default 'admin',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (patient_id is not null or contact_name is not null)
);

create index appointments_clinic_start_idx
  on public.appointments (clinic_id, starts_at);
create index appointments_patient_idx
  on public.appointments (patient_id, starts_at desc);

create table public.medical_histories (
  patient_id uuid primary key references public.patients(id) on delete cascade,
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  consultation_reason text,
  chronic_conditions text[] not null default '{}',
  chronic_condition_details text,
  current_medications text,
  dental_history text,
  blood_pressure text,
  weight_kg numeric(5, 2),
  temperature_c numeric(4, 1),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.patient_allergies (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  allergen text not null,
  reaction text,
  active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index allergies_patient_idx
  on public.patient_allergies (patient_id, active);

create table public.clinical_records (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  appointment_id uuid references public.appointments(id) on delete set null,
  doctor_id uuid references public.profiles(id) on delete set null,
  diagnosis text,
  clinical_notes text,
  patient_instructions text,
  outcome text,
  next_review_date date,
  status text not null default 'draft' check (status in ('draft', 'completed')),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index clinical_records_patient_idx
  on public.clinical_records (patient_id, created_at desc);

create table public.odontogram_entries (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  clinical_record_id uuid references public.clinical_records(id) on delete cascade,
  tooth_number smallint not null check (tooth_number between 11 and 48),
  condition public.tooth_condition not null,
  surfaces text[] not null default '{}',
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (clinical_record_id, tooth_number)
);

create table public.treatment_plans (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  clinical_record_id uuid references public.clinical_records(id) on delete set null,
  status public.treatment_plan_status not null default 'draft',
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.treatment_plan_items (
  id uuid primary key default gen_random_uuid(),
  treatment_plan_id uuid not null references public.treatment_plans(id) on delete cascade,
  service_id uuid references public.services(id) on delete set null,
  service_name text not null,
  quantity integer not null default 1 check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  tooth_number smallint,
  notes text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.clinical_files (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  clinical_record_id uuid references public.clinical_records(id) on delete set null,
  storage_path text not null unique,
  original_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  category text not null check (category in ('xray', 'photo', 'pdf', 'other')),
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create schema if not exists private;

create or replace function private.is_clinic_member(target_clinic_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.clinic_members
    where clinic_id = target_clinic_id
      and user_id = auth.uid()
      and active = true
  );
$$;

create or replace function private.has_clinic_role(
  target_clinic_id uuid,
  allowed_roles public.clinic_role[]
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.clinic_members
    where clinic_id = target_clinic_id
      and user_id = auth.uid()
      and role = any(allowed_roles)
      and active = true
  );
$$;

revoke all on function private.is_clinic_member(uuid) from public;
revoke all on function private.has_clinic_role(uuid, public.clinic_role[]) from public;
grant usage on schema private to authenticated;
grant execute on function private.is_clinic_member(uuid) to authenticated;
grant execute on function private.has_clinic_role(uuid, public.clinic_role[]) to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger clinics_updated_at before update on public.clinics
  for each row execute function public.set_updated_at();
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger patients_updated_at before update on public.patients
  for each row execute function public.set_updated_at();
create trigger services_updated_at before update on public.services
  for each row execute function public.set_updated_at();
create trigger appointments_updated_at before update on public.appointments
  for each row execute function public.set_updated_at();
create trigger clinical_records_updated_at before update on public.clinical_records
  for each row execute function public.set_updated_at();
create trigger odontogram_entries_updated_at before update on public.odontogram_entries
  for each row execute function public.set_updated_at();
create trigger treatment_plans_updated_at before update on public.treatment_plans
  for each row execute function public.set_updated_at();

alter table public.clinics enable row level security;
alter table public.profiles enable row level security;
alter table public.clinic_members enable row level security;
alter table public.patients enable row level security;
alter table public.services enable row level security;
alter table public.appointments enable row level security;
alter table public.medical_histories enable row level security;
alter table public.patient_allergies enable row level security;
alter table public.clinical_records enable row level security;
alter table public.odontogram_entries enable row level security;
alter table public.treatment_plans enable row level security;
alter table public.treatment_plan_items enable row level security;
alter table public.clinical_files enable row level security;

create policy "members read clinic" on public.clinics
  for select to authenticated using (private.is_clinic_member(id));
create policy "admins update clinic" on public.clinics
  for update to authenticated
  using (private.has_clinic_role(id, array['admin']::public.clinic_role[]))
  with check (private.has_clinic_role(id, array['admin']::public.clinic_role[]));

create policy "users read accessible profiles" on public.profiles
  for select to authenticated using (
    id = auth.uid() or exists (
      select 1
      from public.clinic_members mine
      join public.clinic_members theirs on theirs.clinic_id = mine.clinic_id
      where mine.user_id = auth.uid() and theirs.user_id = profiles.id
        and mine.active and theirs.active
    )
  );
create policy "users update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "members read memberships" on public.clinic_members
  for select to authenticated using (private.is_clinic_member(clinic_id));
create policy "admins manage memberships" on public.clinic_members
  for all to authenticated
  using (private.has_clinic_role(clinic_id, array['admin']::public.clinic_role[]))
  with check (private.has_clinic_role(clinic_id, array['admin']::public.clinic_role[]));

create policy "members read patients" on public.patients
  for select to authenticated using (private.is_clinic_member(clinic_id));
create policy "staff create patients" on public.patients
  for insert to authenticated with check (
    private.has_clinic_role(
      clinic_id,
      array['admin', 'doctor', 'receptionist']::public.clinic_role[]
    )
  );
create policy "staff update patients" on public.patients
  for update to authenticated
  using (private.is_clinic_member(clinic_id))
  with check (private.is_clinic_member(clinic_id));

create policy "members read services" on public.services
  for select to authenticated using (private.is_clinic_member(clinic_id));
create policy "admins manage services" on public.services
  for all to authenticated
  using (private.has_clinic_role(clinic_id, array['admin']::public.clinic_role[]))
  with check (private.has_clinic_role(clinic_id, array['admin']::public.clinic_role[]));

create policy "members read appointments" on public.appointments
  for select to authenticated using (private.is_clinic_member(clinic_id));
create policy "staff manage appointments" on public.appointments
  for all to authenticated
  using (
    private.has_clinic_role(
      clinic_id,
      array['admin', 'doctor', 'receptionist']::public.clinic_role[]
    )
  )
  with check (
    private.has_clinic_role(
      clinic_id,
      array['admin', 'doctor', 'receptionist']::public.clinic_role[]
    )
  );

create policy "clinical staff manage histories" on public.medical_histories
  for all to authenticated
  using (
    private.has_clinic_role(clinic_id, array['admin', 'doctor']::public.clinic_role[])
  )
  with check (
    private.has_clinic_role(clinic_id, array['admin', 'doctor']::public.clinic_role[])
  );
create policy "clinical staff manage allergies" on public.patient_allergies
  for all to authenticated
  using (
    private.has_clinic_role(clinic_id, array['admin', 'doctor']::public.clinic_role[])
  )
  with check (
    private.has_clinic_role(clinic_id, array['admin', 'doctor']::public.clinic_role[])
  );
create policy "clinical staff manage records" on public.clinical_records
  for all to authenticated
  using (
    private.has_clinic_role(clinic_id, array['admin', 'doctor']::public.clinic_role[])
  )
  with check (
    private.has_clinic_role(clinic_id, array['admin', 'doctor']::public.clinic_role[])
  );
create policy "clinical staff manage odontogram" on public.odontogram_entries
  for all to authenticated
  using (
    private.has_clinic_role(clinic_id, array['admin', 'doctor']::public.clinic_role[])
  )
  with check (
    private.has_clinic_role(clinic_id, array['admin', 'doctor']::public.clinic_role[])
  );
create policy "clinical staff manage plans" on public.treatment_plans
  for all to authenticated
  using (
    private.has_clinic_role(clinic_id, array['admin', 'doctor']::public.clinic_role[])
  )
  with check (
    private.has_clinic_role(clinic_id, array['admin', 'doctor']::public.clinic_role[])
  );
create policy "clinical staff manage plan items" on public.treatment_plan_items
  for all to authenticated
  using (
    exists (
      select 1 from public.treatment_plans plan
      where plan.id = treatment_plan_id
        and private.has_clinic_role(
          plan.clinic_id,
          array['admin', 'doctor']::public.clinic_role[]
        )
    )
  )
  with check (
    exists (
      select 1 from public.treatment_plans plan
      where plan.id = treatment_plan_id
        and private.has_clinic_role(
          plan.clinic_id,
          array['admin', 'doctor']::public.clinic_role[]
        )
    )
  );
create policy "clinical staff manage files" on public.clinical_files
  for all to authenticated
  using (
    private.has_clinic_role(clinic_id, array['admin', 'doctor']::public.clinic_role[])
  )
  with check (
    private.has_clinic_role(clinic_id, array['admin', 'doctor']::public.clinic_role[])
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'clinical-files',
  'clinical-files',
  false,
  20971520,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "clinical staff read private files" on storage.objects
  for select to authenticated using (
    bucket_id = 'clinical-files'
    and private.has_clinic_role(
      ((storage.foldername(name))[1])::uuid,
      array['admin', 'doctor']::public.clinic_role[]
    )
  );
create policy "clinical staff upload private files" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'clinical-files'
    and private.has_clinic_role(
      ((storage.foldername(name))[1])::uuid,
      array['admin', 'doctor']::public.clinic_role[]
    )
  );
create policy "clinical staff delete private files" on storage.objects
  for delete to authenticated using (
    bucket_id = 'clinical-files'
    and private.has_clinic_role(
      ((storage.foldername(name))[1])::uuid,
      array['admin', 'doctor']::public.clinic_role[]
    )
  );

insert into public.clinics (id, name, phone, email, timezone)
values (
  '00000000-0000-0000-0000-000000000001',
  'Axial Dental',
  '+52 55 4820 1902',
  'contacto@axialdental.mx',
  'America/Mexico_City'
)
on conflict (id) do nothing;

insert into public.services (
  clinic_id,
  name,
  category,
  min_price,
  max_price,
  duration_minutes
)
values
  ('00000000-0000-0000-0000-000000000001', 'Limpieza', 'Prevención', 600, null, 60),
  ('00000000-0000-0000-0000-000000000001', 'Endodoncia', 'Restauración', 3500, null, 90),
  ('00000000-0000-0000-0000-000000000001', 'Resinas', 'Restauración', 1000, null, 60),
  ('00000000-0000-0000-0000-000000000001', 'Prótesis fija', 'Prótesis', 4500, null, 60),
  ('00000000-0000-0000-0000-000000000001', 'Blanqueamiento', 'Estética', 2500, null, 60),
  ('00000000-0000-0000-0000-000000000001', 'Prótesis removible', 'Prótesis', 3000, null, 60),
  ('00000000-0000-0000-0000-000000000001', 'Guarda oclusal', 'Prevención', 600, null, 45),
  ('00000000-0000-0000-0000-000000000001', 'Brackets', 'Ortodoncia', 5000, null, 60),
  ('00000000-0000-0000-0000-000000000001', 'Carillas de resina', 'Estética', 1000, 2000, 60),
  ('00000000-0000-0000-0000-000000000001', 'Tratamiento periodontal', 'Periodoncia', 1500, null, 60),
  ('00000000-0000-0000-0000-000000000001', 'Implantes', 'Cirugía', 25000, null, 90),
  ('00000000-0000-0000-0000-000000000001', 'Extracción', 'Cirugía', 800, 2500, 60)
on conflict (clinic_id, name) do update set
  category = excluded.category,
  min_price = excluded.min_price,
  max_price = excluded.max_price,
  duration_minutes = excluded.duration_minutes,
  active = true;
