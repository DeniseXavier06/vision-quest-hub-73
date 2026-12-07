import { describe, expect, it } from 'vitest';
import { opcoesComExistentes, valorDaOpcao } from './acoes-opcoes';

describe('opções de eixo e área em Ações', () => {
  const fixas = ['Políticas Acadêmicas', 'Infraestrutura', 'Ambiente Virtual de Aprendizagem', 'Sala de Aula'];

  it('todo valor gravado tem opção idêntica, sem repetir a opção fixa equivalente', () => {
    const o = opcoesComExistentes(['Eixo 2 - Políticas Acadêmicas', 'Ambiente Virtual Aprendizagem', 'Sala de aula'], fixas).map(x => x.value);
    expect(o).toEqual(['Eixo 2 - Políticas Acadêmicas', 'Ambiente Virtual Aprendizagem', 'Sala de aula', 'Infraestrutura']);
  });

  it('preenche o campo com a opção equivalente ao valor gravado', () => {
    const o = opcoesComExistentes([], fixas);
    expect(valorDaOpcao('sala de aula ', o)).toBe('Sala de Aula');
    expect(valorDaOpcao('Eixo 2 - Políticas Acadêmicas', o)).toBe('Políticas Acadêmicas');
    expect(valorDaOpcao('Outro eixo', o)).toBe('Outro eixo');
  });
});
