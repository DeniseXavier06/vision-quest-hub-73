export type NivelAcesso = 'visualizar' | 'alterar';
export type ModulosAcesso = Record<string, NivelAcesso | undefined>;

export interface Acesso {
  admin: boolean;
  /** Usuário limitado aos módulos listados; sem restrição, é equipe da CPA com acesso completo. */
  restrito: boolean;
  modulos: ModulosAcesso;
}

/** Módulos que um usuário restrito pode receber e os níveis possíveis em cada um. */
export const MODULOS_RESTRITOS: { id: string; label: string; niveis: NivelAcesso[] }[] = [
  { id: 'resultados', label: 'Resultados', niveis: ['visualizar'] },
  { id: 'acoes', label: 'Ações', niveis: ['visualizar', 'alterar'] },
];

/** Acesso padrão de coordenadores e gestores: Resultados (visualizar) e Ações (listar, visualizar e alterar). */
export const ACESSO_COORDENADOR: ModulosAcesso = { resultados: 'visualizar', acoes: 'alterar' };

export const ACESSO_COMPLETO: Acesso = { admin: false, restrito: false, modulos: {} };
export const SEM_ACESSO: Acesso = { admin: false, restrito: true, modulos: {} };

const nivelValido = (modulo: string, nivel: unknown): NivelAcesso | undefined =>
  MODULOS_RESTRITOS.find((m) => m.id === modulo)?.niveis.find((n) => n === nivel);

/** Mantém somente módulos e níveis conhecidos, para que um valor inesperado nunca amplie o acesso. */
export const normalizarModulos = (bruto: unknown): ModulosAcesso => {
  const saida: ModulosAcesso = {};
  if (!bruto || typeof bruto !== 'object') return saida;
  for (const [modulo, nivel] of Object.entries(bruto as Record<string, unknown>)) {
    const valido = nivelValido(modulo, nivel);
    if (valido) saida[modulo] = valido;
  }
  return saida;
};

export const podeVer = (a: Acesso, modulo: string): boolean => {
  if (modulo === 'acessos') return a.admin;
  if (a.admin || !a.restrito) return true;
  return !!a.modulos[modulo];
};

/** Alterar registros existentes do módulo. */
export const podeAlterar = (a: Acesso, modulo: string): boolean =>
  a.admin || !a.restrito || a.modulos[modulo] === 'alterar';

/** Criar, excluir e importar: apenas equipe com acesso completo. */
export const podeGerenciar = (a: Acesso): boolean => a.admin || !a.restrito;

export const primeiroModulo = (a: Acesso, ordem: string[]): string | null =>
  ordem.find((m) => podeVer(a, m)) ?? null;
