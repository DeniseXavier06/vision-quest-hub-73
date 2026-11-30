import { describe, expect, it } from 'vitest';
import { camposAvaliados } from './campos-avaliados';

describe('campos avaliados nas planilhas de alunos', () => {
  it('preserva professor avaliado mesmo quando o público é Alunos', () => {
    expect(camposAvaliados({ NIVEL: 'Alunos', PROFESSOR_AVALIADO: ' Maria Silva ' }).professor).toBe('Maria Silva');
  });
  it('preserva a disciplina avaliada', () => {
    expect(camposAvaliados({ DISCIPLINA_AVALIADA: ' Estratégias de Ensino ' }).disciplina).toBe('Estratégias de Ensino');
  });
  it('não inventa nomes ausentes', () => {
    expect(camposAvaliados({ NIVEL: 'Professores' })).toEqual({ professor: null, disciplina: null });
  });
  it('aceita cabeçalhos com espaços e acentos', () => {
    expect(camposAvaliados({ ' PROFESSÓR_AVALIADO ': 'Ana' }).professor).toBe('Ana');
  });
});