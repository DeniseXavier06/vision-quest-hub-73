CREATE OR REPLACE FUNCTION public.recuperar_nomes_avaliados(p_importacoes uuid[], p_linhas jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_source jsonb; v_id uuid; v_bad boolean; v_count integer; v_total integer := 0; v_semestres text[]; v_cursos text[];
BEGIN
 IF NOT public.is_staff() THEN RAISE EXCEPTION 'Acesso restrito à equipe aprovada'; END IF;
 IF jsonb_typeof(p_linhas) <> 'array' OR jsonb_array_length(p_linhas)=0 OR coalesce(cardinality(p_importacoes),0)=0 THEN RAISE EXCEPTION 'Planilha ou importações vazias'; END IF;
 SELECT jsonb_agg(jsonb_build_object('key',jsonb_build_array(x.semestre,x.nivel,x.curso,x.dimensao,x.area,x.texto_questao,x.excelente,x.bom,x.atende_parcialmente,x.regular,x.muito_ruim,x.nao_se_aplica,x.total,x.media,x.conceito),'professor',btrim(x.professor),'disciplina',btrim(x.disciplina))),array_agg(DISTINCT x.semestre),array_agg(DISTINCT x.curso) INTO v_source,v_semestres,v_cursos
 FROM jsonb_to_recordset(p_linhas) AS x(semestre text,nivel text,curso text,dimensao text,area text,texto_questao text,excelente integer,bom integer,atende_parcialmente integer,regular integer,muito_ruim integer,nao_se_aplica integer,total integer,media numeric,conceito text,professor text,disciplina text)
 WHERE x.dimensao='Avaliando o Professor' AND nullif(btrim(x.professor),'') IS NOT NULL AND nullif(btrim(x.disciplina),'') IS NOT NULL;
 IF v_source IS NULL THEN RAISE EXCEPTION 'A planilha não contém nomes avaliados'; END IF;
 FOREACH v_id IN ARRAY p_importacoes LOOP
  IF NOT EXISTS (SELECT 1 FROM public.importacoes WHERE id=v_id AND perfil='Alunos') THEN RAISE EXCEPTION 'Importação de alunos não encontrada'; END IF;
  IF EXISTS (SELECT 1 FROM public.resultados WHERE importacao_id=v_id AND dimensao='Avaliando o Professor' AND semestre=ANY(v_semestres) AND curso=ANY(v_cursos) AND (nullif(btrim(professor),'') IS NOT NULL OR nullif(btrim(disciplina),'') IS NOT NULL)) THEN RAISE EXCEPTION 'Esta importação já possui nomes; nenhum dado foi sobrescrito'; END IF;
  WITH s AS (SELECT value->'key' AS k,count(*) AS n FROM jsonb_array_elements(v_source) GROUP BY 1),
  t AS (SELECT jsonb_build_array(semestre,nivel,curso,dimensao,area,texto_questao,excelente,bom,atende_parcialmente,regular,muito_ruim,nao_se_aplica,total,media,conceito) AS k,count(*) AS n FROM public.resultados WHERE importacao_id=v_id AND dimensao='Avaliando o Professor' AND semestre=ANY(v_semestres) AND curso=ANY(v_cursos) GROUP BY 1)
  SELECT EXISTS(SELECT 1 FROM s FULL JOIN t USING(k) WHERE s.n IS DISTINCT FROM t.n) INTO v_bad;
  IF v_bad THEN RAISE EXCEPTION 'Questões, notas ou quantidades não coincidem; nenhum nome foi alterado'; END IF;
  WITH s AS (SELECT value->'key' AS k,value->>'professor' AS professor,value->>'disciplina' AS disciplina,row_number() OVER(PARTITION BY value->'key' ORDER BY ord) AS pos FROM jsonb_array_elements(v_source) WITH ORDINALITY AS e(value,ord)),
  t AS (SELECT id,jsonb_build_array(semestre,nivel,curso,dimensao,area,texto_questao,excelente,bom,atende_parcialmente,regular,muito_ruim,nao_se_aplica,total,media,conceito) AS k,row_number() OVER(PARTITION BY jsonb_build_array(semestre,nivel,curso,dimensao,area,texto_questao,excelente,bom,atende_parcialmente,regular,muito_ruim,nao_se_aplica,total,media,conceito) ORDER BY created_at,id) AS pos FROM public.resultados WHERE importacao_id=v_id AND dimensao='Avaliando o Professor' AND semestre=ANY(v_semestres) AND curso=ANY(v_cursos))
  UPDATE public.resultados r SET professor=s.professor,disciplina=s.disciplina FROM t JOIN s ON s.k=t.k AND s.pos=t.pos WHERE r.id=t.id AND nullif(btrim(r.professor),'') IS NULL AND nullif(btrim(r.disciplina),'') IS NULL;
  GET DIAGNOSTICS v_count=ROW_COUNT; v_total:=v_total+v_count;
 END LOOP;
 RETURN v_total;
END $$;
REVOKE EXECUTE ON FUNCTION public.recuperar_nomes_avaliados(uuid[],jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.recuperar_nomes_avaliados(uuid[],jsonb) TO authenticated,service_role;