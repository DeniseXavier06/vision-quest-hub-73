import { describe, expect, it } from 'vitest';
import { alternarTodos, dividir, todosSelecionados } from './acoes-selecao';

describe('seleção de ações', () => {
  it('marca todas as visíveis sem perder quem estava fora da tela', () => {
    const marcado = alternarTodos(['a', 'b'], ['z'], true);
    expect([...marcado].sort()).toEqual(['a', 'b', 'z']);
  });

  it('desmarca só as visíveis', () => {
    const desmarcado = alternarTodos(['a', 'b'], ['a', 'b', 'z'], false);
    expect([...desmarcado]).toEqual(['z']);
  });

  it('só considera "todas selecionadas" quando há visíveis e todas o estão', () => {
    expect(todosSelecionados([], [])).toBe(false);
    expect(todosSelecionados(['a', 'b'], ['a'])).toBe(false);
    expect(todosSelecionados(['a', 'b'], ['a', 'b', 'z'])).toBe(true);
  });

  it('divide a exclusão em lotes de 500 sem perder nem repetir id', () => {
    const ids = Array.from({ length: 1201 }, (_, i) => `id-${i}`);
    const lotes = dividir(ids);
    expect(lotes.map((l) => l.length)).toEqual([500, 500, 201]);
    expect(lotes.flat()).toEqual(ids);
  });
});
