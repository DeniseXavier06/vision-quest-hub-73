import { describe, expect, it } from 'vitest';
import { CURSO_NAO_INFORMADO, filtrarSugestoes, filtrosSugestoesDescritos, type SugestaoExportavel } from './sugestoes-exportacao';

const sugestao = (id: string, texto: string, semestre = '2026.2'): SugestaoExportavel => ({
  id, semestre, sugestao: texto, nome_curso: id === '1' ? 'Direito' : 'Enfermagem',
  dimensao: 'Avaliando a Instituição', area: id === '1' ? 'Biblioteca' : 'Infraestrutura',
  nivel: 'Discentes', texto_questao: 'Deixe sua sugestão', codigo_turma: '', codigo_prova: '',
  nome_prova: '', codigo_questao: '', disciplina_avaliada: id === '1' ? 'Metodologia' : 'Anatomia',
  professor_avaliado: id === '1' ? 'Maria' : 'João', coordenador_avaliado: '',
});

describe('filtros das sugestões exportadas', () => {
  it('aplica curso, dimensão, área, semestre e sentimento sem limitar a quantidade', () => {
    const rows = [
      sugestao('1', 'Excelente atendimento'),
      sugestao('2', 'Falta ventilação'),
      sugestao('1', 'Biblioteca muito boa', '2025.2'),
    ];
    expect(filtrarSugestoes(rows, { semestre: '2026.2', curso: 'Direito', dimensao: 'Avaliando a Instituição', area: 'Biblioteca', sentimento: 'positivo' })).toEqual([rows[0]]);
  });

  it('seleciona sugestões sem curso sem inventar uma associação', () => {
    const semCurso = { ...sugestao('1', 'Bom atendimento'), nome_curso: '' };
    expect(filtrarSugestoes([semCurso], { curso: CURSO_NAO_INFORMADO })).toEqual([semCurso]);
    expect(filtrarSugestoes([semCurso], { curso: 'Direito' })).toEqual([]);
    expect(filtrarSugestoes([semCurso], { curso: 'Direito', cursoCompartilhado: true })).toEqual([semCurso]);
  });

  it('filtra as sugestões docentes por nível, professor e disciplina', () => {
    const rows = [sugestao('1', 'Bom planejamento'), sugestao('2', 'Falta material')];
    expect(filtrarSugestoes(rows, { nivel: 'Discentes', professor: 'Maria', disciplina: 'Metodologia' })).toEqual([rows[0]]);
    expect(filtrarSugestoes(rows, { professor: 'Maria', disciplina: 'Anatomia' })).toEqual([]);
  });

  it('descreve o recorte e o sentimento escolhidos', () => {
    expect(filtrosSugestoesDescritos({ semestre: '2026.2', curso: 'Direito', sentimento: 'positivo' })).toEqual([
      'Semestre: 2026.2', 'Nível: Todos', 'Curso: Direito', 'Dimensão: Todas', 'Área: Todas',
      'Professor: Todos', 'Disciplina: Todas', 'Sentimento: positivo',
    ]);
  });
});
