import { useEffect, useMemo, useRef, useState } from 'react';
import { FileDown, FolderDown, Loader2, UserRound } from 'lucide-react';
import { Zip, ZipPassThrough } from 'fflate';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { arquivosPorCurso, arquivosPorProfessor, type LinhaProfessor } from '@/lib/resultado-professor';
import { arquivosCoordenadorPorCurso, resultadosPorCoordenador } from '@/lib/resultado-coordenador';
import type { jsPDF } from 'jspdf';
import { normalizarNome } from '@/lib/professores-emails';
import type { ImagensModelo } from '@/lib/resultado-professor-pdf';
import timbrado from '@/assets/modelo-professor/timbrado.jpg.asset.json';
import agradecimento from '@/assets/modelo-professor/agradecimento.jpg.asset.json';

interface Props { rows: LinhaProfessor[]; filtros: string[]; modo?: 'professor' | 'coordenador' }

const comoDataUrl = async (url: string) => {
  const blob = await (await fetch(url)).blob();
  return new Promise<string>((ok, erro) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(String(leitor.result));
    leitor.onerror = () => erro(leitor.error);
    leitor.readAsDataURL(blob);
  });
};

type ModuloPdf = typeof import('@/lib/resultado-professor-pdf');
interface Modelo { professor: ModuloPdf['criarPdfResultadoProfessor']; coordenador: ModuloPdf['criarPdfResultadoCoordenador']; imagens: ImagensModelo }
/** Linha da lista e arquivo a baixar, igual para professores e coordenadores. */
interface Item {
  chave: string; pasta: string; nome: string;
  principal: string; meio: string; alerta?: boolean; detalhe: string; subdetalhe?: string;
  media: number; sigla: string; pdf: (m: Modelo) => jsPDF;
}

