import { jsPDF } from 'jspdf';
import autoTable, { type CellDef } from 'jspdf-autotable';
import { conceito, mediaHierarquica, mediaQuestoes, type LinhaResultado } from './medidas';
import { chavesColaborador } from './matriz-resultados';
import { modalidadeRelatorio, analiseDivulgacao, dadosDivulgacao, ROTULO_PUBLICO, type PublicoDivulgacao } from './divulgacao-resultados';

type Cor = [number, number, number];
export const SIGLAS: Record<string, string> = { Excelente: 'E', Bom: 'B', 'Atende Parcialmente': 'AP', Regular: 'RE', 'Muito Ruim': 'MR' };
export const CORES: Record<string, Cor> = { E: [20, 130, 190], B: [46, 125, 50], AP: [200, 140, 0], RE: [200, 140, 0], MR: [220, 0, 0] };
const fmt = (n: number | null) => n == null ? '–' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sigla = (n: number | null) => n == null ? '–' : SIGLAS[conceito(n)] ?? '–';
const cor = (n: number | null): Cor => (n == null ? [0, 0, 0] : CORES[sigla(n)] ?? [0, 0, 0]);
const MAX_COLUNAS = 24;

/** PDF de divulgação no modelo da CPA: quadro por eixo/área, gráfico, análise e legenda de conceitos. */
export function criarPdfDivulgacao(rows: LinhaResultado[], publico: PublicoDivulgacao, filtros: string[]) {
  const d = dadosDivulgacao(rows, publico === 'colaboradores' ? { ...chavesColaborador(rows), geral: mediaQuestoes } : { geral: mediaHierarquica });
  const paisagem = d.colunas.length > 12;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: paisagem ? 'landscape' : 'portrait' });
  const largura = doc.internal.pageSize.getWidth(), altura = doc.internal.pageSize.getHeight();
  const m = 10, util = largura - m * 2;
  const modalidade = publico === 'colaboradores' ? '' : ` (${modalidadeRelatorio(rows)})`;
  const titulo = `RESULTADO DOS ${ROTULO_PUBLICO[publico].toUpperCase()} AVALIANDO A INSTITUIÇÃO${modalidade.toUpperCase()} - ${d.semestres.join(', ')}`;
  doc.setProperties({ title: titulo });
  let y = m;
  const garantir = (h: number) => { if (y + h > altura - 12) { doc.addPage(); y = m; } };
  const faixa = (texto: string, tamanho: number) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(tamanho);
    const linhas = doc.splitTextToSize(texto, util - 6);
    const h = linhas.length * tamanho * 0.42 + 4;
    garantir(h + 6);
    doc.setFillColor(0, 0, 0); doc.rect(m, y, util, h, 'F');
    doc.setTextColor(255); doc.text(linhas, m + 3, y + 2 + tamanho * 0.32, { lineHeightFactor: 1.15 });
    doc.setTextColor(0); y += h + 3;
  };

  faixa(titulo, 13);

  // Quadro: colunas em blocos para caber na página quando há muitos cursos.
  const nFixas = d.semArea ? 1 : 2;
  const blocos: number[][] = [];
  const indices = d.colunas.map((_, i) => i);
  for (let i = 0; i < Math.max(indices.length, 1); i += MAX_COLUNAS) blocos.push(indices.slice(i, i + MAX_COLUNAS));
  blocos.forEach((bloco, b) => {
    const ultimo = b === blocos.length - 1;
    const nTotais = ultimo ? (d.semArea ? 1 : 2) : 0;
    const wFixas = d.semArea ? [58] : [30, 52];
    const wTotal = 11;
    const wCol = Math.min(11, (util - wFixas.reduce((a, c) => a + c, 0) - nTotais * wTotal) / Math.max(bloco.length, 1));
    const verticais = [...bloco.map(j => d.colunas[j]), ...(ultimo ? (d.semArea ? ['MÉDIA DA DIMENSÃO'] : ['MÉDIA DAS ÁREAS', 'MÉDIA DO EIXO']) : [])];
    const nota = (v: number | null, extra: Partial<CellDef> = {}): CellDef => ({ content: fmt(v), styles: { textColor: cor(v), halign: 'center' }, ...extra });
    const body: CellDef[][] = [];
    d.dimensoes.forEach(dim => dim.itens.forEach((item, i) => {
      const linha: CellDef[] = [];
      if (!d.semArea && i === 0) linha.push({ content: dim.dimensao, rowSpan: dim.itens.length, styles: { fontStyle: 'bold', halign: 'center', valign: 'middle', fillColor: [235, 235, 235] } });
      linha.push({ content: item.nome, styles: d.semArea ? { fontStyle: 'bold' } : {} });
      bloco.forEach(j => linha.push(nota(item.porColuna[j])));
      if (ultimo) {
        linha.push(nota(item.media, { styles: { textColor: cor(item.media), halign: 'center', fontStyle: 'bold', fillColor: [245, 245, 245] } }));
        if (!d.semArea && i === 0) linha.push(nota(dim.media, { rowSpan: dim.itens.length, styles: { textColor: cor(dim.media), halign: 'center', valign: 'middle', fontStyle: 'bold', fillColor: [235, 235, 235] } }));
      }
      body.push(linha);
    }));
    const rodape = (rotulo: string, valor: (v: number | null) => string): CellDef[] => [
      { content: rotulo, colSpan: nFixas, styles: { halign: 'right', fontStyle: 'bold', fillColor: [210, 210, 210] } },
      ...bloco.map(j => ({ content: valor(d.mediasColunas[j]), styles: { halign: 'center' as const, fontStyle: 'bold' as const, textColor: cor(d.mediasColunas[j]), fillColor: [235, 235, 235] as Cor } })),
      ...(ultimo ? [{ content: valor(d.mediaGeral), colSpan: nTotais, styles: { halign: 'center' as const, fontStyle: 'bold' as const, textColor: cor(d.mediaGeral), fillColor: [210, 210, 210] as Cor } }] : []),
    ];
    body.push(rodape('MÉDIA', fmt), rodape('CONCEITO', sigla));
    const fonte = wCol < 8 ? 5.6 : 6.6;
    const hCabecalho = verticais.some(v => v.length > 28) ? 50 : 36;
    // Um bloco que cabe em uma página nunca é dividido entre duas.
    const hQuadro = hCabecalho + body.length * 4.8 + 6;
    if (y + hQuadro > altura - 12 && hQuadro < altura - 24) { doc.addPage(); y = m; }
    if (b) { doc.setFont('helvetica', 'italic'); doc.setFontSize(7); doc.text('Continuação do quadro', m, y + 2); y += 4; }
    autoTable(doc, {
      startY: y, margin: { left: m, right: m, top: m, bottom: 12 }, theme: 'grid', tableWidth: 'wrap', rowPageBreak: 'avoid',
      head: [[...(d.semArea ? ['Dimensão'] : ['Eixo / Dimensão', 'Área']), ...verticais.map(() => '')]],
      body,
      styles: { font: 'helvetica', fontSize: fonte, cellPadding: 0.9, textColor: 0, lineColor: 0, lineWidth: 0.15, overflow: 'linebreak', valign: 'middle' },
      headStyles: { fillColor: [255, 255, 255], textColor: 0, fontStyle: 'bold', halign: 'center', valign: 'middle', minCellHeight: hCabecalho },
      columnStyles: Object.fromEntries([
        ...wFixas.map((w, i) => [i, { cellWidth: w }]),
        ...verticais.map((_, i) => [nFixas + i, { cellWidth: i < bloco.length ? wCol : wTotal }]),
      ]),
      didDrawCell: (c) => {
        if (c.section !== 'head' || c.column.index < nFixas) return;
        const k = c.column.index - nFixas, total = k >= bloco.length;
        if (total) { doc.setFillColor(0, 0, 0); doc.rect(c.cell.x, c.cell.y, c.cell.width, c.cell.height, 'F'); doc.setTextColor(255); } else doc.setTextColor(0);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(fonte);
        const linhas: string[] = doc.splitTextToSize(verticais[k].toUpperCase(), c.cell.height - 2).slice(0, c.cell.width >= 6 ? 2 : 1);
        const passo = fonte * 0.42;
        linhas.forEach((t, i) => doc.text(t, c.cell.x + c.cell.width / 2 + fonte * 0.13 + (i - (linhas.length - 1) / 2) * passo, c.cell.y + c.cell.height - 1, { angle: 90 }));
        doc.setTextColor(0);
      },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  });

  // Gráfico de barras das médias por área (ou dimensão).
  const itens = d.itens.filter(i => i.media != null);
  if (itens.length) {
    const passo = 4.2, wRotulo = 70, x0 = m + wRotulo + 2, wBarras = util - wRotulo - 14;
    const hGrafico = itens.length * passo + 14;
    garantir(Math.min(hGrafico, altura - 30));
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8);
    doc.text(`RESULTADO DA AVALIAÇÃO POR ${d.semArea ? 'DIMENSÃO' : 'ÁREA'} ${d.semestres.join(', ')}`, largura / 2, y + 3, { align: 'center' });
    y += 9;
    const eixo = () => {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.setDrawColor(210); doc.setLineWidth(0.1);
      for (let v = 1; v <= 5; v += 0.5) doc.text(v.toFixed(2).replace('.', ','), x0 + ((v - 1) / 4) * wBarras, y, { align: 'center' });
      y += 2;
    };
    eixo();
    itens.forEach(item => {
      if (y + passo > altura - 12) { doc.addPage(); y = m + 4; eixo(); }
      for (let v = 1; v <= 5; v += 0.5) { const x = x0 + ((v - 1) / 4) * wBarras; doc.line(x, y, x, y + passo); }
      doc.setFont('helvetica', 'normal'); doc.setFontSize(6); doc.setTextColor(60);
      const nome: string = doc.splitTextToSize(item.rotulo, wRotulo)[0];
      doc.text(nome, x0 - 2, y + passo / 2 + 0.8, { align: 'right' });
      const w = ((item.media! - 1) / 4) * wBarras;
      doc.setFillColor(68, 114, 196); doc.rect(x0, y + 0.7, Math.max(w, 0.2), passo - 1.4, 'F');
      doc.setFont('helvetica', 'bold'); doc.setTextColor(0);
      doc.text(fmt(item.media), x0 + w + 1, y + passo / 2 + 0.8);
      y += passo;
    });
    doc.setDrawColor(0); y += 5;
  }

  // Análise automática.
  const paragrafos = analiseDivulgacao(d, publico);
  faixa('Análise', 9);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5);
  paragrafos.forEach(p => {
    const linhas: string[] = doc.splitTextToSize(p, util - 2);
    garantir(linhas.length * 3.8 + 2);
    doc.text(linhas, m + 1, y + 3, { lineHeightFactor: 1.25 });
    y += linhas.length * 3.8 + 2.5;
  });

  // Legenda de conceitos e recorte usado.
  garantir(30);
  autoTable(doc, {
    startY: y + 2, margin: { left: m, bottom: 12 }, tableWidth: 62, theme: 'grid',
    head: [[{ content: 'CONCEITO', colSpan: 3 }]],
    body: [['MR', 'MUITO RUIM / PÉSSIMO', '1,0 a 2,0'], ['RE', 'REGULAR', '2,1 a 3,0'], ['AP', 'ATENDE PARCIALMENTE', '3,1 a 4,0'], ['B', 'BOM', '4,1 a 4,6'], ['E', 'EXCELENTE', '4,7 a 5,0'], ['N/A', 'NÃO SE APLICA', '-']],
    styles: { font: 'helvetica', fontSize: 6, cellPadding: 0.8, textColor: 0, lineColor: 0, lineWidth: 0.15 },
    headStyles: { fillColor: [135, 206, 235], textColor: 0, fontStyle: 'bold', halign: 'center' },
    columnStyles: { 0: { cellWidth: 9, halign: 'center', fontStyle: 'bold' }, 2: { cellWidth: 14 } },
    didParseCell: (c) => { if (c.section === 'body' && c.column.index < 2) c.cell.styles.textColor = CORES[String(c.row.cells[0].raw)] ?? 0; },
  });
  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p); doc.setFont('helvetica', 'italic'); doc.setFontSize(6.5); doc.setTextColor(60);
    const rodape: string = doc.splitTextToSize(`Resultados conforme os filtros: ${filtros.join(' | ')} · Gerado em ${new Date().toLocaleDateString('pt-BR')}`, util - 20)[0];
    doc.text(rodape, m, altura - 6);
    if (paginas > 1) doc.text(`${p}/${paginas}`, largura - m, altura - 6, { align: 'right' });
  }
  return doc;
}
