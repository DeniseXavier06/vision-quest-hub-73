import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { classificarSentimento, resumoSentimentos } from './sentimento';
import type { SugestaoExportavel } from './sugestoes-exportacao';

const ROTULOS = { positivo: 'Positivo', negativo: 'Negativo', neutro: 'Neutro' } as const;

/** Gera todas as sugestões do recorte, com paginação e quebra de textos longos. */
export function criarPdfSugestoes(rows: SugestaoExportavel[], filtros: string[], publico: 'discentes' | 'colaboradores' = 'discentes') {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const margem = 12;
  const largura = doc.internal.pageSize.getWidth();
  const altura = doc.internal.pageSize.getHeight();
  let y = 18;
  doc.setFontSize(17);
  doc.text(`CPA UniRios - Sugestões dos ${publico}`, margem, y);
  y += 8;
  doc.setFontSize(9);
  const descricao = doc.splitTextToSize(filtros.join(' | '), largura - margem * 2);
  doc.text(descricao, margem, y);
  y += descricao.length * 4.5 + 3;
  doc.text(`Gerado em ${new Date().toLocaleDateString('pt-BR')} | ${rows.length} sugestões`, margem, y);
  y += 8;

  const resumo = resumoSentimentos(rows.map(r => r.sugestao));
  autoTable(doc, {
    startY: y,
    margin: { left: margem, right: margem, top: 16, bottom: 16 },
    head: [['Sentimento', 'Quantidade', 'Participação']],
    body: (['positivo', 'neutro', 'negativo'] as const).map(k => [ROTULOS[k], resumo[k], rows.length ? `${(resumo[k] / rows.length * 100).toFixed(1).replace('.', ',')}%` : '0,0%']),
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: [55, 65, 65] },
  });
  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;

  autoTable(doc, {
    startY: y,
    margin: { left: margem, right: margem, top: 16, bottom: 16 },
    head: [['Semestre', publico === 'colaboradores' ? 'Departamento' : 'Curso', 'Dimensão', 'Área', 'Sentimento', 'Sugestão e questão']],
    body: rows.map(r => [
      r.semestre,
      r.nome_curso,
      r.dimensao,
      r.area,
      ROTULOS[classificarSentimento(r.sugestao)],
      `${r.sugestao}${r.texto_questao ? `\nQuestão: ${r.texto_questao}` : ''}`,
    ]),
    styles: { fontSize: 8, cellPadding: 2, overflow: 'linebreak', valign: 'top' },
    headStyles: { fillColor: [55, 65, 65] },
    columnStyles: {
      0: { cellWidth: 20 }, 1: { cellWidth: 46 }, 2: { cellWidth: 38 },
      3: { cellWidth: 40 }, 4: { cellWidth: 22 }, 5: { cellWidth: 'auto' },
    },
    rowPageBreak: 'avoid',
  });

  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.text(`CPA UniRios | Sugestões dos ${publico} | Página ${i} de ${paginas}`, largura - margem, altura - 7, { align: 'right' });
  }
  return doc;
}
