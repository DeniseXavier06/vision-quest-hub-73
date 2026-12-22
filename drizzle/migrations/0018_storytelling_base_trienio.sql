CREATE OR REPLACE FUNCTION public.storytelling_base_trienio() RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public SET work_mem = '64MB' AS $fn$
WITH g AS MATERIALIZED (
 SELECT coalesce(r.semestre,'') semestre, coalesce(r.nivel,'') nivel, coalesce(r.curso,'') curso, coalesce(r.dimensao,'') dimensao, coalesce(r.area,'') area, coalesce(r.texto_questao,'') texto_questao, ''::text professor, ''::text disciplina,
 sum(coalesce(r.excelente,0)) excelente, sum(coalesce(r.bom,0)) bom, sum(coalesce(r.atende_parcialmente,0)) atende_parcialmente, sum(coalesce(r.regular,0)) regular, sum(coalesce(r.muito_ruim,0)) muito_ruim, sum(coalesce(r.nao_se_aplica,0)) nao_se_aplica, sum(coalesce(r.total,0)) total, sum(coalesce(r.media,0)) soma_media, count(*) n
 FROM public.resultados r WHERE left(trim(r.semestre),4) IN ('2024','2025','2026') AND (r.media > 0 OR r.total > 0)
 GROUP BY 1,2,3,4,5,6
), dic AS MATERIALIZED (SELECT s,(row_number() OVER (ORDER BY s)-1)::int i FROM (SELECT DISTINCT unnest(ARRAY[semestre,nivel,curso,dimensao,area,texto_questao,professor,disciplina]) s FROM g) u), m AS MATERIALIZED (SELECT coalesce(jsonb_object_agg(s,i),'{}'::jsonb) o FROM dic)
SELECT jsonb_build_object('d',coalesce((SELECT jsonb_agg(s ORDER BY i) FROM dic),'[]'::jsonb),'r',coalesce((SELECT jsonb_agg(jsonb_build_array(m.o->g.semestre,m.o->g.nivel,m.o->g.curso,m.o->g.dimensao,m.o->g.area,m.o->g.texto_questao,m.o->g.professor,m.o->g.disciplina,g.excelente,g.bom,g.atende_parcialmente,g.regular,g.muito_ruim,g.nao_se_aplica,g.total,g.soma_media,g.n)) FROM g CROSS JOIN m),'[]'::jsonb));
$fn$;
REVOKE ALL ON FUNCTION public.storytelling_base_trienio() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.storytelling_base_trienio() TO authenticated;
COMMENT ON FUNCTION public.storytelling_base_trienio() IS 'Storytelling: resultados agregados do triênio com peso preservado; respeita RLS do chamador, sem estimar pessoas ou adesão.';