import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { dadosPdfDiscentes, type CampoGrupoPdf } from './resultados-discentes-exportacao';
import type { ResultadoDiscente } from './storytelling-discentes';

const fmt = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Relatório completo e paginado; nunca limita os resultados à página visível. */
export function criarPdfResultadosDiscentes(
  rows: (ResultadoDiscente & { disciplina?: string })[], filtros: string[],
  opcoes: { titulo?: string; campos?: CampoGrupoPdf[] } = {},
) {
  const titulo = opcoes.titulo ?? 'Discentes';
  const dados = dadosPdfDiscentes(rows, opcoes.campos);
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape' });
  const margem = 14;
  const largura = doc.internal.pageSize.getWidth();
  const altura = doc.internal.pageSize.getHeight();
  let y = 20;
  doc.setFontSize(18);
  doc.text(`CPA UniRios - Resultados ${titulo}`, margem, y);
  y += 8;
  doc.setFontSize(10);
  const linhas = doc.splitTextToSize(filtros.join(' | '), largura - margem * 2);
  doc.text(linhas, margem, y);
  y += linhas.length * 5 + 4;
  doc.text(`Gerado em ${new Date().toLocaleDateString('pt-BR')}`, margem, y);
  y += 10;

  const tabela = (titulo: string, head: string[], body: (string | number)[][]) => {
    if (y > altura - 45) { doc.addPage(); y = 20; }
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.text(titulo, margem, y);
    doc.setFont('helvetica', 'normal');
    autoTable(doc, {
      startY: y + 4, margin: { left: margem, right: margem, top: 16, bottom: 16 },
      head: [head], body, styles: { fontSize: 9, cellPadding: 2, overflow: 'linebreak' },
      rowPageBreak: 'avoid', headStyles: { fillColor: [55, 65, 65] },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12;
  };
  const cabecalho = ['Média', 'Conceito', '% Favorável', 'Total de respostas'];
  const valores = (r: typeof dados.geral) => [fmt(r.media), r.conceito, `${fmt(r.favoravel)}%`, r.respostas.toLocaleString('pt-BR')];
  tabela('1. Panorama', cabecalho, [valores(dados.geral)]);
  tabela('Visão geral por semestre', ['Semestre', ...cabecalho], dados.semestres.map(r => [r.semestre, ...valores(r)]));

  const rotulos: Record<CampoGrupoPdf, string> = { curso: 'Curso', dimensao: 'Dimensão', area: 'Área', professor: 'Professor', disciplina: 'Disciplina' };
  for (const grupo of dados.grupos) {
    tabela(`2. Médias por ${rotulos[grupo.campo]}`, [rotulos[grupo.campo], ...cabecalho], grupo.dados.map(r => [r.nome, ...valores(r)]));
  }
  tabela('3. Questões - média e conceito', ['Questão', 'Dimensão', 'Área', ...dados.semestres.map(s => s.semestre), 'Média', 'Conceito'],
    dados.questoes.map(q => [q.questao, q.dimensao, q.area, ...q.porSemestre.map(m => m === null ? '-' : fmt(m)), fmt(q.media), q.conceito]));
  tabela('4. Prioridades para os planos de ação', ['Nível', 'Curso', 'Dimensão', 'Área', 'Média', 'Conceito', 'Questões (média)'],
    dados.prioridades.length ? dados.prioridades.flatMap(p => p.evidencias.map(e => [p.nivel, p.curso, p.dimensao, p.area, fmt(p.media), p.conceito, `${e.questao} (${fmt(e.media)})`])) : [['Sem áreas prioritárias no recorte selecionado.', '', '', '', '', '', '']]);
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i); doc.setFontSize(8);
    doc.text(`CPA UniRios | ${titulo} | Página ${i} de ${paginas}`, largura - margem, altura - 7, { align: 'right' });
  }
  return doc;
}
