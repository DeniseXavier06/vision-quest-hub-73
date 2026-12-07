export interface ProfessorCadastro { id: string; nome: string; email: string | null }
export type LinhaPlanilha = Record<string, unknown>;

export interface ConferenciaEmails {
  /** Professores encontrados cujo e-mail será gravado. */
  atualizar: { id: string; nome: string; email: string; emailAtual: string | null }[];
  /** Encontrados que já têm exatamente esse e-mail. */
  iguais: number;
  /** Nomes da lista que não existem no cadastro. */
  naoEncontrados: string[];
  /** Linhas com e-mail vazio ou inválido. */
  invalidos: { nome: string; email: string }[];
  /** Nomes que aparecem na lista com e-mails diferentes. */
  conflitos: string[];
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normalizarNome = (valor: unknown): string =>
  String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

const texto = (v: unknown) => String(v ?? '').trim();

/** Descobre as colunas de nome e e-mail pelo título e, na falta dele, pelo conteúdo. */
export const detectarColunas = (linhas: LinhaPlanilha[]): { nome: string; email: string } | null => {
  const colunas = [...new Set(linhas.flatMap((l) => Object.keys(l)))];
  const titulo = (c: string) => normalizarNome(c);
  const comArroba = (c: string) => linhas.filter((l) => texto(l[c]).includes('@')).length;
  const email = colunas.find((c) => /\be ?mail\b/.test(titulo(c)))
    ?? colunas.filter((c) => comArroba(c) > 0).sort((a, b) => comArroba(b) - comArroba(a))[0];
  if (!email) return null;
  const resto = colunas.filter((c) => c !== email);
  const nome = resto.find((c) => /\b(nome|professor|docente)\b/.test(titulo(c)))
    ?? resto.find((c) => linhas.some((l) => /[a-zA-ZÀ-ú]{2,}\s+[a-zA-ZÀ-ú]{2,}/.test(texto(l[c]))));
  return nome ? { nome, email } : null;
};

/** Confere a lista importada com o cadastro, pelo nome do professor (sem diferenciar acentos, maiúsculas ou espaços). */
export const conferirEmails = (cadastro: ProfessorCadastro[], linhas: LinhaPlanilha[]): ConferenciaEmails | null => {
  const colunas = detectarColunas(linhas);
  if (!colunas) return null;
  const porNome = new Map(cadastro.map((p) => [normalizarNome(p.nome), p]));
  const saida: ConferenciaEmails = { atualizar: [], iguais: 0, naoEncontrados: [], invalidos: [], conflitos: [] };
  const vistos = new Map<string, string>();
  const conflitos = new Set<string>();

  for (const linha of linhas) {
    const nome = texto(linha[colunas.nome]).replace(/\s+/g, ' ');
    const email = texto(linha[colunas.email]).toLowerCase();
    const chave = normalizarNome(nome);
    if (!chave) continue;
    if (!EMAIL.test(email)) { saida.invalidos.push({ nome, email }); continue; }
    const anterior = vistos.get(chave);
    if (anterior !== undefined) { if (anterior !== email) conflitos.add(chave); continue; }
    vistos.set(chave, email);
    const professor = porNome.get(chave);
    if (!professor) { saida.naoEncontrados.push(nome); continue; }
    if ((professor.email ?? '').trim().toLowerCase() === email) saida.iguais += 1;
    else saida.atualizar.push({ id: professor.id, nome: professor.nome, email, emailAtual: professor.email });
  }

  // Nome com dois e-mails diferentes não é gravado: a lista precisa ser corrigida.
  saida.atualizar = saida.atualizar.filter((a) => !conflitos.has(normalizarNome(a.nome)));
  saida.conflitos = cadastro.filter((p) => conflitos.has(normalizarNome(p.nome))).map((p) => p.nome);
  return saida;
};
