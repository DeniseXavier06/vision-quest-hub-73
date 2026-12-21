import * as XLSX from 'xlsx';
import { FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import type { LinhaResultado } from '@/lib/medidas';
import { COLUNAS_PRIORIDADES_ACOES, COLUNAS_QUESTOES_ACOES, questoesParaAcoes, type PublicoQuestoes } from '@/lib/questoes-acoes';

/** Exporta em Excel as questões abaixo de "Bom", no formato que a tela de Ações importa. */
export function ExportarQuestoesAcoes({ rows, publico }: { rows: LinhaResultado[]; publico: PublicoQuestoes }) {
  const exportar = () => {
    const linhas = questoesParaAcoes(rows, publico);
    if (!linhas.length) { toast.info(publico === 'Colaborador' ? 'Nenhuma área prioritária nos filtros atuais.' : 'Nenhuma questão com conceito Atende Parcialmente ou inferior nos filtros atuais.'); return; }
    const colunas = [...COLUNAS_QUESTOES_ACOES, ...(publico === 'Colaborador' ? COLUNAS_PRIORIDADES_ACOES : [])];
    const ws = XLSX.utils.json_to_sheet(linhas, { header: colunas });
    ws['!cols'] = colunas.map(c => ({ wch: ['Ação', 'Meta', 'Questão'].includes(c) ? 60 : c === 'Setores' || c === 'Área' || c === 'Dimensão' ? 32 : 16 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Questões para ações');
    XLSX.writeFile(wb, `questoes-para-acoes-${publico.toLowerCase()}-${String(linhas[0]['Semestre'])}.xlsx`);
    toast.success(`${linhas.length} questões exportadas.`);
  };
  return (
    <Button variant="outline" size="sm" className="gap-2" onClick={exportar} disabled={!rows.length}>
      <FileSpreadsheet className="w-4 h-4" />Exportar questões para Ações
    </Button>
  );
}
