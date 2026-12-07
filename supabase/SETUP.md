# Axial Dental — Supabase setup

The project is connected to Supabase, but schema migrations require database
owner privileges. Do not expose the database password or service-role key in
the browser.

## 1. Apply the schema

Open **Supabase Dashboard → SQL Editor → New query**, paste the complete
contents of:

```text
supabase/migrations/202511070001_axial_dental_schema.sql
```

Run the query once. It creates:

- normalized clinic, staff, patient, appointment and clinical tables;
- foreign keys, checks and useful indexes;
- Row Level Security policies;
- the private `clinical-files` Storage bucket;
- the Axial Dental clinic and official service catalog.

Then run the second migration:

```text
supabase/migrations/202511070002_public_booking_rpc.sql
```

It creates the restricted RPC used by the public appointment form. Anonymous
users do not receive direct access to the appointments table.

Finally run:

```text
supabase/migrations/202511070003_public_service_catalog.sql
```

It lets the landing read active public services and prices while all service
updates remain restricted to administrators.

Then run:

```text
supabase/migrations/202511070004_patient_data_hardening.sql
```

It validates new patient writes, prevents forged `created_by` values and adds
trigram indexes for patient directory searches. Its constraints are created as
`NOT VALID` so legacy rows do not block deployment; validate them after cleaning
any existing data that does not meet the documented limits.

Finally, run:

```text
supabase/migrations/202511070005_controlled_patient_deactivation.sql
```

It adds administrator-only soft-deactivation, explicit cancellation of open
appointments and an immutable audit trail for patient status changes.

Then run:

```text
supabase/migrations/202511070006_controlled_appointment_status.sql
```

It adds role-aware appointment transitions, mandatory reasons for cancellation
and no-shows, optimistic concurrency, automatic audit history and protection
against direct status updates.

Finally, run:

```text
supabase/migrations/202511070007_appointment_status_audit_hardening.sql
```

It preserves appointments from direct deletion and enforces reasons on manually
audited cancellations and no-shows. This migration remains separate so
installations that already applied migration `006` can upgrade safely.

Then run:

```text
supabase/migrations/202511070008_no_show_grace_period.sql
```

It enforces a 15-minute grace period in PostgreSQL before an appointment can be
marked as a no-show, matching the dedicated cancellation and absence workflow.

Finally, run:

```text
supabase/migrations/202511070009_terminal_appointment_integrity.sql
```

It makes completed, cancelled and no-show appointment snapshots immutable so
later edits cannot rewrite scheduling or contact history.

Finally, run:

```text
supabase/migrations/202511070010_controlled_service_removal.sql
```

It adds administrator-only service deactivation/reactivation, hard deletion
only for unused services, direct-write protection and an immutable audit trail.

Then run:

```text
supabase/migrations/202511070011_service_data_quality.sql
```

It enforces safe lengths, duration bounds and supported categories for all new
or modified service catalog records without blocking deployment on legacy rows.

Finally, run:

```text
supabase/migrations/202511070012_public_booking_hardening.sql
```

It aligns the public booking RPC with the email field sent by the landing,
validates contact data and catalog membership, limits anonymous catalog reads to
Axial Dental, and stores the appointment contact email.

## 1.1 Configure browser environment and allowed origins

The Vite client reads:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
```

Keep these values in Make secrets/deployment settings or an ignored
`.env.local`, never in committed source.

If the publishable key uses origin restrictions, add the exact Figma preview
origin and the final production domain under the key's allowed origins in
Supabase. Keep the restriction enabled in production; do not use `*`.

## 2. Create the first administrator

Open **Authentication → Users → Add user** and create the doctor's account.
Then run this query in the SQL Editor, replacing the email:

```sql
insert into public.profiles (id, full_name)
select id, coalesce(raw_user_meta_data ->> 'full_name', email)
from auth.users
where email = 'DOCTOR_EMAIL'
on conflict (id) do nothing;

insert into public.clinic_members (clinic_id, user_id, role)
select
  '00000000-0000-0000-0000-000000000001',
  id,
  'admin'::public.clinic_role
from auth.users
where email = 'DOCTOR_EMAIL'
on conflict (clinic_id, user_id)
do update set role = excluded.role, active = true;
```

The floating lock on the landing now uses this Supabase Auth account instead
of the former hard-coded PIN.

## 3. Security rules

- Never add `SUPABASE_SERVICE_ROLE_KEY` to Vite or a `VITE_*` variable.
- Never make `clinical-files` public.
- Add staff through `auth.users` and `clinic_members`; do not share one login.
- Use `doctor` for clinical staff and `receptionist` for scheduling staff.
- Test all RLS policies with non-admin accounts before storing real patient
  information.
