import { Fragment, useMemo, useRef, useState } from 'react';
import { ImageDown, Loader2 } from 'lucide-react';
import { toPng } from 'html-to-image';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConceitoResultado, MediaConceito } from '@/components/ConceitoResultado';
import { conceito, type LinhaResultado } from '@/lib/medidas';
import { matrizResultados } from '@/lib/matriz-resultados';

const abreviacoes: Record<string, string> = { Excelente: 'E', Bom: 'B', 'Atende Parcialmente': 'AP', Regular: 'R', 'Muito Ruim': 'MR' };
const valor = (media: number | null) => media == null ? '–' : <MediaConceito valor={media.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} conceito={conceito(media)} />;

export function MatrizResultados({ rows, publico }: { rows: LinhaResultado[]; publico: 'colaborador' | 'coordenador' }) {
  const matriz = useMemo(() => matrizResultados(rows), [rows]);
  const tabelaRef = useRef<HTMLTableElement>(null);
  const [exportando, setExportando] = useState(false);
  const semestres = [...new Set(rows.map(r => r.semestre))].sort().join(', ');
  const dimensaoPrimeiro = publico === 'colaborador';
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
      <Button variant="outline" size="sm" className="gap-2" onClick={exportar} disabled={exportando || !rows.length}>
        {exportando ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageDown className="h-4 w-4" />}Exportar imagem
      </Button>
    </div>
    {!rows.length ? <p className="text-sm text-muted-foreground">Sem dados para os filtros selecionados.</p> :
      <div className="overflow-x-auto bg-background p-2">
        <table ref={tabelaRef} className="w-full border-collapse bg-background text-xs">
          <caption className="sr-only">{titulo}</caption>
          <thead><tr className="bg-primary text-primary-foreground">
            {dimensaoPrimeiro
              ? <><th scope="col" className="border p-2">Dimensão</th><th scope="col" className="border p-2">Área</th></>
              : <><th scope="col" className="border p-2">Área</th><th scope="col" className="border p-2">Dimensão</th></>}
            {matriz.colunas.map(c => <th scope="col" key={c} className="h-48 border p-2 align-bottom"><span className="inline-block whitespace-nowrap uppercase [writing-mode:vertical-rl] rotate-180">{c}</span></th>)}
            <th scope="col" className="border bg-secondary p-2 text-secondary-foreground"><span className="inline-block whitespace-nowrap [writing-mode:vertical-rl] rotate-180">MÉDIA DAS ÁREAS</span></th>
            <th scope="col" className="border bg-secondary p-2 text-secondary-foreground"><span className="inline-block whitespace-nowrap [writing-mode:vertical-rl] rotate-180">MÉDIA DA DIMENSÃO</span></th>
          </tr></thead>
          <tbody>{matriz.dimensoes.map(d => <Fragment key={d.dimensao}>{d.areas.map((a, i) => <tr key={a.area} className={i === 0 ? 'border-t-2 border-t-foreground' : ''}>
            {dimensaoPrimeiro
              ? <>{i === 0 && <th scope="rowgroup" rowSpan={d.areas.length} className="min-w-36 border bg-muted p-2 text-center">{d.dimensao}</th>}<th scope="row" className="min-w-36 border p-2 text-left font-normal">{a.area}</th></>
              : <><th scope="row" className="min-w-36 border p-2 text-left font-normal">{a.area}</th>{i === 0 && <th scope="rowgroup" rowSpan={d.areas.length} className="min-w-36 border bg-muted p-2 text-center">{d.dimensao}</th>}</>}
            {a.porColuna.map((v, j) => <td key={matriz.colunas[j]} className="border px-2 py-1 text-center font-semibold">{valor(v)}</td>)}
            <td className="border bg-muted px-2 py-1 text-center font-semibold">{valor(a.media)}</td>
            {i === 0 && <td rowSpan={d.areas.length} className="border bg-secondary p-2 text-center font-bold">{valor(d.media)}</td>}
          </tr>)}</Fragment>)}
          <tr className="bg-secondary font-bold"><th colSpan={2} className="border p-2 text-right">MÉDIA</th>
            {matriz.mediasColunas.map((v, j) => <td key={matriz.colunas[j]} className="border p-2 text-center">{valor(v)}</td>)}
            <td colSpan={2} className="border p-2 text-center">{valor(matriz.mediaGeral)}</td>
          </tr>
          <tr className="bg-secondary font-bold"><th colSpan={2} className="border p-2 text-right">CONCEITO</th>
            {matriz.mediasColunas.map((v, j) => <td key={matriz.colunas[j]} className="border p-2 text-center">{v == null ? '–' : <ConceitoResultado valor={abreviacoes[conceito(v)]} />}</td>)}
            <td colSpan={2} className="border p-2 text-center">{matriz.mediaGeral == null ? '–' : <ConceitoResultado valor={abreviacoes[conceito(matriz.mediaGeral)]} />}</td>
          </tr></tbody>
        </table>
      </div>}
    <p className="text-xs text-muted-foreground">E = Excelente · B = Bom · AP = Atende Parcialmente · R = Regular · MR = Muito Ruim</p>
  </section>;
}