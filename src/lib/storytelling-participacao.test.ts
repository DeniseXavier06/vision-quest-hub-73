import { describe, expect, it } from 'vitest';
import { recorteParticipacao } from './storytelling-participacao';
const historico = [
  { publico: 'Alunos', short: 'Alunos', p2024: 72.97, p2025: 77.64, p2026: 79.77, priority: 3 as const, reading: '', message: '' },
  { publico: 'EAD', short: 'EAD', p2024: 33.88, p2025: 25.04, p2026: 21.72, priority: 1 as const, reading: '', message: '' },
];
const tendencia = ['2024', '2025', '2026'].map(ano => ({ ano }));
describe('semestre da participação', () => {
  it.each(['2024', '2025', '2026'])('filtra informações, gráfico e análise de %s.2', ano => {
    const r = recorteParticipacao(historico, tendencia, `${ano}.2`);
    expect(r.tendencia).toEqual([{ ano }]);
    expect(r.segmentos[0].valor).toBe(historico[0][`p${ano}`]);
    expect(r.segmentos[0].reading).toContain(`${ano}.2`);
    expect(r.media).toBe((r.segmentos[0].valor + r.segmentos[1].valor) / 2);
  });
  it('compara apenas com o ano anterior e atualiza prioridades', () => {
    const r = recorteParticipacao(historico, tendencia, '2025.2');
    expect(r.anterior).toBe('2024');
    expect(r.segmentos[0].variacao).toBeCloseTo(4.67);
    expect(r.segmentos[1].variacao).toBeCloseTo(-8.84);
    expect(r.segmentos[1].priority).toBe(1);
    expect(recorteParticipacao(historico, tendencia, '2024.2').segmentos[0].variacao).toBeNull();
  });
  it('Todos mantém o triênio e usa o último semestre nos indicadores', () => {
    const r = recorteParticipacao(historico, tendencia);
    expect(r.tendencia).toHaveLength(3);
    expect(r.segmentos[0].valor).toBe(79.77);
  });
  it('não atribui taxas anuais a um semestre sem referência cadastrada', () => {
    expect(recorteParticipacao(historico, tendencia, '2025.1').segmentos).toEqual([]);
    expect(recorteParticipacao(historico, tendencia, '2027.2').tendencia).toEqual([]);
  });
});