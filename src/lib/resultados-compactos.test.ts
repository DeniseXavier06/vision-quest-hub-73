import { describe, expect, it } from 'vitest';
import { expandirResultados } from './resultados-compactos';

describe('expandirResultados', () => {
  it('reconstrói textos pelo dicionário e a média pelas somas', () => {
    const [linha] = expandirResultados({
      d: ['', '2026.2', 'Alunos', 'Direito', 'Avaliando o Professor', 'Estratégias de Ensino', 'Questão 1', 'Ana'],
      r: [[1, 2, 3, 4, 5, 6, 7, 0, 10, 5, 3, 1, 1, 0, 20, 12.6, 3]],
    });
    expect(linha).toMatchObject({ semestre: '2026.2', nivel: 'Alunos', curso: 'Direito', dimensao: 'Avaliando o Professor',
      area: 'Estratégias de Ensino', textoQuestao: 'Questão 1', professor: 'Ana', disciplina: '', excelente: 10, total: 20, peso: 3 });
    expect(linha.media).toBeCloseTo(4.2);
  });

  it('devolve lista vazia sem dados', () => {
    expect(expandirResultados(null)).toEqual([]);
    expect(expandirResultados({ d: [], r: [] })).toEqual([]);
  });
});
