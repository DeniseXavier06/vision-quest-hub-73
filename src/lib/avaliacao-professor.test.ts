import { describe, expect, it } from 'vitest';
import { selecionarAvaliacoesProfessor } from './avaliacao-professor';
import { conceito, mediaHierarquica, percFavoravel, totalRespostas, type LinhaResultado } from './medidas';

const linha = (patch: Partial<LinhaResultado> = {}): LinhaResultado => ({
  semestre: '2026.2', nivel: 'Alunos', curso: 'Direito', dimensao: 'Avaliando o Professor',
  area: 'Estratégias de Ensino', textoQuestao: 'Ensino do professor', media: 4.2,
  excelente: 1, bom: 3, atendeParcialmente: 1, regular: 0, muitoRuim: 0,
  naoSeAplica: 0, total: 5, ...patch,
});

describe('recorte Discentes / Docentes', () => {
  it('inclui alunos presenciais e EAD, mas não a autoavaliação docente', () => {
    const rows = selecionarAvaliacoesProfessor([linha(), linha({ nivel: 'Alunos EAD' }),
      linha({ nivel: 'Professores', dimensao: 'Autoavaliação' }), linha({ nivel: 'Professores EAD' })]);
    expect(rows.map(r => r.nivel)).toEqual(['Alunos', 'Alunos EAD']);
  });
  it('inclui somente a dimensão avaliando o professor, sem professor auxiliar ou instituição', () => {
    expect(selecionarAvaliacoesProfessor([linha(), linha({ dimensao: 'Avaliando o Professor Auxiliar' }),
      linha({ dimensao: 'Avaliando a Instituição' })]).map(r => r.dimensao)).toEqual(['Avaliando o Professor']);
  });
  it('inclui somente estratégia de ensino, tolerando acentos, plural e espaços', () => {
    expect(selecionarAvaliacoesProfessor([linha(), linha({ area: ' estrategia de ensino ' }),
      linha({ area: 'Biblioteca' })]).map(r => r.area)).toEqual(['Estratégias de Ensino', ' estrategia de ensino ']);
  });
  it('preserva os semestres para comparação no recorte', () => {
    expect(selecionarAvaliacoesProfessor(['2024.2', '2025.2', '2026.2'].map(semestre => linha({ semestre })))
      .map(r => r.semestre)).toEqual(['2024.2', '2025.2', '2026.2']);
  });
  it('calcula médias, conceito, percentual e respostas sem dados de outros eixos', () => {
    const rows = selecionarAvaliacoesProfessor([linha(), linha({ dimensao: 'Avaliando o Curso', media: 1, total: 100 })]);
    expect(mediaHierarquica(rows)).toBe(4.2);
    expect(conceito(mediaHierarquica(rows))).toBe('Bom');
    expect(percFavoravel(rows)).toBe(80);
    expect(totalRespostas(rows)).toBe(5);
  });
});