/** Compara nomes sem diferenciar acentos, maiúsculas, espaços, preposições nem o prefixo "Eixo N -". */
export const chaveOpcao = (s: string) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/^\s*eixo\s*\d+\s*[-–:]\s*/, '').replace(/\b(de|da|do|das|dos)\b/g, '').replace(/\s+/g, ' ').trim();

/**
 * Opções de uma lista de escolha: os valores já gravados vêm primeiro e as opções fixas só entram
 * quando não equivalem a um valor gravado, para que todo valor da lista apareça preenchido ao editar.
 */
export function opcoesComExistentes(existentes: string[], fixas: string[]) {
  const vistos = new Set<string>();
  return [...existentes, ...fixas].map(v => (v || '').trim()).filter(v => {
    const k = chaveOpcao(v);
    if (!k || vistos.has(k)) return false;
    vistos.add(k);
    return true;
  }).map(v => ({ value: v, label: v }));
}

/** Valor da opção equivalente ao gravado; sem equivalente, mantém o gravado. */
export const valorDaOpcao = (valor: string, opcoes: { value: string }[]) =>
  opcoes.find(o => o.value === valor)?.value ?? opcoes.find(o => chaveOpcao(o.value) === chaveOpcao(valor))?.value ?? valor;
