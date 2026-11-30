/** Preserve the evaluated people and subjects, not the respondent profile. */
export function camposAvaliados(row: Record<string, unknown>) {
  const columns = Object.fromEntries(Object.entries(row).map(([key, value]) => [
    key.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase(), value,
  ]));
  const text = (key: string) => String(columns[key] ?? '').trim() || null;
  return { professor: text('PROFESSOR_AVALIADO'), disciplina: text('DISCIPLINA_AVALIADA') };
}