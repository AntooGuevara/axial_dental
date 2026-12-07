-- Data quality limits for editable service catalog fields.

alter table public.services
  add constraint services_name_length_check
    check (char_length(btrim(name)) between 2 and 160) not valid,
  add constraint services_description_length_check
    check (description is null or char_length(description) <= 1000) not valid,
  add constraint services_duration_upper_bound_check
    check (duration_minutes between 5 and 480) not valid,
  add constraint services_category_check
    check (
      category is null
      or category in (
        'Salud y Prevención',
        'Estética y Diseño',
        'Corrección y Restauración'
      )
    ) not valid;
