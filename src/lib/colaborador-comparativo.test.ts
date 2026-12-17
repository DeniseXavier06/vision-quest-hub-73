import { describe, expect, it } from 'vitest';
import { conceitosPorSemestre, mediasPorSemestre, respostasPorSemestre } from './colaborador-comparativo';
import type { LinhaResultado } from './medidas';

const linha = (patch: Partial<LinhaResultado> & { conceito?: string }): LinhaResultado & { conceito?: string } => ({
  semestre: '2024.2', nivel: 'Colaboradores', curso: 'REITORIA', dimensao: 'Gestão', area: 'Gestão',
  textoQuestao: 'Questão', excelente: 0, bom: 0, atendeParcialmente: 0, regular: 0, muitoRuim: 0,
  naoSeAplica: 0, total: 1, media: 4, ...patch,
});

describe('comparativo de colaboradores por semestre', () => {
  it('calcula uma média independente por semestre e deixa vazio quem não participou', () => {
    const dados = mediasPorSemestre([
      linha({ semestre: '2024.2', media: 4 }),
      linha({ semestre: '2025.2', media: 2 }),
      linha({ semestre: '2025.2', media: 4, peso: 3 }),
      linha({ semestre: '2026.2', dimensao: 'Infraestrutura', media: 5 }),
    ], ['2024.2', '2025.2', '2026.2'], (row) => row.dimensao);

    expect(dados.find((item) => item.fullName === 'Gestão')).toMatchObject({
      media: 3.6, '2024.2': 4, '2025.2': 3.5, '2026.2': null,
    });
  });

  it('separa respostas e conceitos por semestre', () => {
    const rows = [
      linha({ semestre: '2024.2', bom: 7, conceito: 'B' }),
      linha({ semestre: '2025.2', bom: 3, excelente: 2, conceito: 'E' }),
    ];
    expect(respostasPorSemestre(rows, ['2024.2', '2025.2'])[0]).toEqual({ name: 'Excelente', '2024.2': 0, '2025.2': 2 });
    expect(respostasPorSemestre(rows, ['2024.2', '2025.2'])[1]).toEqual({ name: 'Bom', '2024.2': 7, '2025.2': 3 });
    expect(conceitosPorSemestre(rows, ['2024.2', '2025.2'])).toEqual([
      { name: 'E', '2024.2': 0, '2025.2': 1 },
      { name: 'B', '2024.2': 1, '2025.2': 0 },
    ]);
  });
});
