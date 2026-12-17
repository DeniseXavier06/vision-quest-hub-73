import { describe, expect, it } from 'vitest';
import { mediasDepartamentos } from './medias-departamentos';
import type { LinhaResultado } from './medidas';

const linha = (patch: Partial<LinhaResultado>): LinhaResultado => ({
  semestre: '2026.2', nivel: 'Colaboradores', curso: 'REITORIA', dimensao: 'Instituição',
  area: 'Eixo - Gestão', textoQuestao: 'Questão', excelente: 0, bom: 1,
  atendeParcialmente: 0, regular: 0, muitoRuim: 0, naoSeAplica: 0, total: 1, media: 4, ...patch,
});

describe('médias por departamentos', () => {
  it('mostra apenas departamentos e reúne nomes com e sem sigla, sem misturar eixos', () => {
    const dados = mediasDepartamentos([
      linha({ curso: 'GERÊNCIA ACADÊMICA', area: 'Eixo - Gestão', media: 3, peso: 3 }),
      linha({ curso: 'GERÊNCIA ACADÊMICA - GAC', area: 'GERÊNCIA ACADÊMICA - GAC', media: 5 }),
      linha({ media: 4.5 }),
    ]);
    expect(dados.map(r => [r.fullName, r.media])).toEqual([
      ['REITORIA', 4.5], ['GERÊNCIA ACADÊMICA', 3.5],
    ]);
  });
  it('respeita o recorte recebido e não inclui departamentos sem avaliação', () => {
    const rows = [linha({ semestre: '2024.2', media: 1 }), linha({ media: 4 }), linha({ curso: 'Sem avaliação', media: 0 })];
    expect(mediasDepartamentos(rows.filter(r => r.semestre === '2026.2'))).toEqual([
      { fullName: 'REITORIA', name: 'REITORIA', media: 4 },
    ]);
  });
  it('mantém os departamentos unificados e separa as médias dos semestres', () => {
    const dados = mediasDepartamentos([
      linha({ semestre: '2024.2', curso: 'GERÊNCIA ACADÊMICA - GAC', area: 'Gestão', media: 3 }),
      linha({ semestre: '2025.2', curso: 'GERÊNCIA ACADÊMICA', area: 'Gestão', media: 5 }),
    ], ['2024.2', '2025.2', '2026.2']);
    expect(dados).toEqual([{
      fullName: 'GERÊNCIA ACADÊMICA', name: 'GERÊNCIA ACADÊMICA', media: 4,
      '2024.2': 3, '2025.2': 5, '2026.2': null,
    }]);
  });
});