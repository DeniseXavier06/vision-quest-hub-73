CREATE TABLE public.professores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  email text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX professores_nome_unq ON public.professores (lower(nome));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.professores TO authenticated;
GRANT ALL ON public.professores TO service_role;
ALTER TABLE public.professores ENABLE ROW LEVEL SECURITY;
CREATE POLICY staff_all ON public.professores FOR ALL TO authenticated
  USING ((SELECT public.is_staff())) WITH CHECK ((SELECT public.is_staff()));
CREATE TRIGGER professores_updated_at BEFORE UPDATE ON public.professores
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
INSERT INTO public.professores (nome)
SELECT DISTINCT ON (lower(trim(professor))) trim(professor)
FROM public.resultados
WHERE semestre LIKE '2026%' AND coalesce(trim(professor), '') <> ''
ORDER BY lower(trim(professor));