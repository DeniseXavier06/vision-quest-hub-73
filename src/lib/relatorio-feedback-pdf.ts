import { jsPDF } from 'jspdf';
import autoTable, { type CellDef } from 'jspdf-autotable';
import { conceito } from './medidas';
import { CORES, SIGLAS } from './divulgacao-resultados-pdf';
import { analiseDimensao, analiseEixo, analiseGeral, fmtMedia, nomeEixo, resultadoSemestral, SEM_EIXO, type DimensaoFeedback, type EixoFeedback, type MediaFeedback, type RelatorioFeedback, type TextoFeedback } from './relatorio-feedback';

export interface ImagensFeedback { logo: string; capa: string; eixo: string }
type Cor = [number, number, number];
const ROXO: Cor = [123, 120, 186], MARINHO: Cor = [11, 74, 139], AZUL: Cor = [16, 32, 160], VERDE: Cor = [110, 150, 70], CLARO: Cor = [30, 144, 255];
const L = 960, A = 540;
const sigla = (n: number | null) => n == null ? '–' : SIGLAS[conceito(n)] ?? '–';
const cor = (n: number | null): Cor => (n == null ? [0, 0, 0] : CORES[sigla(n)] ?? [0, 0, 0]);
/** Mesma cor do conceito, clareada para ser lida sobre fundo preto. */
const corClara = (n: number | null): Cor => n == null ? [255, 255, 255] : cor(n).map(c => Math.round(c + (255 - c) * 0.55)) as Cor;

