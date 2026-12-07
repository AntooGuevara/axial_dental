-- Require a grace period before staff can mark a patient as no-show.

create or replace function private.enforce_no_show_grace_period()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'no_show'::public.appointment_status
    and new.status is distinct from old.status
    and now() < new.starts_at + interval '15 minutes'
  then
    raise exception 'No-show requires a 15 minute grace period'
      using errcode = '22007';
  end if;
  return new;
end;
$$;

revoke all on function private.enforce_no_show_grace_period() from public;

drop trigger if exists enforce_no_show_grace_period on public.appointments;
create trigger enforce_no_show_grace_period
  before update of status on public.appointments
  for each row
  execute function private.enforce_no_show_grace_period();
