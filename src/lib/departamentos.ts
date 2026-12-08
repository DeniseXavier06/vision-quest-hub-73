/** Department suffixes are display aliases, not separate departments. */
export const departamentoSemSigla = (nome: string) => nome.trim().replace(/\s+-\s+[A-Z]{2,6}$/, '');