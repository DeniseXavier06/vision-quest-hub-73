CREATE TABLE public.acessos_usuarios (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  restrito boolean NOT NULL DEFAULT true,
  modulos jsonb NOT NULL DEFAULT '{}'::jsonb,
  trocar_senha boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.acessos_usuarios TO authenticated;
GRANT ALL ON public.acessos_usuarios TO service_role;
ALTER TABLE public.acessos_usuarios ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Usuario ve o proprio acesso" ON public.acessos_usuarios FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins gerenciam acessos" ON public.acessos_usuarios FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER acessos_usuarios_updated_at BEFORE UPDATE ON public.acessos_usuarios
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(),'admin')
    OR (EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND aprovado)
        AND NOT EXISTS (SELECT 1 FROM public.acessos_usuarios WHERE user_id = auth.uid() AND restrito))
  )
$$;

CREATE OR REPLACE FUNCTION public.acesso_modulo(_modulo text, _alterar boolean)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.acessos_usuarios a ON a.user_id = p.id
    WHERE p.id = auth.uid() AND p.aprovado AND a.restrito
      AND CASE WHEN _alterar THEN a.modulos->>_modulo = 'alterar'
               ELSE a.modulos->>_modulo IN ('visualizar','alterar') END
  )
$$;
REVOKE EXECUTE ON FUNCTION public.acesso_modulo(text, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.acesso_modulo(text, boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.confirmar_troca_senha()
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $$
  UPDATE public.acessos_usuarios SET trocar_senha = false WHERE user_id = auth.uid()
$$;
REVOKE EXECUTE ON FUNCTION public.confirmar_troca_senha() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.confirmar_troca_senha() TO authenticated;

DROP POLICY IF EXISTS sugestoes_approved ON public.sugestoes;

CREATE POLICY modulo_resultados_ler ON public.resultados FOR SELECT TO authenticated USING ((SELECT public.acesso_modulo('resultados', false)));
CREATE POLICY modulo_resultados_ler ON public.sugestoes FOR SELECT TO authenticated USING ((SELECT public.acesso_modulo('resultados', false)));
CREATE POLICY modulo_resultados_ler ON public.importacoes FOR SELECT TO authenticated USING ((SELECT public.acesso_modulo('resultados', false)));
CREATE POLICY modulo_resultados_ler ON public.ambientes_avaliacao FOR SELECT TO authenticated USING ((SELECT public.acesso_modulo('resultados', false)));
CREATE POLICY modulo_resultados_ler ON public.semestres_letivos FOR SELECT TO authenticated USING ((SELECT public.acesso_modulo('resultados', false)));
CREATE POLICY modulo_acoes_ler ON public.acoes FOR SELECT TO authenticated USING ((SELECT public.acesso_modulo('acoes', false)));
CREATE POLICY modulo_acoes_alterar ON public.acoes FOR UPDATE TO authenticated
  USING ((SELECT public.acesso_modulo('acoes', true))) WITH CHECK ((SELECT public.acesso_modulo('acoes', true)));
CREATE POLICY modulo_acoes_ler ON public.usuarios_cpa FOR SELECT TO authenticated USING ((SELECT public.acesso_modulo('acoes', false)));
CREATE POLICY modulo_acoes_ler ON public.setores FOR SELECT TO authenticated USING ((SELECT public.acesso_modulo('acoes', false)));