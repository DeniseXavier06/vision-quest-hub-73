import { useState } from 'react';
import { FileText, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import type { PublicoFeedback } from '@/lib/relatorio-feedback';
import type { LinhaResultado } from '@/lib/medidas';
import logo from '@/assets/modelo-feedback/logo.png.asset.json';
import capa from '@/assets/modelo-feedback/capa.png.asset.json';
import eixo from '@/assets/modelo-feedback/eixo.png.asset.json';

interface Props {
  /** Linhas conforme todos os filtros da aba. */
  rows: LinhaResultado[];
  /** Mesmos filtros sem o de semestre, para comparar com o semestre anterior. */
  comparacao: LinhaResultado[];
  filtros: string[];
  publico?: PublicoFeedback;
}

const comoDataUrl = async (url: string) => {
  const blob = await (await fetch(url)).blob();
  return new Promise<string>((ok, erro) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(String(leitor.result));
    leitor.onerror = () => erro(leitor.error);
    leitor.readAsDataURL(blob);
  });
};

/** Relatório de Autoavaliação – Feedback do Colaborador: gera primeiro e baixa em um clique separado. */
export function ExportarRelatorioFeedback({ rows, comparacao, filtros, publico = 'colaborador' }: Props) {
  const { toast } = useToast();
  const [gerando, setGerando] = useState(false);
  const [pronto, setPronto] = useState<{ blob: Blob; rows: LinhaResultado[]; semestre: string } | null>(null);
  const atual = pronto?.rows === rows ? pronto : null;

  const baixar = (p: { blob: Blob; semestre: string }) => {
    const url = URL.createObjectURL(p.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-autoavaliacao-feedback-${publico}-${p.semestre}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  const gerar = async () => {
    if (atual) return baixar(atual);
    setGerando(true);
    try {
      const [{ relatorioFeedback }, { criarPdfRelatorioFeedback }, imgLogo, imgCapa, imgEixo] = await Promise.all([
        import('@/lib/relatorio-feedback'), import('@/lib/relatorio-feedback-pdf'),
        comoDataUrl(logo.url), comoDataUrl(capa.url), comoDataUrl(eixo.url),
      ]);
      const dados = relatorioFeedback(rows, comparacao, publico);
      const doc = criarPdfRelatorioFeedback(dados, filtros, { logo: imgLogo, capa: imgCapa, eixo: imgEixo });
      setPronto({ blob: doc.output('blob'), rows, semestre: dados.semestre });
      toast({ title: 'Relatório pronto', description: `Relatório de ${dados.semestre}${dados.anterior ? `, comparado a ${dados.anterior}` : ''}. Clique em Baixar relatório de feedback.` });
    } catch {
      toast({ title: 'Não foi possível gerar o relatório', description: 'Tente novamente.', variant: 'destructive' });
    } finally {
      setGerando(false);
    }
  };

  return <Button variant="outline" onClick={gerar} disabled={gerando || !rows.some(r => r.media > 0)}>
    {gerando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}
    {atual ? 'Baixar relatório de feedback' : 'Relatório de feedback'}
  </Button>;
}
