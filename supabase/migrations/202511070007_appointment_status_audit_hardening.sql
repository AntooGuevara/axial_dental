-- Incremental hardening for installations that already applied migration 006.

alter table public.appointment_status_events
  add constraint appointment_status_events_manual_reason_check
  check (
    source = 'system'
    or to_status not in ('cancelled', 'no_show')
    or (
      reason is not null
      and char_length(btrim(reason)) between 5 and 500
    )
  );

-- Appointments are retained for clinical and audit history.
revoke delete on public.appointments from authenticated;
