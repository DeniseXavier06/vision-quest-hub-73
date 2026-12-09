import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { nomeArquivoProfessor, type ResultadoProfessor } from './resultado-professor';
import { nomeArquivoCoordenador, type ResultadoCoordenador } from './resultado-coordenador';

export interface ImagensModelo { timbrado: string; agradecimento: string }

const umaCasa = (n: number) => n.toFixed(1);
const duasCasas = (n: number) => n.toFixed(2);

interface FolhaPdf { titulo: string; campos: [string, string][]; questoes: { questao: string; media: number }[]; media: number; sigla: string }

/** Modelo timbrado da CPA: uma folha por item e a folha final de agradecimento, igual para professores e coordenadores. */
function montarPdf(nome: string, folhas: FolhaPdf[], imagens: ImagensModelo) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  doc.setProperties({ title: nome.replace(/\.pdf$/, '') });
  const largura = doc.internal.pageSize.getWidth();
  const altura = doc.internal.pageSize.getHeight();
  const fundo = () => doc.addImage(imagens.timbrado, 'JPEG', 0, 0, largura, altura, 'timbrado', 'FAST');

  folhas.forEach((folha, i) => {
    if (i) doc.addPage();
    fundo();
    doc.setTextColor(0);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14);
    doc.text(folha.titulo, largura / 2, 47, { align: 'center' });
    let y = 58;
    const campo = (rotulo: string, valor: string) => {
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5);
      doc.text(`${rotulo}:`, 30, y);
      const x = 30 + doc.getTextWidth(`${rotulo}: `) + 1;
      doc.setFont('helvetica', 'normal');
      const linhas = doc.splitTextToSize(valor || '-', largura - x - 25);
      doc.text(linhas, x, y);
      y += 4 + linhas.length * 5.5;
    };
    folha.campos.forEach(([rotulo, valor]) => campo(rotulo, valor));
    const paginaInicial = doc.getNumberOfPages();
    autoTable(doc, {
      startY: y, margin: { left: 27.5, right: 25, top: 45, bottom: 30 },
      head: [['Questionário', 'Média']],
      body: folha.questoes.map(q => [q.questao, umaCasa(q.media)]),
      foot: [['Média', duasCasas(folha.media)], ['Conceito', folha.sigla]],
      showFoot: 'lastPage', theme: 'grid', rowPageBreak: 'avoid',
      styles: { font: 'helvetica', fontSize: 10, cellPadding: 1.4, textColor: 0, lineColor: 0, lineWidth: 0.2, overflow: 'linebreak' },
      headStyles: { fillColor: [128, 128, 128], textColor: 255, fontStyle: 'bold', halign: 'center' },
      bodyStyles: { fillColor: [232, 232, 232] },
      alternateRowStyles: { fillColor: [250, 250, 250] },
      footStyles: { fillColor: [191, 191, 191], textColor: 0, fontStyle: 'bold' },
      columnStyles: { 1: { cellWidth: 32, halign: 'center' } },
      didParseCell: (d) => { if (d.section === 'foot') d.cell.styles.halign = d.column.index === 0 ? 'right' : 'center'; },
      // Folhas longas continuam em nova página com o mesmo timbrado.
      willDrawPage: (d) => { if (d.pageNumber > 1 && doc.getNumberOfPages() > paginaInicial) fundo(); },
    });
  });

  // Folha final do modelo: agradecimento, legenda de conceitos e assinatura da CPA.
  doc.addPage();
  doc.setTextColor(0);
  doc.addImage(imagens.agradecimento, 'JPEG', 28, 25, 28, 23.4, 'agradecimento', 'FAST');
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11.5);
  doc.text('Agradecemos por seu tempo e atenção. Sua participação é fundamental para o nosso crescimento e nos inspira a manter o foco em oferecer o melhor ambiente para todos.',
    59, 33, { maxWidth: 76, align: 'justify', lineHeightFactor: 1.35 });
  const cores: Record<string, [number, number, number]> = { MR: [255, 0, 0], RE: [255, 192, 0], AP: [255, 192, 0], B: [56, 142, 60], E: [41, 171, 226], 'N/A': [0, 0, 0] };
  autoTable(doc, {
    startY: 21, margin: { left: 139, right: 17 }, theme: 'grid',
    head: [[{ content: 'CONCEITO', colSpan: 3 }]],
    body: [['MR', 'MUITO RUIM / PÉSSIMO', '1,0 a 2,0'], ['RE', 'REGULAR', '2,1 a 3,0'], ['AP', 'ATENDE PARCIALMENTE', '3,1 a 4,0'], ['B', 'BOM', '4,1 a 4,6'], ['E', 'EXCELENTE', '4,7 a 5,0'], ['N/A', 'NÃO SE APLICA', '-']],
    styles: { font: 'helvetica', fontSize: 6, cellPadding: 0.9, textColor: 0, lineColor: 0, lineWidth: 0.15 },
    headStyles: { fillColor: [135, 206, 235], textColor: 0, fontStyle: 'bold', halign: 'center' },
    columnStyles: { 0: { cellWidth: 9, halign: 'center', fontStyle: 'bold' }, 2: { cellWidth: 13 } },
    didParseCell: (d) => { if (d.section === 'body' && d.column.index < 2) d.cell.styles.textColor = cores[String(d.row.cells[0].raw)] ?? 0; },
  });
  doc.setFontSize(11.5); doc.setFont('helvetica', 'normal');
  doc.text('Com gratidão,', 30, 68);
  doc.setFont('helvetica', 'bold');
  doc.text('Profa. Mestra Denise Xavier dos Santos', 30, 78);
  doc.setFont('helvetica', 'normal');
  doc.text('Coordenadora da CPA', 30, 83);
  doc.text('Unirios – Centro Universitário do Rio São Francisco', 30, 88);
  return doc;
}

/** PDF no modelo "Resultado do Aluno Avaliando Professor": uma folha timbrada por disciplina. */
export function criarPdfResultadoProfessor(resultado: ResultadoProfessor, imagens: ImagensModelo) {
  return montarPdf(nomeArquivoProfessor(resultado), resultado.folhas.map(folha => ({
    titulo: `Resultado do Aluno Avaliando Professor – ${folha.semestre}`,
    campos: [['CURSO', folha.curso], ['PROFESSOR', resultado.professor], ['DISCIPLINA', folha.disciplina], ['EMAIL', resultado.email]],
    questoes: folha.questoes, media: folha.media, sigla: folha.sigla,
  })), imagens);
}

/** PDF para o coordenador: um curso, na área de atendimento do coordenador, em um semestre e nível. */
export function criarPdfResultadoCoordenador(resultado: ResultadoCoordenador, imagens: ImagensModelo) {
  return montarPdf(nomeArquivoCoordenador(resultado), [{
    titulo: `Resultado do Aluno Avaliando o Coordenador – ${resultado.semestre}`,
    campos: [['CURSO', resultado.curso], ['ÁREA', resultado.area], ['SEMESTRE', resultado.semestre], ['NÍVEL', resultado.nivel]],
    questoes: resultado.questoes, media: resultado.media, sigla: resultado.sigla,
  }], imagens);
}
