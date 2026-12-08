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
      ['REITORIA', 4.5], ['GERÊNCIA ACADÊMICA - GAC', 3.5],
    ]);
  });
  it('respeita o recorte recebido e não inclui departamentos sem avaliação', () => {
    const rows = [linha({ semestre: '2024.2', media: 1 }), linha({ media: 4 }), linha({ curso: 'Sem avaliação', media: 0 })];
    expect(mediasDepartamentos(rows.filter(r => r.semestre === '2026.2'))).toEqual([
      { fullName: 'REITORIA', name: 'REITORIA', media: 4 },
    ]);
  });
});