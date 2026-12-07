import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth, ADMIN_EMAIL } from '@/hooks/use-auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import { ShieldCheck, Loader2, Trash2, UserPlus } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ACESSO_COORDENADOR, MODULOS_RESTRITOS, normalizarModulos, type ModulosAcesso, type NivelAcesso } from '@/lib/acessos';
import { toast } from 'sonner';

interface Acesso {
  id: string;
  nome: string;
  email: string;
  aprovado: boolean;
  admin: boolean;
  restrito: boolean;
  modulos: ModulosAcesso;
}

interface ResultadoCriacao {
  criados: string[];
  existentes: string[];
  falhas: { email: string; motivo: string }[];
}

const NIVEL_LABEL: Record<NivelAcesso, string> = { visualizar: 'Visualizar', alterar: 'Visualizar e alterar' };

const AcessosSection = () => {
  const { isAdmin } = useAuth();
  const [rows, setRows] = useState<Acesso[]>([]);
  const [loading, setLoading] = useState(true);
  const [criarAberto, setCriarAberto] = useState(false);
  const [senhaPadrao, setSenhaPadrao] = useState('');
  const [criando, setCriando] = useState(false);
  const [resultado, setResultado] = useState<ResultadoCriacao | null>(null);

  const fetch = useCallback(async () => {
    const [{ data: profiles, error }, { data: roles }, { data: regras }] = await Promise.all([
      supabase.from('profiles').select('*').order('nome'),
      supabase.from('user_roles').select('user_id, role'),
      supabase.from('acessos_usuarios').select('user_id, restrito, modulos'),
    ]);
    if (error) { toast.error('Erro ao carregar acessos.'); setLoading(false); return; }
    setRows((profiles || []).map((p) => {
      const regra = regras?.find((x) => x.user_id === p.id);
      return {
      id: p.id,
      nome: p.nome || '(sem nome)',
      email: p.email,
      aprovado: p.aprovado,
      admin: !!roles?.some((r) => r.user_id === p.id && r.role === 'admin'),
      restrito: !!regra?.restrito,
      modulos: normalizarModulos(regra?.modulos),
    }; }));
    setLoading(false);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const toggleAprovado = async (row: Acesso, value: boolean) => {
    const { error } = await supabase.from('profiles').update({ aprovado: value }).eq('id', row.id);
    if (error) { toast.error('Erro ao atualizar acesso.'); return; }
    toast.success(value ? 'Acesso liberado!' : 'Acesso revogado.');
    fetch();
  };

  const toggleAdmin = async (row: Acesso, value: boolean) => {
    if (row.email.toLowerCase() === ADMIN_EMAIL) { toast.error('O admin principal não pode ser alterado.'); return; }
    const { error } = value
      ? await supabase.from('user_roles').insert({ user_id: row.id, role: 'admin' })
      : await supabase.from('user_roles').delete().eq('user_id', row.id).eq('role', 'admin');
    if (error) { toast.error('Erro ao atualizar permissão.'); return; }
    toast.success('Permissão atualizada!');
    fetch();
  };

  const salvarAcesso = async (row: Acesso, restrito: boolean, modulos: ModulosAcesso) => {
    const { error } = await supabase.from('acessos_usuarios').upsert({ user_id: row.id, restrito, modulos: normalizarModulos(modulos) });
    if (error) { toast.error('Erro ao atualizar os módulos.'); return; }
    toast.success('Acesso aos módulos atualizado!');
    fetch();
  };

  const mudarPerfil = (row: Acesso, valor: string) =>
    salvarAcesso(row, valor === 'restrito', valor === 'restrito' && Object.keys(row.modulos).length === 0 ? ACESSO_COORDENADOR : row.modulos);

  const mudarModulo = (row: Acesso, modulo: string, valor: string) =>
    salvarAcesso(row, true, { ...row.modulos, [modulo]: valor === 'nenhum' ? undefined : (valor as NivelAcesso) });

  const criarAcessos = async () => {
    if (senhaPadrao.length < 8) { toast.error('A senha padrão deve ter pelo menos 8 caracteres.'); return; }
    setCriando(true);
    const { data, error } = await supabase.functions.invoke('criar-acessos-coordenadores', { body: { senha: senhaPadrao } });
    setCriando(false);
    if (error || !data || data.error) {
      let motivo = data?.error as string | undefined;
      try { motivo = motivo ?? (await (error as { context?: Response })?.context?.json())?.error; } catch { /* sem detalhe */ }
      toast.error(motivo ?? 'Não foi possível criar os acessos.');
      return;
    }
    setResultado(data as ResultadoCriacao);
    setSenhaPadrao('');
    fetch();
  };

  const remover = async (row: Acesso) => {
    if (row.email.toLowerCase() === ADMIN_EMAIL) { toast.error('O admin principal não pode ser removido.'); return; }
    const { error } = await supabase.from('profiles').delete().eq('id', row.id);
    if (error) { toast.error('Erro ao remover.'); return; }
    toast.success('Registro removido.');
    fetch();
  };

  if (!isAdmin) {
    return <p className="text-sm text-muted-foreground">Somente o administrador da CPA pode gerenciar acessos.</p>;
  }

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-heading font-bold text-foreground">Acessos</h2>
          <p className="text-sm text-muted-foreground mt-1">Libere o acesso ao painel e defina os módulos de cada usuário</p>
        </div>
        <Button className="gap-2" onClick={() => { setResultado(null); setCriarAberto(true); }}>
          <UserPlus className="w-4 h-4" />Criar acessos dos coordenadores
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-heading flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary" />
            {rows.length} {rows.length === 1 ? 'usuário' : 'usuários'}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Situação</TableHead>
                <TableHead>Acesso liberado</TableHead>
                <TableHead>Admin</TableHead>
                <TableHead>Perfil</TableHead>
                {MODULOS_RESTRITOS.map((m) => <TableHead key={m.id}>{m.label}</TableHead>)}
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.nome}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{row.email}</TableCell>
                  <TableCell>
                    <Badge variant={row.aprovado ? 'default' : 'outline'} className={row.aprovado ? 'bg-success/10 text-success' : ''}>
                      {row.aprovado ? 'Liberado' : 'Pendente'}
                    </Badge>
                  </TableCell>
                  <TableCell><Switch checked={row.aprovado} onCheckedChange={(v) => toggleAprovado(row, v)} /></TableCell>
                  <TableCell><Switch checked={row.admin} onCheckedChange={(v) => toggleAdmin(row, v)} /></TableCell>
                  <TableCell>
                    <Select value={row.admin || !row.restrito ? 'completo' : 'restrito'} onValueChange={(v) => mudarPerfil(row, v)} disabled={row.admin}>
                      <SelectTrigger className="h-8 w-[130px]" aria-label={`Perfil de ${row.nome}`}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="completo">Completo</SelectItem>
                        <SelectItem value="restrito">Restrito</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  {MODULOS_RESTRITOS.map((m) => (
                    <TableCell key={m.id}>
                      {row.admin || !row.restrito ? <span className="text-xs text-muted-foreground">Total</span> : (
                        <Select value={row.modulos[m.id] ?? 'nenhum'} onValueChange={(v) => mudarModulo(row, m.id, v)}>
                          <SelectTrigger className="h-8 w-[170px]" aria-label={`${m.label} de ${row.nome}`}><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="nenhum">Sem acesso</SelectItem>
                            {m.niveis.map((n) => <SelectItem key={n} value={n}>{NIVEL_LABEL[n]}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      )}
                    </TableCell>
                  ))}
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => remover(row)}>
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={criarAberto} onOpenChange={setCriarAberto}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Criar acessos dos coordenadores</DialogTitle>
            <DialogDescription>
              Cria uma conta para cada coordenador e gestor ativo que ainda não tem acesso, com Resultados (visualizar) e Ações (visualizar e alterar). No primeiro acesso, cada um troca a senha padrão.
            </DialogDescription>
          </DialogHeader>
          {resultado ? (
            <div className="space-y-2 text-sm">
              <p><strong>{resultado.criados.length}</strong> contas criadas · <strong>{resultado.existentes.length}</strong> já existiam</p>
              {resultado.falhas.length > 0 && (
                <div className="rounded-md border border-destructive/40 p-3 space-y-1">
                  <p className="font-medium text-destructive">{resultado.falhas.length} não puderam ser criadas:</p>
                  {resultado.falhas.map((f) => <p key={f.email} className="text-xs text-muted-foreground">{f.email} — {f.motivo}</p>)}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <Label htmlFor="senha-padrao">Senha padrão (mínimo de 8 caracteres)</Label>
              <Input id="senha-padrao" type="text" autoComplete="off" value={senhaPadrao} onChange={(e) => setSenhaPadrao(e.target.value)} />
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setCriarAberto(false)}>Fechar</Button>
            {!resultado && (
              <Button onClick={criarAcessos} disabled={criando} className="gap-2">
                {criando && <Loader2 className="w-4 h-4 animate-spin" />}Criar contas
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AcessosSection;
