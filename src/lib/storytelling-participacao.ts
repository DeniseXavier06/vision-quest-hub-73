type HistoricoParticipacao = {
  publico: string; short: string; p2024: number; p2025: number; p2026: number;
  priority: 1 | 2 | 3; reading: string; message: string; actions?: string[];
};

/** As taxas cadastradas são referências anuais do segundo semestre, não respostas. */
export function recorteParticipacao<T extends HistoricoParticipacao, U extends { ano: string }>(historico: T[], tendencia: U[], semestre = '') {
  const ano = semestre ? semestre.slice(0, 4) : '2026';
  const valido = ['2024', '2025', '2026'].includes(ano) && (!semestre || semestre === `${ano}.2`);
  const anterior = valido && ano !== '2024' ? String(Number(ano) - 1) : '';
  const valorAno = (s: T, a: string) => s[`p${a}` as 'p2024' | 'p2025' | 'p2026'];
  const segmentos = valido ? historico.map(s => {
    const valor = valorAno(s, ano);
    const variacao = anterior ? valor - valorAno(s, anterior) : null;
    const priority: 1 | 2 | 3 = valor < 50 ? 1 : variacao !== null && variacao < 0 ? 2 : 3;
    const reading = `Em ${ano}.2, a adesão histórica é ${valor.toLocaleString('pt-BR')}%. ${variacao === null ? 'Não há comparação anterior no triênio.' : `A variação em relação a ${anterior}.2 é ${variacao.toLocaleString('pt-BR')} pontos percentuais.`}`;
    const message = priority === 1 ? 'Priorizar comunicação segmentada e apoio das coordenações para ampliar a adesão.' : priority === 2 ? 'Reforçar a mobilização para recuperar a adesão em relação ao semestre anterior.' : 'Manter as práticas de mobilização e acompanhar a participação do público.';
    return { ...s, valor, variacao, priority, reading, message };
  }) : [];
  return { segmentos, tendencia: valido ? tendencia.filter(t => !semestre || t.ano === ano) : [], ano, anterior, media: segmentos.length ? segmentos.reduce((s,r) => s + r.valor, 0) / segmentos.length : 0 };
}