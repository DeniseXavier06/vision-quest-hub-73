import { describe, expect, it } from 'vitest';
import { acoesDaPlanilha, chaveAcao, ehPlanilhaQuestoes, questoesParaAcoes } from './questoes-acoes';
import type { LinhaResultado } from './medidas';

const linha = (p: Partial<LinhaResultado>): LinhaResultado => ({
  semestre: '2026.2', nivel: 'Alunos', curso: 'Direito', dimensao: 'Avaliando a Infraestrutura', area: 'Biblioteca', textoQuestao: 'Q1',
  excelente: 0, bom: 0, atendeParcialmente: 0, regular: 0, muitoRuim: 0, naoSeAplica: 0, total: 10, media: 4, ...p } as LinhaResultado);

describe('questoesParaAcoes', () => {
  const hoje = new Date(2026, 11, 7);
  it('exporta só Atende Parcialmente, Regular e Muito Ruim', () => {
    const r = questoesParaAcoes([
      linha({ textoQuestao: 'Excelente', media: 4.8 }), linha({ textoQuestao: 'Bom', media: 4.1 }),
      linha({ textoQuestao: 'Parcial', media: 4.09 }), linha({ textoQuestao: 'Regular', media: 2.5 }),
      linha({ textoQuestao: 'Ruim', media: 1.5 }), linha({ textoQuestao: 'Sem avaliação', media: 0 }),
    ], 'Discentes', hoje);
    expect(r.map(x => x['Questão'])).toEqual(['Ruim', 'Regular', 'Parcial']);
    expect(r.map(x => x['Conceito'])).toEqual(['Muito Ruim', 'Regular', 'Atende Parcialmente']);
  });

  it('usa o semestre mais recente e separa por curso', () => {
    const r = questoesParaAcoes([
      linha({ semestre: '2025.2', media: 2 }), linha({ media: 3.5 }), linha({ curso: 'Farmácia', media: 4.5 }),
    ], 'Discentes', hoje);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ 'Setores': 'Direito', 'Média': 3.5, 'Semestre': '2026.2' });
  });

  it('preenche os campos obrigatórios de uma ação', () => {
    const [a] = questoesParaAcoes([linha({ media: 3 })], 'Colaborador', hoje);
    expect(a['Ação']).toBe('Melhorar: Q1');
    expect(a['Eixo']).toBeTruthy();
    expect(a['Responsável']).toBe('A definir');
    expect(a['Prazo']).toBe('07/03/2027');
    expect(a['Status']).toBe('Não iniciada');
  });
});

describe('acoesDaPlanilha', () => {
  const hoje = new Date(2026, 11, 7);
  const planilha = questoesParaAcoes([linha({ media: 3 }), linha({ curso: 'Farmácia', media: 2 })], 'Discentes', hoje);

  it('reconhece e converte a planilha exportada', () => {
    expect(ehPlanilhaQuestoes(planilha)).toBe(true);
    expect(ehPlanilhaQuestoes([{ 'Ação': 'x', 'Prazo': '' }])).toBe(false);
    const { novas, repetidas } = acoesDaPlanilha(planilha, [], hoje);
    expect(repetidas).toBe(0);
    expect(novas).toHaveLength(2);
    expect(novas[0]).toMatchObject({ nome: 'Melhorar: Q1', setores: 'Farmácia', dimensao: 'Avaliando a Infraestrutura', area: 'Biblioteca',
      responsavel: 'A definir', status: 'nao_iniciada', percentual_progresso: 0, prazo: '2027-03-07' });
  });

  it('não repete ações já existentes nem linhas duplicadas', () => {
    const existente = chaveAcao({ nome: 'Melhorar: Q1', setores: 'Direito', dimensao: 'Avaliando a Infraestrutura', area: 'Biblioteca' });
    const { novas, repetidas } = acoesDaPlanilha([...planilha, ...planilha], [existente], hoje);
    expect(novas.map(a => a.setores)).toEqual(['Farmácia']);
    expect(repetidas).toBe(3);
  });
});
