import { describe, expect, it } from 'vitest';
import { conferirEmails, detectarColunas } from './professores-emails';

const cadastro = [
  { id: '1', nome: 'Andre Luiz Alves', email: null },
  { id: '2', nome: 'Ana Lucila dos Santos Costa', email: 'ana@unirios.edu.br' },
  { id: '3', nome: 'Alan Andre de Souza Lopes', email: 'antigo@unirios.edu.br' },
];

describe('importação de e-mails de professores', () => {
  it('casa pelo nome ignorando acentos, maiúsculas e espaços', () => {
    const r = conferirEmails(cadastro, [{ PROFESSOR: '  ANDRÉ  LUIZ ALVES ', 'E-MAIL': 'Andre.Alves@unirios.edu.br' }])!;
    expect(r.atualizar).toEqual([{ id: '1', nome: 'Andre Luiz Alves', email: 'andre.alves@unirios.edu.br', emailAtual: null }]);
  });

  it('separa iguais, substituições, não encontrados e inválidos', () => {
    const r = conferirEmails(cadastro, [
      { Nome: 'Ana Lucila dos Santos Costa', Email: 'ana@unirios.edu.br' },
      { Nome: 'Alan Andre de Souza Lopes', Email: 'novo@unirios.edu.br' },
      { Nome: 'Fulano Inexistente', Email: 'fulano@unirios.edu.br' },
      { Nome: 'Andre Luiz Alves', Email: 'sem-arroba' },
    ])!;
    expect(r.iguais).toBe(1);
    expect(r.atualizar).toEqual([{ id: '3', nome: 'Alan Andre de Souza Lopes', email: 'novo@unirios.edu.br', emailAtual: 'antigo@unirios.edu.br' }]);
    expect(r.naoEncontrados).toEqual(['Fulano Inexistente']);
    expect(r.invalidos).toEqual([{ nome: 'Andre Luiz Alves', email: 'sem-arroba' }]);
  });

  it('não grava nome que aparece com dois e-mails diferentes', () => {
    const r = conferirEmails(cadastro, [
      { Nome: 'Andre Luiz Alves', Email: 'a@unirios.edu.br' },
      { Nome: 'Andre Luiz Alves', Email: 'b@unirios.edu.br' },
    ])!;
    expect(r.atualizar).toEqual([]);
    expect(r.conflitos).toEqual(['Andre Luiz Alves']);
  });

  it('acha as colunas pelo conteúdo quando não há títulos reconhecíveis', () => {
    expect(detectarColunas([{ A: 'Andre Luiz Alves', B: 'andre@unirios.edu.br' }])).toEqual({ nome: 'A', email: 'B' });
    expect(conferirEmails(cadastro, [{ A: 'x', B: 'y' }])).toBeNull();
  });
});