/** Resultado individual de cada professor, no modelo da CPA, sempre com o recorte dos filtros da aba. */
export function ResultadoPorProfessor({ rows, filtros, modo = 'professor' }: Props) {
  const coord = modo === 'coordenador';
  const { toast } = useToast();
  const [aberto, setAberto] = useState(false);
  const [cadastro, setCadastro] = useState<{ nome: string; email: string | null }[]>([]);
  const [modelo, setModelo] = useState<Modelo | null>(null);
  const [busca, setBusca] = useState('');
  const [massa, setMassa] = useState<{ feitos: number; total: number } | null>(null);
  const [zipPronto, setZipPronto] = useState<Blob | null>(null);
  const cancelar = useRef(false);

  useEffect(() => {
    if (!aberto) return;
    let cancelado = false;
    // Tudo é carregado ao abrir, para que o clique em "Baixar PDF" salve o arquivo na hora.
    Promise.all([
      coord ? Promise.resolve({ data: [], error: null }) : supabase.from('professores').select('nome, email'),
      import('@/lib/resultado-professor-pdf'),
      comoDataUrl(timbrado.url), comoDataUrl(agradecimento.url),
    ]).then(([professores, pdf, fundo, figura]) => {
      if (cancelado) return;
      if (professores.error) throw professores.error;
      setCadastro(professores.data ?? []);
      setModelo({ professor: pdf.criarPdfResultadoProfessor, coordenador: pdf.criarPdfResultadoCoordenador, imagens: { timbrado: fundo, agradecimento: figura } });
    }).catch(() => { if (!cancelado) toast({ title: 'Não foi possível preparar os resultados', description: 'Feche e abra novamente.', variant: 'destructive' }); });
    return () => { cancelado = true; };
  }, [aberto, toast, coord]);

  const resultados = useMemo<Item[]>(() => {
    if (!aberto) return [];
    if (coord) return arquivosCoordenadorPorCurso(resultadosPorCoordenador(rows)).map(({ pasta, nome, item: r }) => ({
      chave: `${pasta}/${nome}`, pasta, nome, principal: r.curso, meio: `${r.semestre} · ${r.nivel}`, detalhe: r.area,
      media: r.media, sigla: r.sigla, pdf: m => m.coordenador(r, m.imagens),
    }));
    return arquivosPorCurso(arquivosPorProfessor(rows, cadastro)).map(({ pasta, nome, resultado: r }) => ({
      chave: `${pasta}/${nome}`, pasta, nome, principal: r.professor, meio: r.email || 'Sem e-mail cadastrado', alerta: !r.email,
      detalhe: r.folhas[0].disciplina || 'Disciplina não informada', subdetalhe: r.folhas[0].curso,
      media: r.media, sigla: r.sigla, pdf: m => m.professor(r, m.imagens),
    }));
  }, [aberto, rows, cadastro, coord]);
  const visiveis = useMemo(() => {
    const termo = normalizarNome(busca);
    return termo ? resultados.filter(r => normalizarNome(r.principal).includes(termo)) : resultados;
  }, [resultados, busca]);
  const totalPrincipais = new Set(resultados.map(r => r.principal)).size;

  const salvar = (blob: Blob, nome: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  /** Baixa todos os PDFs listados: grava na pasta escolhida (uma subpasta por curso) ou, sem esse recurso no navegador, monta um ZIP com as mesmas pastas. */
  const baixarTodos = async () => {
    if (!modelo || massa || !visiveis.length) return;
    const arquivos = visiveis;
    let destino: any = null;
    const seletor = (window as any).showDirectoryPicker;
    if (seletor) {
      try { destino = await seletor.call(window, { mode: 'readwrite' }); }
      catch (e) {
        if ((e as DOMException)?.name === 'AbortError') return; // Usuário desistiu de escolher a pasta.
      }
    }
    cancelar.current = false;
    setZipPronto(null);
    setMassa({ feitos: 0, total: arquivos.length });
    try {
      const pastas = new Map<string, any>();
      // No ZIP, os blocos são consolidados aos poucos em um Blob para não manter centenas de MB na memória.
      let partes: BlobPart[] = [], tamanho = 0, acumulado = new Blob([]);
      const zip = destino ? null : new Zip((erro, bloco) => {
        if (erro) throw erro;
        partes.push(bloco); tamanho += bloco.length;
        if (tamanho > 16_000_000) { acumulado = new Blob([acumulado, ...partes]); partes = []; tamanho = 0; }
      });
      for (let i = 0; i < arquivos.length; i++) {
        if (cancelar.current) break;
        const { pasta, nome, pdf } = arquivos[i];
        const bytes = pdf(modelo).output('arraybuffer');
        if (destino) {
          const dir = pastas.get(pasta) ?? await destino.getDirectoryHandle(pasta, { create: true });
          pastas.set(pasta, dir);
          const escrita = await (await dir.getFileHandle(nome, { create: true })).createWritable();
          await escrita.write(bytes);
          await escrita.close();
        } else {
          const entrada = new ZipPassThrough(`${pasta}/${nome}`);
          zip!.add(entrada);
          entrada.push(new Uint8Array(bytes), true);
        }
        setMassa({ feitos: i + 1, total: arquivos.length });
        if (!destino && i % 5 === 4) await new Promise(r => setTimeout(r)); // Mantém a tela respondendo.
      }
      if (cancelar.current) { toast({ title: 'Download interrompido' }); return; }
      if (zip) {
        zip.end();
        setZipPronto(new Blob([acumulado, ...partes], { type: 'application/zip' }));
      } else {
        toast({ title: 'PDFs salvos', description: `${arquivos.length} arquivo(s) em ${pastas.size} pasta(s) de curso dentro de "${destino.name}".` });
      }
    } catch {
      toast({ title: 'Não foi possível baixar todos os PDFs', description: 'Verifique a permissão da pasta escolhida e tente novamente.', variant: 'destructive' });
    } finally {
      setMassa(null);
    }
  };

  const baixar = (r: Item) => {
    if (!modelo) return;
    try {
      salvar(r.pdf(modelo).output('blob'), r.nome);
    } catch {
      toast({ title: 'Não foi possível gerar o PDF', description: 'Tente novamente.', variant: 'destructive' });
    }
  };

  return <>
    <Button variant="outline" onClick={() => setAberto(true)} disabled={!rows.length}>
      <UserRound className="mr-2 h-4 w-4" />{coord ? 'Resultado por coordenador' : 'Resultado por professor'}
    </Button>
    <Button variant="outline" onClick={() => setAberto(true)} disabled={!rows.length}>
      <FolderDown className="mr-2 h-4 w-4" />Baixar todos os PDFs
    </Button>
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{coord ? 'Resultado por coordenador' : 'Resultado por professor'}</DialogTitle>
          <DialogDescription>{filtros.join(' | ')}</DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{coord
          ? 'Baixe um PDF por curso, semestre e nível, com as questões da área de atendimento do coordenador aos alunos. Nome do arquivo: Curso_Área_Semestre_Nível.pdf.'
          : 'Baixe um PDF por professor, disciplina e curso, com os semestres selecionados. Nome do arquivo: email_disciplina_curso.pdf. Não há envio de e-mail.'}</p>
        {!modelo ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div> : <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Input value={busca} onChange={e => setBusca(e.target.value)} placeholder={coord ? 'Pesquisar curso...' : 'Pesquisar professor...'} className="max-w-xs" />
            <p className="text-sm text-muted-foreground">
              {totalPrincipais} {coord ? 'curso(s)' : 'professor(es)'} no recorte · {resultados.length} PDF(s)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 rounded-md border bg-muted/40 p-3">
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-medium">Baixar todos em pastas por curso</p>
              <p className="text-muted-foreground" role="status">
                {massa ? `Gerando ${massa.feitos} de ${massa.total} PDF(s)...`
                  : zipPronto ? 'Arquivo ZIP pronto, com uma pasta por curso.'
                  : 'Escolha a pasta de destino; cada curso ganha a sua pasta. Se o navegador não permitir escolher a pasta, é gerado um arquivo ZIP.'}
              </p>
            </div>
            {massa ? <Button variant="outline" onClick={() => { cancelar.current = true; }}>Cancelar</Button> : <>
              {zipPronto && <Button onClick={() => salvar(zipPronto, coord ? 'resultados-coordenadores-por-curso.zip' : 'resultados-professores-por-curso.zip')}><FileDown className="mr-2 h-4 w-4" />Salvar arquivo ZIP</Button>}
              <Button variant={zipPronto ? 'outline' : 'default'} onClick={baixarTodos} disabled={!visiveis.length}>
                <FolderDown className="mr-2 h-4 w-4" />Baixar todos ({visiveis.length})
              </Button>
            </>}
          </div>
          <div className="max-h-[45vh] overflow-auto rounded-md border">
            <Table>
              <TableHeader><TableRow>
                <TableHead>{coord ? 'Curso' : 'Professor'}</TableHead><TableHead>{coord ? 'Semestre · Nível' : 'E-mail'}</TableHead><TableHead>{coord ? 'Área' : 'Disciplina / Curso'}</TableHead>
                <TableHead className="text-center">Média</TableHead><TableHead className="text-center">Conceito</TableHead><TableHead />
              </TableRow></TableHeader>
              <TableBody>
                {visiveis.map(r => <TableRow key={r.chave}>
                  <TableCell className="font-medium">{r.principal}</TableCell>
                  <TableCell className={r.alerta ? 'text-destructive' : ''}>{r.meio}</TableCell>
                  <TableCell><div>{r.detalhe}</div>{r.subdetalhe && <div className="text-xs text-muted-foreground">{r.subdetalhe}</div>}</TableCell>
                  <TableCell className="text-center">{r.media.toFixed(2)}</TableCell>
                  <TableCell className="text-center">{r.sigla}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => baixar(r)} aria-label={`Baixar PDF de ${[r.principal, r.subdetalhe ? r.detalhe : r.meio, r.subdetalhe].filter(Boolean).join(' — ')}`}>
                      <FileDown className="mr-2 h-4 w-4" />Baixar PDF
                    </Button>
                  </TableCell>
                </TableRow>)}
                {!visiveis.length && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">{coord ? 'Nenhum curso no recorte selecionado.' : 'Nenhum professor no recorte selecionado.'}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </>}
      </DialogContent>
    </Dialog>
  </>;
}
