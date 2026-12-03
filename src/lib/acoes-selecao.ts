/**
 * Regras de seleção da lista de ações: marcar/desmarcar tudo que está visível
 * e dividir a exclusão em lotes.
 */

/** Marca ou desmarca todas as ações visíveis, preservando as selecionadas fora da tela. */
export function alternarTodos(
  visiveis: string[],
  selecionados: Iterable<string>,
  marcar: boolean,
): Set<string> {
  const next = new Set(selecionados);
  for (const id of visiveis) {
    if (marcar) next.add(id);
    else next.delete(id);
  }
  return next;
}

/** Verdadeiro quando existe ao menos uma ação visível e todas elas estão selecionadas. */
export function todosSelecionados(visiveis: string[], selecionados: Iterable<string>): boolean {
  const set = new Set(selecionados);
  return visiveis.length > 0 && visiveis.every((id) => set.has(id));
}

/** Divide os ids em lotes para excluir sem estourar o limite de uma requisição. */
export function dividir(ids: string[], tamanho = 500): string[][] {
  if (tamanho <= 0) throw new Error('tamanho do lote deve ser maior que zero');
  const lotes: string[][] = [];
  for (let i = 0; i < ids.length; i += tamanho) lotes.push(ids.slice(i, i + tamanho));
  return lotes;
}
