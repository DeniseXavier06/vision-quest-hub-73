import { useState } from 'react';
import { FileDown, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import type { CampoGrupoPdf, LinhaPdf } from '@/lib/resultados-discentes-exportacao';
import type { PublicoDivulgacao } from '@/lib/divulgacao-resultados';

interface Props {
  rows: LinhaPdf[];
  titulo: string;
  arquivo: string;
  filtros: string[];
  campos?: CampoGrupoPdf[];
  rotuloCurso?: string;
  /** Gera o PDF de divulgação (quadro, gráfico e análise) em vez do relatório completo. */
  divulgacao?: PublicoDivulgacao;
}

/** Gera primeiro e deixa o download em um clique separado, preservando a ativação do navegador. */
export function ExportarResultadosPdf({ rows, titulo, arquivo, filtros, campos, rotuloCurso, divulgacao }: Props) {
  const { toast } = useToast();
  const [exportando, setExportando] = useState(false);
  const [pronto, setPronto] = useState<{ blob: Blob; rows: LinhaPdf[] } | null>(null);

  const baixar = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${arquivo}-${new Date().toISOString().slice(0, 10)}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };

  const exportar = async () => {
    if (pronto?.rows === rows) {
      baixar(pronto.blob);
      return;
    }
    setExportando(true);
    try {
      const doc = divulgacao
        ? (await import('@/lib/divulgacao-resultados-pdf')).criarPdfDivulgacao(rows, divulgacao, filtros)
        : (await import('@/lib/resultados-discentes-pdf')).criarPdfResultadosDiscentes(rows, filtros, { titulo, campos, rotuloCurso });
      setPronto({ blob: doc.output('blob'), rows });
      toast({ title: 'PDF pronto', description: `Clique em ${divulgacao ? 'Baixar divulgação' : 'Baixar PDF'} para salvar o arquivo.` });
    } catch {
      toast({ title: 'Não foi possível gerar o PDF', description: 'Tente novamente.', variant: 'destructive' });
    } finally {
      setExportando(false);
    }
  };

  return <Button variant="outline" onClick={exportar} disabled={exportando || !rows.length}>
    {exportando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
    {divulgacao ? (pronto?.rows === rows ? 'Baixar divulgação' : 'Resultado para divulgação') : pronto?.rows === rows ? 'Baixar PDF' : 'Exportar PDF'}
  </Button>;
}
