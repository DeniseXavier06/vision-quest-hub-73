CREATE OR REPLACE FUNCTION public.importar_sugestoes(p_ambiente uuid, p_perfil public.perfil_avaliacao, p_arquivo text, p_linhas jsonb)
RETURNS uuid LANGUAGE plpgsql SET search_path = public AS $function$
DECLARE v_id uuid; v_periodo text; v_total integer; v_novas jsonb;
BEGIN
 IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND aprovado)) THEN RAISE EXCEPTION 'Acesso não autorizado'; END IF;
 IF jsonb_typeof(p_linhas) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Arquivo sem sugestões'; END IF;
 IF jsonb_array_length(p_linhas) = 0 THEN RAISE EXCEPTION 'Arquivo sem sugestões'; END IF;
 IF coalesce(length(trim(p_arquivo)),0) = 0 THEN RAISE EXCEPTION 'Nome do arquivo obrigatório'; END IF;
 SELECT s.nome INTO v_periodo FROM public.ambientes_avaliacao a JOIN public.semestres_letivos s ON s.id = a.semestre_id WHERE a.id = p_ambiente;
 IF v_periodo IS NULL THEN RAISE EXCEPTION 'Ambiente não encontrado'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(p_ambiente::text), hashtext(p_perfil::text));
 WITH normalizadas AS (
 SELECT DISTINCT btrim(coalesce(x.nome_curso,'')) AS nome_curso, btrim(coalesce(x.nivel,'')) AS nivel, btrim(coalesce(x.dimensao,'')) AS dimensao, btrim(coalesce(x.area,'')) AS area, btrim(coalesce(x.codigo_turma,'')) AS codigo_turma, btrim(coalesce(x.codigo_prova,'')) AS codigo_prova, btrim(coalesce(x.nome_prova,'')) AS nome_prova, btrim(coalesce(x.codigo_questao,'')) AS codigo_questao, btrim(coalesce(x.texto_questao,'')) AS texto_questao, btrim(coalesce(x.disciplina_avaliada,'')) AS disciplina_avaliada, btrim(coalesce(x.professor_avaliado,'')) AS professor_avaliado, btrim(coalesce(x.coordenador_avaliado,'')) AS coordenador_avaliado, btrim(coalesce(x.sugestao,'')) AS sugestao
 FROM jsonb_to_recordset(p_linhas) AS x(nome_curso text, nivel text, dimensao text, area text, codigo_turma text, codigo_prova text, nome_prova text, codigo_questao text, texto_questao text, disciplina_avaliada text, professor_avaliado text, coordenador_avaliado text, sugestao text)
 WHERE btrim(coalesce(x.sugestao,'')) <> ''
 ), novas AS (
 SELECT n.* FROM normalizadas n WHERE NOT EXISTS (
 SELECT 1 FROM public.sugestoes s WHERE s.ambiente_id=p_ambiente AND s.perfil=p_perfil
 AND ROW(btrim(s.nome_curso),btrim(s.nivel),btrim(s.dimensao),btrim(s.area),btrim(s.codigo_turma),btrim(s.codigo_prova),btrim(s.nome_prova),btrim(s.codigo_questao),btrim(s.texto_questao),btrim(s.disciplina_avaliada),btrim(s.professor_avaliado),btrim(s.coordenador_avaliado),btrim(s.sugestao))
 = ROW(n.nome_curso,n.nivel,n.dimensao,n.area,n.codigo_turma,n.codigo_prova,n.nome_prova,n.codigo_questao,n.texto_questao,n.disciplina_avaliada,n.professor_avaliado,n.coordenador_avaliado,n.sugestao)
 )) SELECT coalesce(jsonb_agg(to_jsonb(novas)), '[]'::jsonb), count(*) INTO v_novas,v_total FROM novas;
 IF v_total = 0 THEN RAISE EXCEPTION 'Nenhuma sugestão nova: as sugestões válidas deste arquivo já foram importadas.'; END IF;
 INSERT INTO public.importacoes(nome_arquivo, perfil, periodo, total_registros, tipo, ambiente_id) VALUES (p_arquivo,p_perfil::text,v_periodo,v_total,'sugestoes',p_ambiente) RETURNING id INTO v_id;
 INSERT INTO public.sugestoes(importacao_id,ambiente_id,perfil,nome_curso,nivel,dimensao,area,codigo_turma,codigo_prova,nome_prova,codigo_questao,texto_questao,disciplina_avaliada,professor_avaliado,coordenador_avaliado,sugestao)
 SELECT v_id,p_ambiente,p_perfil,x.nome_curso,x.nivel,x.dimensao,x.area,x.codigo_turma,x.codigo_prova,x.nome_prova,x.codigo_questao,x.texto_questao,x.disciplina_avaliada,x.professor_avaliado,x.coordenador_avaliado,x.sugestao
 FROM jsonb_to_recordset(v_novas) AS x(nome_curso text,nivel text,dimensao text,area text,codigo_turma text,codigo_prova text,nome_prova text,codigo_questao text,texto_questao text,disciplina_avaliada text,professor_avaliado text,coordenador_avaliado text,sugestao text);
 RETURN v_id;
END;
$function$;