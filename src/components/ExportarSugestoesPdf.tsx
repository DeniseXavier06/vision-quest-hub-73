import { useState } from 'react';
import { FileDown, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import type { SugestaoExportavel } from '@/lib/sugestoes-exportacao';

interface Props {
  rows: SugestaoExportavel[];
  filtros: string[];
  publico?: 'discentes' | 'colaboradores';
}

/** Gera primeiro e baixa em outro clique para não perder a ativação do navegador. */
export function ExportarSugestoesPdf({ rows, filtros, publico = 'discentes' }: Props) {
  const { toast } = useToast();
  const [gerando, setGerando] = useState(false);
  const [pronto, setPronto] = useState<{ blob: Blob; rows: SugestaoExportavel[] } | null>(null);

  const baixar = (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sugestoes-${publico}-${new Date().toISOString().slice(0, 10)}.pdf`;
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
    setGerando(true);
    try {
      const { criarPdfSugestoes } = await import('@/lib/sugestoes-pdf');
      const doc = criarPdfSugestoes(rows, filtros, publico);
      setPronto({ blob: doc.output('blob'), rows });
      toast({ title: 'PDF pronto', description: `Clique em Baixar PDF para salvar as ${rows.length} sugestões filtradas.` });
    } catch {
      toast({ title: 'Não foi possível gerar o PDF', description: 'Tente novamente.', variant: 'destructive' });
    } finally {
      setGerando(false);
    }
  };

  return <Button variant="outline" onClick={exportar} disabled={gerando || !rows.length}>
    {gerando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}
    {pronto?.rows === rows ? 'Baixar PDF' : 'Exportar PDF'}
  </Button>;
}