/** Relatório de Autoavaliação – Feedback (Colaborador), no modelo de slides da CPA: capa, eixo, dimensão com gráfico e análise, comparativo e resultado por eixo. */
export function criarPdfRelatorioFeedback(r: RelatorioFeedback, filtros: string[], imagens: ImagensFeedback) {
  const doc = new jsPDF({ unit: 'pt', format: [L, A], orientation: 'landscape' });
  doc.setProperties({ title: `Relatório de AutoAvaliação (Colaborador) – Feedback ${r.semestre}` });
  let primeira = true;
  const pagina = () => { if (primeira) primeira = false; else doc.addPage(); doc.setTextColor(0); };
  const texto = (t: string | string[], x: number, y: number, tamanho: number, estilo: 'normal' | 'bold' | 'italic' = 'normal', c: Cor = [0, 0, 0], align: 'left' | 'center' | 'right' = 'left') => {
    doc.setFont('helvetica', estilo); doc.setFontSize(tamanho); doc.setTextColor(...c); doc.text(t, x, y, { align, lineHeightFactor: 1.25 });
  };
  const legenda = (x: number, y: number) => autoTable(doc, {
    startY: y, margin: { left: x }, tableWidth: 150, theme: 'grid',
    head: [[{ content: 'CONCEITO', colSpan: 3 }]],
    body: [['MR', 'MUITO RUIM / PÉSSIMO', '1,0 a 2,0'], ['RE', 'REGULAR', '2,1 a 3,0'], ['AP', 'ATENDE PARCIALMENTE', '3,1 a 4,0'], ['B', 'BOM', '4,1 a 4,6'], ['E', 'EXCELENTE', '4,7 a 5,0'], ['N/A', 'NÃO SE APLICA', '-']],
    styles: { font: 'helvetica', fontSize: 5.5, cellPadding: 1.6, textColor: 0, lineColor: 0, lineWidth: 0.3 },
    headStyles: { fillColor: [135, 206, 235], textColor: 0, fontStyle: 'bold', halign: 'center' },
    columnStyles: { 0: { cellWidth: 22, halign: 'center', fontStyle: 'bold' }, 2: { cellWidth: 36 } },
    didParseCell: (c) => { if (c.section === 'body' && c.column.index < 2) c.cell.styles.textColor = CORES[String(c.row.cells[0].raw)] ?? 0; },
  });
  const caixa = (rotulo: string, valor: string, x: number, y: number, w: number, h: number, c: Cor = VERDE, tamanho = 18) => {
    doc.setFillColor(...MARINHO); doc.rect(x, y, w, 13, 'F');
    texto(rotulo, x + 5, y + 9.5, 7.5, 'bold', [255, 255, 255]);
    doc.setDrawColor(200); doc.setLineWidth(0.6); doc.setFillColor(255, 255, 255); doc.roundedRect(x, y + 13, w, h - 13, 3, 3, 'FD');
    doc.setFontSize(tamanho); doc.setFont('helvetica', 'normal');
    const linha: string = doc.splitTextToSize(valor, w - 12)[0];
    texto(linha, x + w / 2, y + 13 + (h - 13) / 2 + tamanho * 0.35, tamanho, 'normal', c, 'center');
  };

  // Capa
  pagina();
  doc.addImage(imagens.logo, 'PNG', 24, 18, 112, 50, 'logo', 'FAST');
  doc.setFillColor(230, 230, 230); doc.rect(190, 10, 520, 110, 'F');
  texto(['CENTRO UNIVERSITÁRIO DO RIO SÃO FRANCISCO', 'COMISSÃO PRÓPRIA DE AVALIAÇÃO'], 450, 60, 20, 'bold', [0, 0, 0], 'center');
  doc.addImage(imagens.capa, 'PNG', 265, 132, 370, 244, 'capa', 'FAST');
  texto('Relatório de AutoAvaliação (Colaborador) – Feedback', 450, 420, 26, 'normal', [0, 0, 0], 'center');
  texto(r.semestre, 450, 455, 26, 'normal', [0, 0, 0], 'center');

  const divisor = (titulo: string) => {
    pagina();
    doc.addImage(imagens.eixo, 'PNG', 250, 14, 300, 288, 'eixo', 'FAST');
    doc.setFillColor(...ROXO); doc.rect(0, 290, L, 250, 'F');
    texto('COLABORADOR', 50, 336, 38, 'bold', [255, 255, 255]);
    texto('AVALIANDO', 52, 370, 24, 'bold', [255, 255, 255]);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(30);
    const linhas: string[] = doc.splitTextToSize(titulo.toUpperCase(), L - 120);
    texto(linhas, L - 30, 480 - (linhas.length - 1) * 36, 30, 'bold', [255, 255, 255], 'right');
  };

  /** Barras verticais por departamento, com a média de cada um no topo. */
  const barras = (itens: MediaFeedback[], x: number, y: number, w: number, h: number) => {
    const base = y + h - 46, alto = h - 70, passo = w / Math.max(itens.length, 1), wBarra = Math.min(passo * 0.72, 90);
    doc.setDrawColor(225); doc.setLineWidth(0.5);
    [0, 2, 4].forEach(v => { const yy = base - (v / 5) * alto; doc.line(x, yy, x + w, yy); texto(v.toFixed(1).replace('.', ','), x - 6, yy + 2.5, 7, 'normal', [90, 90, 90], 'right'); });
    itens.forEach((item, i) => {
      const cx = x + passo * i + passo / 2, hb = (item.media / 5) * alto;
      doc.setFillColor(...MARINHO); doc.rect(cx - wBarra / 2, base - hb, wBarra, hb, 'F');
      doc.setFillColor(235, 240, 245); doc.roundedRect(cx - 17, base - hb + 5, 34, 14, 2, 2, 'F');
      texto(fmtMedia(item.media), cx, base - hb + 15.5, 9, 'bold', cor(item.media), 'center');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7);
      const nome: string[] = doc.splitTextToSize(item.nome.toUpperCase(), passo - 8).slice(0, 4);
      texto(nome, cx, base + 11, 7, 'normal', VERDE, 'center');
    });
  };

  const painelDimensao = (e: EixoFeedback, d: DimensaoFeedback) => {
    pagina();
    doc.setFillColor(238, 238, 238); doc.rect(20, 14, L - 40, A - 34, 'F');
    caixa('Eixo', e.eixo === SEM_EIXO ? e.eixo : `Eixo - ${nomeEixo(e.eixo)}`, 40, 26, 640, 68, VERDE, 24);
    caixa('Resultado Semestral', resultadoSemestral(d.variacao), 690, 26, 230, 68, d.variacao != null && d.variacao < 0 ? [200, 60, 40] : VERDE, 14);
    caixa('Dimensão', d.dimensao, 40, 104, 560, 68, VERDE, 22);
    caixa('Média Geral', fmtMedia(d.media), 610, 104, 170, 68, cor(d.media), 28);
    caixa('Conceito', sigla(d.media), 790, 104, 130, 68, cor(d.media), 26);
    doc.setFillColor(...MARINHO); doc.rect(40, 182, 880, 20, 'F');
    texto('Desempenho por Departamento', 480, 196, 11, 'normal', [255, 255, 255], 'center');
    doc.setFillColor(255, 255, 255); doc.rect(40, 202, 880, 300, 'F');
    barras(d.departamentos, 90, 214, 810, 280);
  };

  /** Página de texto com a aba do modelo; continua em nova página quando o texto não cabe. */
  const paginaTexto = (aba: string, larguraAba: number, t: TextoFeedback, resumo?: { media: number; conceito: string }, titulos = { rec: 'Recomendações:' }) => {
    let y = 0;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(15);
    if (larguraAba < L) larguraAba = Math.min(L - 220, Math.max(larguraAba, doc.getTextWidth(aba.toUpperCase()) + 50));
    const nova = () => {
      pagina();
      doc.setFillColor(...AZUL); doc.rect(larguraAba >= L ? 14 : 0, 0, larguraAba >= L ? L - 28 : larguraAba, 48, 'F');
      doc.setFont('helvetica', 'normal'); doc.setFontSize(15);
      texto(doc.splitTextToSize(aba.toUpperCase(), (larguraAba >= L ? L - 28 : larguraAba) - 30)[0], larguraAba >= L ? 24 : 22, 30, 15, 'normal', [255, 255, 255]);
      y = 80;
      if (resumo) {
        legenda(L - 190, 58);
        texto('Média da Dimensão: ', 40, 132, 12, 'bold');
        let x = 40 + doc.getTextWidth('Média da Dimensão: ');
        texto(fmtMedia(resumo.media), x, 132, 12, 'bold', cor(resumo.media)); x += doc.getTextWidth(fmtMedia(resumo.media));
        texto(' — Conceito: ', x, 132, 12, 'bold'); x += doc.getTextWidth(' — Conceito: ');
        texto(resumo.conceito.toUpperCase(), x, 132, 12, 'bold', cor(resumo.media));
        y = 166;
      }
    };
    const bloco = (s: string, estilo: 'normal' | 'bold' = 'normal', recuo = 0, marcador = '') => {
      doc.setFont('helvetica', estilo); doc.setFontSize(12.5);
      const linhas: string[] = doc.splitTextToSize(s, L - 80 - recuo - (marcador ? 16 : 0));
      const h = linhas.length * 16.5;
      if (y + h > A - 34) nova();
      if (marcador) texto(marcador, 40 + recuo, y, 12.5, estilo);
      texto(linhas, 40 + recuo + (marcador ? 16 : 0), y, 12.5, estilo);
      y += h + (marcador ? 3 : 10);
    };
    nova();
    t.paragrafos.forEach(p => bloco(p));
    if (t.recomendacoes.length) { y += 4; bloco(titulos.rec, 'bold'); t.recomendacoes.forEach(p => bloco(p, 'normal', 10, '•')); }
    if (t.planoAcao) { y += 8; bloco(`Plano de Ação: ${t.planoAcao}`, 'bold'); }
  };

  /** Barras horizontais lado a lado: semestre anterior (claro) e atual (escuro). */
  const comparativo = (titulo: string, itens: MediaFeedback[], x: number, y: number, w: number, h: number) => {
    doc.setFillColor(...MARINHO); doc.rect(x, y, w, 16, 'F');
    texto(titulo, x + w / 2, y + 11.5, 9, 'bold', [255, 255, 255], 'center');
    doc.setFillColor(255, 255, 255); doc.rect(x, y + 16, w, h - 16, 'F');
    [[r.anterior!, CLARO], [r.semestre, AZUL]].forEach(([s, c], i) => { doc.setFillColor(...(c as Cor)); doc.circle(x + 14 + i * 60, y + 30, 3.5, 'F'); texto(String(s), x + 21 + i * 60, y + 33, 8, 'normal', [60, 60, 60]); });
    const wRotulo = Math.min(190, w * 0.36), x0 = x + wRotulo, wB = w - wRotulo - 50, passo = Math.min(52, (h - 56) / Math.max(itens.length, 1)), hb = Math.min(15, passo * 0.38);
    itens.forEach((item, i) => {
      const yy = y + 46 + i * passo;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
      const nome: string[] = doc.splitTextToSize(item.nome.toUpperCase(), wRotulo - 14).slice(0, 2);
      texto(nome, x0 - 6, yy + hb + (nome.length > 1 ? -2 : 2.5), 7.5, 'normal', [90, 90, 90], 'right');
      [[item.anterior, CLARO], [item.media, AZUL]].forEach(([v, c], k) => {
        if (v == null) return;
        const wb = (Number(v) / 5) * wB;
        doc.setFillColor(...(c as Cor)); doc.rect(x0, yy + k * hb, wb, hb - 1, 'F');
        texto(fmtMedia(Number(v)), x0 + wb + 4, yy + k * hb + hb * 0.72, Math.min(10, hb * 0.8), 'normal', [0, 0, 0]);
      });
    });
  };

  const paginaComparativo = (e: EixoFeedback) => {
    pagina();
    doc.setFillColor(238, 238, 238); doc.rect(20, 14, L - 40, A - 34, 'F');
    caixa('Eixo', e.eixo === SEM_EIXO ? e.eixo : `Eixo - ${nomeEixo(e.eixo)}`, 40, 24, 880, 54, VERDE, 22);
    comparativo('Variação Média por Departamento', e.departamentos, 40, 86, 490, 416);
    comparativo('Variação Média por Semestre', [{ nome: 'Eixo', media: e.media, anterior: e.anterior }], 540, 86, 380, 110);
    comparativo('Variação Média por Dimensão', e.dimensoes.map(d => ({ nome: d.dimensao, media: d.media, anterior: d.anterior })), 540, 204, 380, 298);
  };

  r.eixos.forEach(e => {
    divisor(e.eixo === SEM_EIXO ? e.eixo : `Eixo - ${nomeEixo(e.eixo)}`);
    e.dimensoes.forEach(d => {
      painelDimensao(e, d);
      paginaTexto(d.dimensao, 310, analiseDimensao(d, r), { media: d.media, conceito: d.conceito });
    });
    if (r.anterior && e.anterior != null) paginaComparativo(e);
    paginaTexto(`Análise Eixo: ${nomeEixo(e.eixo)}`, L, analiseEixo(e, r), undefined, { rec: 'Recomendações Gerais do Eixo:' });
  });

  // Resultado por eixo: quadro eixo → dimensão × departamento.
  divisor('Resultado por Eixo');
  pagina();
  doc.setFillColor(0, 0, 0); doc.rect(40, 20, L - 80, 30, 'F');
  texto(`RESULTADO DOS COLABORADORES AVALIANDO A INSTITUIÇÃO - ${r.semestre}`, 50, 40, 14, 'bold', [255, 255, 255]);
  const verticais = [...r.departamentos, 'MÉDIA DAS DIMENSÕES', 'MÉDIA DO EIXO'];
  const nota = (v: number | null, extra: Partial<CellDef['styles']> = {}, span = 1): CellDef => ({ content: fmtMedia(v), rowSpan: span, styles: { textColor: cor(v), halign: 'center', valign: 'middle', ...extra } });
  const body: CellDef[][] = [];
  r.eixos.forEach((e, k) => e.dimensoes.forEach((d, i) => {
    const fundo: Cor = k % 2 ? [228, 228, 228] : [218, 232, 245];
    const linha: CellDef[] = [];
    if (i === 0) linha.push({ content: e.eixo, rowSpan: e.dimensoes.length, styles: { fontStyle: 'bold', halign: 'center', valign: 'middle', fillColor: fundo } });
    linha.push({ content: d.dimensao, styles: { fillColor: fundo } });
    r.departamentos.forEach(dep => linha.push(nota(d.departamentos.find(x => x.nome === dep)?.media ?? null, { fillColor: fundo })));
    linha.push(nota(d.media, { fontStyle: 'bold', fillColor: [0, 0, 0], textColor: corClara(d.media) }));
    if (i === 0) linha.push(nota(e.media, { fontStyle: 'bold', fillColor: [226, 239, 218] }, e.dimensoes.length));
    body.push(linha);
  }));
  const rodape = (rotulo: string, valor: (v: number | null) => string): CellDef[] => [
    { content: rotulo, colSpan: 2, styles: { halign: 'right', fontStyle: 'bold', fillColor: [142, 169, 219] } },
    ...r.departamentos.map(dep => { const v = r.mediasDepartamentos.find(x => x.nome === dep)?.media ?? null; return { content: valor(v), styles: { halign: 'center' as const, fontStyle: 'bold' as const, textColor: cor(v), fillColor: [142, 169, 219] as Cor } }; }),
    { content: valor(r.mediaGeral), colSpan: 2, styles: { halign: 'center', fontStyle: 'bold', textColor: corClara(r.mediaGeral), fillColor: [0, 0, 0] } },
  ];
  body.push(rodape('MÉDIA', fmtMedia), rodape('CONCEITO', sigla));
  const wCol = Math.min(52, (L - 80 - 170 - 250) / verticais.length);
  autoTable(doc, {
    startY: 62, margin: { left: 40, right: 40, top: 30, bottom: 30 }, theme: 'grid', tableWidth: 'wrap', rowPageBreak: 'avoid',
    head: [['Eixo', `Colaborador Avaliando a Instituição - ${r.semestre}`, ...verticais.map(() => '')]],
    body,
    styles: { font: 'helvetica', fontSize: 10.5, cellPadding: 4.5, textColor: 0, lineColor: 0, lineWidth: 0.4, overflow: 'linebreak', valign: 'middle' },
    headStyles: { fillColor: [255, 255, 255], textColor: 0, fontStyle: 'bold', halign: 'center', valign: 'middle', minCellHeight: 170 },
    columnStyles: Object.fromEntries([[0, { cellWidth: 170 }], [1, { cellWidth: 250 }], ...verticais.map((_, i) => [2 + i, { cellWidth: wCol }])]),
    didDrawCell: (c) => {
      if (c.section !== 'head' || c.column.index < 2) return;
      const k = c.column.index - 2, total = k >= r.departamentos.length;
      doc.setFillColor(...(total ? (k === verticais.length - 1 ? [226, 239, 218] as Cor : [0, 0, 0] as Cor) : [142, 169, 219] as Cor));
      doc.rect(c.cell.x, c.cell.y, c.cell.width, c.cell.height, 'FD');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...(total && k !== verticais.length - 1 ? [255, 255, 255] as Cor : [0, 0, 0] as Cor));
      const linhas: string[] = doc.splitTextToSize(verticais[k].toUpperCase(), c.cell.height - 8).slice(0, c.cell.width >= 30 ? 3 : 2);
      linhas.forEach((t, i) => doc.text(t, c.cell.x + c.cell.width / 2 + 3 + (i - (linhas.length - 1) / 2) * 11, c.cell.y + c.cell.height - 4, { angle: 90 }));
      doc.setTextColor(0);
    },
  });
  legenda(L - 190, Math.min((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 12, A - 110));
  paginaTexto('Análise Geral', L, { paragrafos: analiseGeral(r), recomendacoes: [] });

  const paginas = doc.getNumberOfPages();
  for (let p = 2; p <= paginas; p++) {
    doc.setPage(p);
    const rodapeTexto: string = doc.setFontSize(7).splitTextToSize(`Conforme os filtros: ${filtros.join(' | ')} · Análise gerada automaticamente a partir das médias · ${new Date().toLocaleDateString('pt-BR')}`, L - 140)[0];
    texto(rodapeTexto, 24, A - 8, 7, 'italic', [90, 90, 90]);
    texto(`${p}/${paginas}`, L - 24, A - 8, 7, 'italic', [90, 90, 90], 'right');
  }
  return doc;
}
