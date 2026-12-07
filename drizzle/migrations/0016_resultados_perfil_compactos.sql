CREATE OR REPLACE FUNCTION public.resultados_perfil_compactos(perfil text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO 'public' SET work_mem TO '64MB' AS $$
  WITH g AS MATERIALIZED (
    SELECT coalesce(r.semestre,'') semestre, coalesce(r.nivel,'') nivel, coalesce(r.curso,'') curso, coalesce(r.dimensao,'') dimensao,
      coalesce(r.area,'') area, coalesce(r.texto_questao,'') texto_questao, coalesce(r.professor,'') professor,
      CASE WHEN perfil = 'discentes' THEN '' ELSE coalesce(r.disciplina,'') END disciplina,
      sum(coalesce(r.excelente,0)) excelente, sum(coalesce(r.bom,0)) bom, sum(coalesce(r.atende_parcialmente,0)) atende_parcialmente,
      sum(coalesce(r.regular,0)) regular, sum(coalesce(r.muito_ruim,0)) muito_ruim, sum(coalesce(r.nao_se_aplica,0)) nao_se_aplica,
      sum(coalesce(r.total,0)) total, sum(coalesce(r.media,0)) soma_media, count(*) n
    FROM public.resultados r
    WHERE (r.media > 0 OR r.total > 0)
      AND CASE perfil
        WHEN 'docentes' THEN r.nivel ILIKE '%professor%'
        WHEN 'discentes-docentes' THEN (r.nivel ILIKE '%aluno%' OR r.nivel ILIKE '%discente%') AND r.dimensao ILIKE '%professor%'
        ELSE (r.nivel ILIKE '%aluno%' OR r.nivel ILIKE '%discente%') END
    GROUP BY 1,2,3,4,5,6,7,8
  ), dic AS MATERIALIZED (
    SELECT s, (row_number() OVER (ORDER BY s) - 1)::int i
    FROM (SELECT DISTINCT unnest(ARRAY[semestre, nivel, curso, dimensao, area, texto_questao, professor, disciplina]) s FROM g) u
  )
  SELECT jsonb_build_object(
    'd', coalesce((SELECT jsonb_agg(s ORDER BY i) FROM dic), '[]'::jsonb),
    'r', coalesce((SELECT jsonb_agg(jsonb_build_array(d1.i, d2.i, d3.i, d4.i, d5.i, d6.i, d7.i, d8.i,
        g.excelente, g.bom, g.atende_parcialmente, g.regular, g.muito_ruim, g.nao_se_aplica, g.total, g.soma_media, g.n))
      FROM g JOIN dic d1 ON d1.s = g.semestre JOIN dic d2 ON d2.s = g.nivel JOIN dic d3 ON d3.s = g.curso JOIN dic d4 ON d4.s = g.dimensao
        JOIN dic d5 ON d5.s = g.area JOIN dic d6 ON d6.s = g.texto_questao JOIN dic d7 ON d7.s = g.professor JOIN dic d8 ON d8.s = g.disciplina), '[]'::jsonb));
$$;
REVOKE EXECUTE ON FUNCTION public.resultados_perfil_compactos(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resultados_perfil_compactos(text) TO authenticated, service_role;