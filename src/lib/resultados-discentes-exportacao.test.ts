import { describe, expect, it } from 'vitest';
import { dadosPdfDiscentes, filtrarResultados } from './resultados-discentes-exportacao';
import type { ResultadoDiscente } from './storytelling-discentes';

const base: ResultadoDiscente = { semestre: '2026.2', nivel: 'Alunos', curso: 'Direito', dimensao: 'Instituição', area: 'Biblioteca', textoQuestao: 'Acervo', professor: '', media: 3.5, peso: 2, excelente: 8, bom: 6, atendeParcialmente: 4, regular: 2, muitoRuim: 0, naoSeAplica: 0, total: 20 };
describe('PDF Discentes respeita os filtros do painel', () => {
  it('exporta somente o semestre selecionado', () => {
    const rows = filtrarResultados([base, { ...base, semestre: '2025.2', media: 5 }], { semestres: ['2026.2'], campos: {} });
    expect(dadosPdfDiscentes(rows).semestres.map(s => s.semestre)).toEqual(['2026.2']);
    expect(dadosPdfDiscentes(rows).geral.media).toBe(3.5);
  });
  for (const [campo, outro] of [['nivel', 'Professores'], ['curso', 'Enfermagem'], ['dimensao', 'Professor'], ['area', 'Laboratórios']] as const) {
    it(`respeita o filtro de ${campo}`, () => {
      const rows = filtrarResultados([base, { ...base, [campo]: outro, total: 100 }], { semestres: [], campos: { [campo]: base[campo] } });
      expect(dadosPdfDiscentes(rows).geral.respostas).toBe(20);
      expect(rows).toEqual([base]);
    });
  }
  it('preserva todas as questões e prioridades do recorte sem limite de página', () => {
    const rows = Array.from({ length: 75 }, (_, i) => ({ ...base, textoQuestao: `Questão ${i}` }));
    const dados = dadosPdfDiscentes(rows);
    expect(dados.questoes).toHaveLength(75);
    expect(dados.prioridades[0].evidencias).toHaveLength(75);
    expect(dados.geral.respostas).toBe(1500);
  });
});