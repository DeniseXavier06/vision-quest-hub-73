import { useState } from 'react';
import { KeyRound, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** Primeiro acesso com a senha padrão: o usuário define a própria senha antes de entrar no painel. */
const TrocarSenha = () => {
  const { refresh, signOut } = useAuth();
  const [atual, setAtual] = useState('');
  const [nova, setNova] = useState('');
  const [confirma, setConfirma] = useState('');
  const [salvando, setSalvando] = useState(false);

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nova.length < 8) { toast.error('A nova senha deve ter pelo menos 8 caracteres.'); return; }
    if (nova !== confirma) { toast.error('As senhas não conferem.'); return; }
    if (nova === atual) { toast.error('Escolha uma senha diferente da senha padrão.'); return; }
    setSalvando(true);
    const { error } = await supabase.auth.updateUser({ password: nova, current_password: atual } as Parameters<typeof supabase.auth.updateUser>[0]);
    if (error) { setSalvando(false); toast.error(`Não foi possível trocar a senha: ${error.message}`); return; }
    const { error: rpcErr } = await supabase.rpc('confirmar_troca_senha');
    setSalvando(false);
    if (rpcErr) { toast.error('Senha trocada, mas não foi possível liberar o painel. Tente entrar novamente.'); return; }
    toast.success('Senha definida!');
    await refresh();
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-background">
      <form onSubmit={salvar} className="w-full max-w-sm space-y-4">
        <div className="text-center space-y-2">
          <KeyRound className="w-10 h-10 text-primary mx-auto" />
          <h1 className="text-xl font-heading font-bold">Defina a sua senha</h1>
          <p className="text-sm text-muted-foreground">Este é o seu primeiro acesso. Troque a senha padrão por uma senha só sua.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="senha-atual">Senha padrão recebida</Label>
          <Input id="senha-atual" type="password" autoComplete="current-password" value={atual} onChange={(e) => setAtual(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="senha-nova">Nova senha</Label>
          <Input id="senha-nova" type="password" autoComplete="new-password" value={nova} onChange={(e) => setNova(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="senha-confirma">Repita a nova senha</Label>
          <Input id="senha-confirma" type="password" autoComplete="new-password" value={confirma} onChange={(e) => setConfirma(e.target.value)} required />
        </div>
        <Button type="submit" className="w-full gap-2" disabled={salvando}>
          {salvando && <Loader2 className="w-4 h-4 animate-spin" />}Salvar e entrar
        </Button>
        <Button type="button" variant="ghost" className="w-full" onClick={signOut}>Sair</Button>
      </form>
    </div>
  );
};

export default TrocarSenha;
