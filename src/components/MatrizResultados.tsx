import { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, ImageDown, Loader2 } from 'lucide-react';
import { toPng } from 'html-to-image';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConceitoResultado, MediaConceito } from '@/components/ConceitoResultado';
import { conceito, type LinhaResultado } from '@/lib/medidas';
import { chavesColaborador, matrizResultados } from '@/lib/matriz-resultados';

const abreviacoes: Record<string, string> = { Excelente: 'E', Bom: 'B', 'Atende Parcialmente': 'AP', Regular: 'R', 'Muito Ruim': 'MR' };
const valor = (media: number | null) => media == null ? '–' : <MediaConceito valor={media.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} conceito={conceito(media)} />;
const nomeDimensao = (r: LinhaResultado) => r.dimensao.trim() || 'Dimensão não informada';

export function MatrizResultados({ rows, publico }: { rows: LinhaResultado[]; publico: 'colaborador' | 'coordenador' }) {
  const dimensaoPrimeiro = publico === 'colaborador';
  const [dimensaoAberta, setDimensaoAberta] = useState<string | null>(null);
  const dimensaoAtiva = dimensaoAberta && rows.some(r => nomeDimensao(r) === dimensaoAberta) ? dimensaoAberta : null;
  const porQuestao = dimensaoAtiva !== null;
  // Colaborador: colunas = seção de quem respondeu; a área só é linha quando a planilha traz uma área de fato avaliada.
  const matriz = useMemo(() => {
    if (!dimensaoPrimeiro) return matrizResultados(rows);
    const { linha, coluna } = chavesColaborador(rows);
    const linhasMatriz = dimensaoAtiva ? rows.filter(r => nomeDimensao(r) === dimensaoAtiva) : rows;
    return matrizResultados(linhasMatriz, porQuestao ? r => r.textoQuestao : linha, coluna);
  }, [rows, dimensaoPrimeiro, dimensaoAtiva, porQuestao]);
  const semDetalhe = dimensaoPrimeiro && matriz.dimensoes.every(d => d.areas.every(a => !a.area));
  const mediaLinha = !semDetalhe && matriz.dimensoes.some(d => d.areas.length > 1);
  const rotuloDetalhe = porQuestao ? 'Questão avaliada' : 'Área';
  const nomeArea = (a: string) => a || 'Área não informada';
  // Only the collaborator overview groups repeated area labels; scores retain their original groups.
  const agruparAreas = dimensaoPrimeiro && !porQuestao && !semDetalhe;
  const linhas = matriz.dimensoes.flatMap(d => d.areas.map(a => ({ d, a })));
  if (agruparAreas) linhas.sort((x, y) => x.a.area.localeCompare(y.a.area) || x.d.dimensao.localeCompare(y.d.dimensao));
  const linhasTabela = linhas.map(({ d, a }, index) => {
    const inicioDimensao = index === 0 || linhas[index - 1].d !== d;
    const inicioArea = index === 0 || linhas[index - 1].a.area !== a.area;
    let tamanhoDimensao = 1, tamanhoArea = 1;
    while (index + tamanhoDimensao < linhas.length && linhas[index + tamanhoDimensao].d === d) tamanhoDimensao++;
    while (index + tamanhoArea < linhas.length && linhas[index + tamanhoArea].a.area === a.area) tamanhoArea++;
    return { d, a, inicioDimensao, inicioArea, tamanhoDimensao, tamanhoArea };
  });
  const tabelaRef = useRef<HTMLTableElement>(null);
  const [exportando, setExportando] = useState(false);
  const semestres = [...new Set(rows.map(r => r.semestre))].sort().join(', ');
  const titulo = `Resultado dos ${publico === 'colaborador' ? 'colaboradores' : 'coordenadores'} avaliando a instituição${semestres ? ` – ${semestres}` : ''}`;
  const exportar = async () => {
    const tabela = tabelaRef.current;
    if (!tabela) return;
    setExportando(true);
    try {
      const url = await toPng(tabela, { pixelRatio: 2, width: tabela.scrollWidth, height: tabela.scrollHeight,
        backgroundColor: getComputedStyle(document.body).backgroundColor });
      const link = document.createElement('a');
      link.href = url;
      link.download = `resultados-${publico}-${semestres.replace(/[, ]+/g, '-')}.png`;
      link.click();
    } catch {
      toast.error('Não foi possível exportar a imagem. Tente novamente.');
    } finally {
      setExportando(false);
    }
  };

  return <section className="space-y-3 border-t pt-6" aria-label={titulo}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-xl font-bold">{titulo}</h3>
      <div className="flex flex-wrap items-center gap-2">
      {dimensaoAtiva && <Button variant="outline" size="sm" onClick={() => setDimensaoAberta(null)}>Voltar às dimensões</Button>}
      <Button variant="outline" size="sm" className="gap-2" onClick={exportar} disabled={exportando || !rows.length}>
        {exportando ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageDown className="h-4 w-4" />}Exportar imagem
      </Button>
      </div>
    </div>
    {dimensaoPrimeiro && <p className="text-sm text-muted-foreground">Como ler: cada <strong>linha</strong> é o que foi avaliado (dimensão) e cada <strong>coluna</strong> é o departamento dos colaboradores que responderam. Todos os departamentos avaliaram todas as dimensões. <strong>Clique em uma dimensão para mostrar ou ocultar suas questões.</strong></p>}
    {!rows.length ? <p className="text-sm text-muted-foreground">Sem dados para os filtros selecionados.</p> :
      <div className="overflow-x-auto bg-background p-2">
        <table ref={tabelaRef} className="w-full border-collapse bg-background text-xs">
          <caption className="sr-only">{titulo}</caption>
          <thead><tr className="bg-primary text-primary-foreground">
            {dimensaoPrimeiro
              ? <>{!semDetalhe && <th scope="col" className="border p-2">{rotuloDetalhe}</th>}<th scope="col" className="border p-2">Dimensão avaliada</th></>
              : <><th scope="col" className="border p-2">Área</th><th scope="col" className="border p-2">Dimensão</th></>}
            {matriz.colunas.map(c => <th scope="col" key={c} className="h-48 border p-2 align-bottom"><span className="inline-block whitespace-nowrap uppercase [writing-mode:vertical-rl] rotate-180">{c}</span></th>)}
            {(mediaLinha || !dimensaoPrimeiro || porQuestao) && <th scope="col" className="border bg-secondary p-2 text-secondary-foreground"><span className="inline-block whitespace-nowrap [writing-mode:vertical-rl] rotate-180">{porQuestao && dimensaoPrimeiro ? 'MÉDIA DA QUESTÃO' : 'MÉDIA DAS ÁREAS'}</span></th>}
            {porQuestao && dimensaoPrimeiro && <th scope="col" className="border bg-secondary p-2 text-secondary-foreground"><span className="inline-block whitespace-nowrap [writing-mode:vertical-rl] rotate-180">CONCEITO DA QUESTÃO</span></th>}
            <th scope="col" className="border bg-secondary p-2 text-secondary-foreground"><span className="inline-block whitespace-nowrap [writing-mode:vertical-rl] rotate-180">MÉDIA DA DIMENSÃO</span></th>
          </tr></thead>
          <tbody>{linhasTabela.map(({ d, a, inicioDimensao, inicioArea, tamanhoDimensao, tamanhoArea }) => <tr key={JSON.stringify([d.dimensao, a.area])} className={inicioDimensao ? 'border-t-2 border-t-foreground' : ''}>
            {dimensaoPrimeiro
              ? <>{!semDetalhe && (!agruparAreas || inicioArea) && <th scope={agruparAreas ? 'rowgroup' : 'row'} rowSpan={agruparAreas ? tamanhoArea : 1} className="min-w-36 border p-2 text-left font-normal">{nomeArea(a.area)}</th>}{inicioDimensao && <th scope="rowgroup" rowSpan={tamanhoDimensao} className="min-w-36 border bg-muted p-2 text-center"><button type="button" className="inline-flex items-center justify-center gap-1 font-semibold underline decoration-muted-foreground/40 underline-offset-4 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-expanded={dimensaoAtiva === d.dimensao} aria-label={`${dimensaoAtiva === d.dimensao ? 'Ocultar' : 'Mostrar'} questões de ${d.dimensao}`} onClick={() => setDimensaoAberta(atual => atual === d.dimensao ? null : d.dimensao)}>{d.dimensao}{dimensaoAtiva === d.dimensao ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}</button></th>}</>
              : <><th scope="row" className="min-w-36 border p-2 text-left font-normal">{a.area}</th>{inicioDimensao && <th scope="rowgroup" rowSpan={tamanhoDimensao} className="min-w-36 border bg-muted p-2 text-center">{d.dimensao}</th>}</>}
            {a.porColuna.map((v, j) => <td key={matriz.colunas[j]} className="border px-2 py-1 text-center font-semibold">{valor(v)}</td>)}
            {(mediaLinha || !dimensaoPrimeiro || porQuestao) && <td className="border bg-muted px-2 py-1 text-center font-semibold">{valor(a.media)}</td>}
            {porQuestao && dimensaoPrimeiro && <td className="border bg-muted px-2 py-1 text-center font-semibold">{a.media == null ? '–' : <ConceitoResultado valor={conceito(a.media)} />}</td>}
            {inicioDimensao && <td rowSpan={tamanhoDimensao} className="border bg-secondary p-2 text-center font-bold">{valor(d.media)}</td>}
          </tr>)}
          <tr className="bg-secondary font-bold"><th colSpan={semDetalhe ? 1 : 2} className="border p-2 text-right">MÉDIA</th>
            {matriz.mediasColunas.map((v, j) => <td key={matriz.colunas[j]} className="border p-2 text-center">{valor(v)}</td>)}
            <td colSpan={(mediaLinha || !dimensaoPrimeiro || porQuestao ? 2 : 1) + (porQuestao && dimensaoPrimeiro ? 1 : 0)} className="border p-2 text-center">{valor(matriz.mediaGeral)}</td>
          </tr>
          <tr className="bg-secondary font-bold"><th colSpan={semDetalhe ? 1 : 2} className="border p-2 text-right">CONCEITO</th>
            {matriz.mediasColunas.map((v, j) => <td key={matriz.colunas[j]} className="border p-2 text-center">{v == null ? '–' : <ConceitoResultado valor={abreviacoes[conceito(v)]} />}</td>)}
            <td colSpan={(mediaLinha || !dimensaoPrimeiro || porQuestao ? 2 : 1) + (porQuestao && dimensaoPrimeiro ? 1 : 0)} className="border p-2 text-center">{matriz.mediaGeral == null ? '–' : <ConceitoResultado valor={abreviacoes[conceito(matriz.mediaGeral)]} />}</td>
          </tr></tbody>
        </table>
      </div>}
    <p className="text-xs text-muted-foreground">E = Excelente · B = Bom · AP = Atende Parcialmente · R = Regular · MR = Muito Ruim</p>
  </section>;
}