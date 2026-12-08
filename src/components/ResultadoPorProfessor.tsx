import { useEffect, useMemo, useState } from 'react';
import { FileDown, Loader2, UserRound } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { arquivosPorProfessor, nomeArquivoProfessor, type LinhaProfessor, type ResultadoProfessor } from '@/lib/resultado-professor';
import { normalizarNome } from '@/lib/professores-emails';
import type { ImagensModelo } from '@/lib/resultado-professor-pdf';
import timbrado from '@/assets/modelo-professor/timbrado.jpg.asset.json';
import agradecimento from '@/assets/modelo-professor/agradecimento.jpg.asset.json';

interface Props { rows: LinhaProfessor[]; filtros: string[] }

const comoDataUrl = async (url: string) => {
  const blob = await (await fetch(url)).blob();
  return new Promise<string>((ok, erro) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(String(leitor.result));
    leitor.onerror = () => erro(leitor.error);
    leitor.readAsDataURL(blob);
  });
};

type Gerador = typeof import('@/lib/resultado-professor-pdf')['criarPdfResultadoProfessor'];

/** Resultado individual de cada professor, no modelo da CPA, sempre com o recorte dos filtros da aba. */
export function ResultadoPorProfessor({ rows, filtros }: Props) {
  const { toast } = useToast();
  const [aberto, setAberto] = useState(false);
  const [cadastro, setCadastro] = useState<{ nome: string; email: string | null }[]>([]);
  const [modelo, setModelo] = useState<{ gerar: Gerador; imagens: ImagensModelo } | null>(null);
  const [busca, setBusca] = useState('');

  useEffect(() => {
    if (!aberto) return;
    let cancelado = false;
    // Tudo é carregado ao abrir, para que o clique em "Baixar PDF" salve o arquivo na hora.
    Promise.all([
      supabase.from('professores').select('nome, email'),
      import('@/lib/resultado-professor-pdf'),
      comoDataUrl(timbrado.url), comoDataUrl(agradecimento.url),
    ]).then(([professores, pdf, fundo, figura]) => {
      if (cancelado) return;
      if (professores.error) throw professores.error;
      setCadastro(professores.data ?? []);
      setModelo({ gerar: pdf.criarPdfResultadoProfessor, imagens: { timbrado: fundo, agradecimento: figura } });
    }).catch(() => { if (!cancelado) toast({ title: 'Não foi possível preparar os resultados', description: 'Feche e abra novamente.', variant: 'destructive' }); });
    return () => { cancelado = true; };
  }, [aberto, toast]);

  const resultados = useMemo(() => (aberto ? arquivosPorProfessor(rows, cadastro) : []), [aberto, rows, cadastro]);
  const visiveis = useMemo(() => {
    const termo = normalizarNome(busca);
    return termo ? resultados.filter(r => normalizarNome(r.professor).includes(termo)) : resultados;
  }, [resultados, busca]);
  const totalProfessores = new Set(resultados.map(r => r.professor)).size;

  const baixar = (r: ResultadoProfessor) => {
    if (!modelo) return;
    try {
      const url = URL.createObjectURL(modelo.gerar(r, modelo.imagens).output('blob'));
      const a = document.createElement('a');
      a.href = url;
      a.download = nomeArquivoProfessor(r);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch {
      toast({ title: 'Não foi possível gerar o PDF', description: 'Tente novamente.', variant: 'destructive' });
    }
  };

  return <>
    <Button variant="outline" onClick={() => setAberto(true)} disabled={!rows.length}>
      <UserRound className="mr-2 h-4 w-4" />Resultado por professor
    </Button>
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Resultado por professor</DialogTitle>
          <DialogDescription>{filtros.join(' | ')}</DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">Baixe um PDF por professor, disciplina e curso, com os semestres selecionados. Nome do arquivo: email_disciplina_curso.pdf. Não há envio de e-mail.</p>
        {!modelo ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div> : <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Pesquisar professor..." className="max-w-xs" />
            <p className="text-sm text-muted-foreground">
              {totalProfessores} professor(es) no recorte · {resultados.length} PDF(s)
            </p>
          </div>
          <div className="max-h-[55vh] overflow-auto rounded-md border">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Professor</TableHead><TableHead>E-mail</TableHead><TableHead>Disciplina / Curso</TableHead>
                <TableHead className="text-center">Média</TableHead><TableHead className="text-center">Conceito</TableHead><TableHead />
              </TableRow></TableHeader>
              <TableBody>
                {visiveis.map(r => <TableRow key={JSON.stringify([r.professor, r.folhas[0].disciplina, r.folhas[0].curso])}>
                  <TableCell className="font-medium">{r.professor}</TableCell>
                  <TableCell className={r.email ? '' : 'text-destructive'}>{r.email || 'Sem e-mail cadastrado'}</TableCell>
                  <TableCell><div>{r.folhas[0].disciplina || 'Disciplina não informada'}</div><div className="text-xs text-muted-foreground">{r.folhas[0].curso}</div></TableCell>
                  <TableCell className="text-center">{r.media.toFixed(2)}</TableCell>
                  <TableCell className="text-center">{r.sigla}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => baixar(r)} aria-label={`Baixar PDF de ${r.professor} — ${r.folhas[0].disciplina} — ${r.folhas[0].curso}`}>
                      <FileDown className="mr-2 h-4 w-4" />Baixar PDF
                    </Button>
                  </TableCell>
                </TableRow>)}
                {!visiveis.length && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Nenhum professor no recorte selecionado.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </>}
      </DialogContent>
    </Dialog>
  </>;
}
