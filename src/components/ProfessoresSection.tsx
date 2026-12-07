import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { BookUser, Plus, Pencil, Trash2, Search, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface Professor { id: string; nome: string; email: string | null }

const ProfessoresSection = () => {
  const [professores, setProfessores] = useState<Professor[]>([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState('');
  const [aberto, setAberto] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [excluirId, setExcluirId] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    const { data, error } = await supabase.from('professores').select('id, nome, email').order('nome');
    if (error) toast.error('Erro ao carregar professores.');
    else setProfessores(data);
    setLoading(false);
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  const termo = busca.trim().toLowerCase();
  const filtrados = professores.filter((p) =>
    !termo || p.nome.toLowerCase().includes(termo) || (p.email ?? '').toLowerCase().includes(termo));
  const semEmail = professores.filter((p) => !p.email).length;

  const abrir = (p?: Professor) => {
    setEditId(p?.id ?? null);
    setNome(p?.nome ?? '');
    setEmail(p?.email ?? '');
    setAberto(true);
  };

  const salvar = async () => {
    const n = nome.trim().replace(/\s+/g, ' ');
    const e = email.trim();
    if (!n) { toast.error('Informe o nome.'); return; }
    if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { toast.error('E-mail inválido.'); return; }
    setSalvando(true);
    const payload = { nome: n, email: e || null };
    const { error } = editId
      ? await supabase.from('professores').update(payload).eq('id', editId)
      : await supabase.from('professores').insert(payload);
    setSalvando(false);
    if (error) {
      toast.error(error.code === '23505' ? 'Já existe um professor com esse nome.' : 'Erro ao salvar.');
      return;
    }
    toast.success(editId ? 'Professor atualizado!' : 'Professor cadastrado!');
    setAberto(false);
    carregar();
  };

  const excluir = async () => {
    if (!excluirId) return;
    const { error } = await supabase.from('professores').delete().eq('id', excluirId);
    if (error) { toast.error('Erro ao excluir.'); return; }
    toast.success('Professor excluído!');
    setExcluirId(null);
    carregar();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BookUser className="h-7 w-7 text-primary" />
          <div>
            <h1 className="text-2xl font-bold">Professores</h1>
            <p className="text-sm text-muted-foreground">
              {professores.length} professores · {semEmail} sem e-mail
            </p>
          </div>
        </div>
        <Button onClick={() => abrir()}><Plus className="h-4 w-4 mr-2" />Novo professor</Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Lista de professores</CardTitle>
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Buscar professor" placeholder="Buscar por nome ou e-mail" value={busca}
              onChange={(e) => setBusca(e.target.value)} className="pl-9" />
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>E-mail</TableHead>
                  <TableHead className="w-24 text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtrados.length === 0 ? (
                  <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground py-6">Nenhum professor encontrado.</TableCell></TableRow>
                ) : filtrados.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.nome}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{p.email || '—'}</TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" aria-label={`Editar ${p.nome}`} onClick={() => abrir(p)}><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" aria-label={`Excluir ${p.nome}`} onClick={() => setExcluirId(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editId ? 'Editar professor' : 'Novo professor'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="prof-nome">Nome *</Label>
              <Input id="prof-nome" value={nome} onChange={(e) => setNome(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="prof-email">E-mail</Label>
              <Input id="prof-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAberto(false)}>Cancelar</Button>
            <Button onClick={salvar} disabled={salvando}>{salvando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!excluirId} onOpenChange={(o) => !o && setExcluirId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir professor?</AlertDialogTitle>
            <AlertDialogDescription>Essa ação não pode ser desfeita. Os resultados importados não são alterados.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={excluir}>Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default ProfessoresSection;
