import { describe, expect, it } from 'vitest';
import { areaAvaliada, chavesColaborador, matrizResultados } from './matriz-resultados';
import type { LinhaResultado } from './medidas';

const linha = (patch: Partial<LinhaResultado> = {}): LinhaResultado => ({
  semestre: '2026.2', nivel: 'Colaboradores', curso: 'Seção A', dimensao: 'Instituição',
  area: 'Gestão', textoQuestao: 'Questão', excelente: 0, bom: 1, atendeParcialmente: 0,
  regular: 0, muitoRuim: 0, naoSeAplica: 0, total: 1, media: 4, ...patch,
});
describe('matriz de resultados por público', () => {
  it('preserva áreas distintas em cada dimensão e médias por seção', () => {
    const m = matrizResultados([linha(), linha({ curso: 'Seção B', media: 2 }), linha({ dimensao: 'Serviços', media: 5 })]);
    expect(m.colunas).toEqual(['Seção A', 'Seção B']);
    expect(m.dimensoes.map(d => [d.dimensao, d.areas[0].area, d.areas[0].porColuna])).toEqual([
      ['Instituição', 'Gestão', [4, 2]], ['Serviços', 'Gestão', [5, null]],
    ]);
    expect(m.mediasColunas).toEqual([4.5, 2]);
    expect(m.mediaGeral).toBe(3.67);
  });
  it('respeita pesos e não transforma ausência de avaliação em zero', () => {
    const m = matrizResultados([linha({ media: 4, peso: 3 }), linha({ media: 2, peso: 1 }), linha({ curso: 'Sem avaliação', media: 0 })]);
    expect(m.mediasColunas).toEqual([3.5, null]);
    expect(m.mediaGeral).toBe(3.5);
  });
  it('usa os cursos de coordenadores e o semestre já filtrado, sem inventar eixos', () => {
    const rows = [linha({ nivel: 'Coordenadores', curso: 'Direito', semestre: '2025.2', media: 2 }),
      linha({ nivel: 'Coordenadores', curso: 'Direito', semestre: '2026.2', area: 'Atendimento', media: 4.5 })];
    const m = matrizResultados(rows.filter(r => r.semestre === '2026.2'));
    expect(m.colunas).toEqual(['Direito']);
    expect(m.dimensoes[0].areas[0].area).toBe('Atendimento');
    expect(m.mediaGeral).toBe(4.5);
  });
  it('não trata a seção de quem respondeu como área avaliada: uma linha por dimensão com todas as seções', () => {
    const rows = [linha({ curso: 'GAC', area: 'GAC', media: 4 }), linha({ curso: 'GAF', area: ' gaf ', media: 5 })];
    const m = matrizResultados(rows, areaAvaliada);
    expect(m.dimensoes).toHaveLength(1);
    expect(m.dimensoes[0].areas).toEqual([{ area: '', media: 4.5, porColuna: [4, 5] }]);
    expect(areaAvaliada(linha({ area: 'Eixo - Políticas de Gestão' }))).toBe('Eixo - Políticas de Gestão');
  });
  it('colaboradores: junta a seção com e sem sigla e usa a única área informada da dimensão', () => {
    const rows = [linha({ curso: 'GERÊNCIA ACADÊMICA', area: 'Eixo - Gestão', semestre: '2024.2', media: 4 }),
      linha({ curso: 'GERÊNCIA ACADÊMICA - GAC', area: 'GERÊNCIA ACADÊMICA - GAC', media: 5 })];
    const { linha: l, coluna } = chavesColaborador(rows);
    const m = matrizResultados(rows, l, coluna);
    expect(m.colunas).toEqual(['GERÊNCIA ACADÊMICA - GAC']);
    expect(m.dimensoes[0].areas).toEqual([{ area: 'Eixo - Gestão', media: 4.5, porColuna: [4.5] }]);
  });
});
