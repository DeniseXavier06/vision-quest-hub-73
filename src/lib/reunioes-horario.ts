/** datetime-local expects wall-clock values, never UTC values from toISOString(). */
export function horarioParaFormulario(dataHora: string): string {
  if (!dataHora) return '';
  const data = new Date(dataHora);
  if (Number.isNaN(data.getTime())) return '';
  const pad = (valor: number) => String(valor).padStart(2, '0');
  return `${data.getFullYear()}-${pad(data.getMonth() + 1)}-${pad(data.getDate())}T${pad(data.getHours())}:${pad(data.getMinutes())}`;
}

export function horarioParaSalvar(horarioLocal: string): string {
  return new Date(horarioLocal).toISOString();
}
/** Inclusive local-date range filter; empty bounds are open. */
export function dentroDoPeriodo(dataHora: string, inicio: string, fim: string): boolean {
  const dia = horarioParaFormulario(dataHora).slice(0, 10);
  if (!dia) return false;
  return (!inicio || dia >= inicio) && (!fim || dia <= fim);
}
