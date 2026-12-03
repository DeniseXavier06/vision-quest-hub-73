import { describe, expect, it } from 'vitest';
import { horarioParaFormulario, horarioParaSalvar } from './reunioes-horario';

describe('horários das reuniões', () => {
  it('abre o formulário com o mesmo horário local exibido na reunião', () => {
    const data = new Date(2026, 11, 2, 14, 50);
    expect(horarioParaFormulario(data.toISOString())).toBe('2026-12-02T14:50');
  });

  it('preserva o instante e o horário ao editar e salvar repetidamente', () => {
    const original = new Date(2026, 11, 2, 14, 50).toISOString();
    let salvo = original;
    for (let i = 0; i < 5; i++) {
      salvo = horarioParaSalvar(horarioParaFormulario(salvo));
    }
    expect(salvo).toBe(original);
    expect(horarioParaFormulario(salvo)).toBe('2026-12-02T14:50');
  });

  it('preserva a data local em horários próximos à meia-noite', () => {
    const original = new Date(2026, 11, 2, 23, 45).toISOString();
    expect(horarioParaFormulario(original)).toBe('2026-12-02T23:45');
    expect(horarioParaSalvar(horarioParaFormulario(original))).toBe(original);
  });
});
import { dentroDoPeriodo } from './reunioes-horario';
describe('filtro por período', () => {
  const r = new Date(2026, 11, 2, 23, 45).toISOString();
  it('inclui as datas inicial e final', () => {
    expect(dentroDoPeriodo(r, '2026-12-02', '2026-12-02')).toBe(true);
  });
  it('exclui fora do período', () => {
    expect(dentroDoPeriodo(r, '2026-12-03', '')).toBe(false);
    expect(dentroDoPeriodo(r, '', '2026-12-01')).toBe(false);
  });
});
