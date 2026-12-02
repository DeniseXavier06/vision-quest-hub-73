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