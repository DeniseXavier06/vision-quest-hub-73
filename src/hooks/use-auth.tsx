import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { ACESSO_COMPLETO, SEM_ACESSO, normalizarModulos, type Acesso } from '@/lib/acessos';

export const ADMIN_EMAIL = 'denise.santos@uniriosead.com';

interface AuthState {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  aprovado: boolean;
  acesso: Acesso;
  trocarSenha: boolean;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [aprovado, setAprovado] = useState(false);
  const [acesso, setAcesso] = useState<Acesso>(SEM_ACESSO);
  const [trocarSenha, setTrocarSenha] = useState(false);

  const loadPermissions = async (uid: string | undefined) => {
    if (!uid) {
      setIsAdmin(false);
      setAprovado(false);
      setAcesso(SEM_ACESSO);
      setTrocarSenha(false);
      return;
    }
    const [{ data: roles }, { data: profile }, { data: regra, error: regraErr }] = await Promise.all([
      supabase.from('user_roles').select('role').eq('user_id', uid),
      supabase.from('profiles').select('aprovado').eq('id', uid).maybeSingle(),
      supabase.from('acessos_usuarios').select('restrito,modulos,trocar_senha').eq('user_id', uid).maybeSingle(),
    ]);
    const admin = !!roles?.some((r) => r.role === 'admin');
    setIsAdmin(admin);
    setAprovado(admin || !!profile?.aprovado);
    // Se a regra não puder ser lida, o menu fica fechado; o banco continua decidindo o que cada um acessa.
    if (admin) setAcesso({ ...ACESSO_COMPLETO, admin: true });
    else if (regraErr) setAcesso(SEM_ACESSO);
    else if (regra?.restrito) setAcesso({ admin: false, restrito: true, modulos: normalizarModulos(regra.modulos) });
    else setAcesso(ACESSO_COMPLETO);
    setTrocarSenha(!!regra?.trocar_senha);
  };

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      setTimeout(() => {
        loadPermissions(newSession?.user?.id).finally(() => setLoading(false));
      }, 0);
    });

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      loadPermissions(data.session?.user?.id).finally(() => setLoading(false));
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setIsAdmin(false);
    setAprovado(false);
    setAcesso(SEM_ACESSO);
    setTrocarSenha(false);
  };

  const refresh = async () => loadPermissions(user?.id);

  return (
    <AuthContext.Provider value={{ user, session, loading, isAdmin, aprovado, acesso, trocarSenha, signOut, refresh }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return ctx;
};
