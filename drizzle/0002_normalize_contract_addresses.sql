-- Normalize formatting only. Never derive an address column from ambiguous
-- historical text or replace the collection location with the head office.
UPDATE contracts
SET cep = replace(replace(replace(trim(cep), '-', ''), '.', ''), ' ', ''),
    street = trim(street),
    street_number = trim(street_number),
    neighborhood = trim(neighborhood),
    city = trim(city),
    complement = nullif(trim(complement), ''),
    state = upper(trim(state))
WHERE length(replace(replace(replace(trim(cep), '-', ''), '.', ''), ' ', '')) = 8
  AND replace(replace(replace(trim(cep), '-', ''), '.', ''), ' ', '') NOT GLOB '*[^0-9]*'
  AND (cep <> replace(replace(replace(trim(cep), '-', ''), '.', ''), ' ', '')
    OR street <> trim(street) OR street_number <> trim(street_number)
    OR neighborhood <> trim(neighborhood) OR city <> trim(city)
    OR complement IS NOT nullif(trim(complement), '') OR state <> upper(trim(state)));
