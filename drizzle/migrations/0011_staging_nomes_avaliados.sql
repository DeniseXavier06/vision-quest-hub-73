CREATE TABLE public.tmp_nomes_avaliados (id uuid PRIMARY KEY, professor text NOT NULL, disciplina text);
GRANT ALL ON public.tmp_nomes_avaliados TO service_role;
ALTER TABLE public.tmp_nomes_avaliados ENABLE ROW LEVEL SECURITY;