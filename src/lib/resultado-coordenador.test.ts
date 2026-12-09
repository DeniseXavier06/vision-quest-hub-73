import { describe, expect, it } from 'vitest';
import { arquivosCoordenadorPorCurso, ehAreaCoordenador, nomeArquivoCoordenador, resultadosPorCoordenador } from './resultado-coordenador';
import type { LinhaResultado } from './medidas';

const AREA = 'Atendimento do coordenador aos alunos';
const linha = (p: Partial<LinhaResultado>): LinhaResultado => ({
  semestre: '2026.2', nivel: 'Alunos', curso: 'Direito', dimensao: 'Avaliando o Curso', area: AREA, textoQuestao: 'Q1',
  excelente: 1, bom: 0, atendeParcialmente: 0, regular: 0, muitoRuim: 0, naoSeAplica: 0, total: 1, media: 5, ...p,
});

describe('resultado para coordenadores', () => {
  it('só vale para a área de atendimento do coordenador aos alunos', () => {
    expect(ehAreaCoordenador(AREA)).toBe(true);
    expect(ehAreaCoordenador('Infraestrutura')).toBe(false);
    expect(ehAreaCoordenador('')).toBe(false);
    expect(resultadosPorCoordenador([linha({ area: 'Infraestrutura' })])).toEqual([]);
  });

  it('gera um arquivo por curso, semestre e nível', () => {
    const r = resultadosPorCoordenador([
      linha({}), linha({ textoQuestao: 'Q2', media: 3 }),
      linha({ semestre: '2025.2' }), linha({ nivel: 'Alunos EAD' }), linha({ curso: 'Enfermagem' }),
    ]);
    expect(r.map(x => [x.curso, x.semestre, x.nivel])).toEqual([
      ['Direito', '2026.2', 'Alunos'], ['Direito', '2026.2', 'Alunos EAD'], ['Direito', '2025.2', 'Alunos'], ['Enfermagem', '2026.2', 'Alunos'],
    ]);
    expect(r[0].questoes).toEqual([{ questao: 'Q1', media: 5 }, { questao: 'Q2', media: 3 }]);
    expect(r[0].media).toBe(4);
  });

  it('nomeia o arquivo como Curso_Área_Semestre_Nível e separa uma pasta por curso', () => {
    const r = resultadosPorCoordenador([linha({}), linha({ curso: 'Enfermagem', nivel: 'Alunos EAD' })]);
    expect(nomeArquivoCoordenador(r[0])).toBe(`Direito_${AREA}_2026.2_Alunos.pdf`);
    expect(arquivosCoordenadorPorCurso(r).map(a => `${a.pasta}/${a.nome}`)).toEqual([
      `Direito/Direito_${AREA}_2026.2_Alunos.pdf`, `Enfermagem/Enfermagem_${AREA}_2026.2_Alunos EAD.pdf`,
    ]);
  });
});
