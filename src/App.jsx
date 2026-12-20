ALTER TABLE public.contracts
  ADD COLUMN IF NOT EXISTS first_name text,
  ADD COLUMN IF NOT EXISTS last_name text,
  ADD COLUMN IF NOT EXISTS contract_type text,
  ADD COLUMN IF NOT EXISTS start_date date,
  ADD COLUMN IF NOT EXISTS duration_months integer;

-- I vecchi campi non saranno più obbligatori.
ALTER TABLE public.contracts
  ALTER COLUMN provider_id DROP NOT NULL,
  ALTER COLUMN compensation DROP NOT NULL;

-- Aggiorna la vista accessibile anche ai dipendenti.
CREATE OR REPLACE VIEW public.contracts_public
WITH (security_invoker = false)
AS
SELECT
  c.id,
  c.provider_id,
  p.name AS provider_name,
  c.details,
  c.expiration_date,
  c.created_at,
  c.first_name,
  c.last_name,
  c.contract_type,
  c.start_date,
  c.duration_months
FROM public.contracts c
LEFT JOIN public.providers p ON p.id = c.provider_id;

GRANT SELECT ON public.contracts_public TO authenticated;
REVOKE ALL ON public.contracts_public FROM anon;
