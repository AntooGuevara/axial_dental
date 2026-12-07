-- The public site may read only active service catalog rows. Prices and
-- service names are public marketing data; all mutations remain restricted
-- to clinic administrators by the existing RLS policies.

create policy "public reads active services"
on public.services
for select
to anon
using (active = true);
