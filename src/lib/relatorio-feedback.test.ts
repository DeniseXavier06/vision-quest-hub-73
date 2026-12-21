import { describe, expect, it } from 'vitest';
import { analiseDimensao, analiseGeral, relatorioFeedback, resultadoSemestral } from './relatorio-feedback';
import type { LinhaResultado } from './medidas';

const linha = (semestre: string, dimensao: string, area: string, curso: string, media: number, textoQuestao = 'Q1'): LinhaResultado => ({
  semestre, nivel: 'Colaboradores', curso, dimensao, area, textoQuestao,
  excelente: 1, bom: 1, atendeParcialmente: 0, regular: 0, muitoRuim: 0, naoSeAplica: 0, total: 2, media,
});
const E1 = 'Eixo - Desenvolvimento Institucional';
const todas = [
  linha('2024.2', 'Avaliando a Instituição', E1, 'REITORIA', 4.9), linha('2024.2', 'Avaliando a Instituição', E1, 'GERÊNCIA DE MARKETING', 4.5),
  linha('2025.2', 'Avaliando a Instituição', E1, 'REITORIA', 4.8), linha('2025.2', 'Avaliando a Instituição', E1, 'GERÊNCIA DE MARKETING', 4.2),
  linha('2025.2', 'Valorização', E1, 'REITORIA', 4.0, 'Sou reconhecido'), linha('2025.2', 'Valorização', E1, 'GERÊNCIA DE MARKETING', 3.0, 'Sou reconhecido'),
  // 2026.2: a planilha repete o departamento no campo área; o eixo vem dos outros semestres.
  linha('2026.2', 'Avaliando a Instituição', 'REITORIA', 'REITORIA', 4.6),
];
const de = (s: string) => todas.filter(r => r.semestre === s);

describe('relatorioFeedback', () => {
  const r = relatorioFeedback(de('2025.2'), todas);
  const inst = r.eixos[0].dimensoes[0], valor = r.eixos[0].dimensoes[1];
  it('usa o semestre do filtro e compara com o semestre anterior', () => {
    expect([r.semestre, r.anterior]).toEqual(['2025.2', '2024.2']);
    expect(inst).toMatchObject({ media: 4.5, conceito: 'Bom', anterior: 4.7, variacao: -0.2 });
    expect(resultadoSemestral(inst.variacao)).toBe('Queda de 0,20');
    expect(valor.variacao).toBeNull();
  });
  it('calcula a média de cada departamento na dimensão', () => {
    expect(inst.departamentos).toEqual([{ nome: 'GERÊNCIA DE MARKETING', media: 4.2, anterior: 4.5 }, { nome: 'REITORIA', media: 4.8, anterior: 4.9 }]);
  });
  it('indica plano de ação para dimensão e departamentos abaixo de 4,10', () => {
    expect(valor.media).toBe(3.5);
    expect(valor.questoes).toEqual([{ questao: 'Sou reconhecido', media: 3.5 }]);
    expect(analiseDimensao(valor, r).planoAcao).toContain('GERÊNCIA DE MARKETING (3,00)');
    expect(analiseDimensao(inst, r).planoAcao).toBeUndefined();
    expect(analiseGeral(r).join(' ')).toContain('a dimensão Valorização (3,50)');
  });
  it('com todos os semestres, relata o mais recente e recupera o eixo', () => {
    const t = relatorioFeedback(todas);
    expect([t.semestre, t.anterior, t.eixos[0].eixo]).toEqual(['2026.2', '2025.2', E1]);
    expect(t.eixos[0].dimensoes[0]).toMatchObject({ media: 4.6, variacao: 0.1 });
  });
});

describe.each(['discentes', 'docentes'] as const)('feedback acadêmico de %s', publico => {
  const base = [
    linha('2024.2', 'Políticas Acadêmicas', 'Atendimento', 'Direito', 4.1, 'Atendimento ao estudante'),
    linha('2025.2', 'Políticas Acadêmicas', 'Atendimento', 'Direito', 3.9, 'Atendimento ao estudante'),
    linha('2025.2', 'Políticas Acadêmicas', 'Atendimento', 'Direito', 4.5, 'Acesso aos serviços'),
    linha('2025.2', 'Políticas Acadêmicas', 'Ensino', 'Direito', 4.6, 'Qualidade do ensino'),
    linha('2025.2', 'Políticas Acadêmicas', 'Atendimento', 'Nutrição', 2.5, 'Atendimento ao estudante'),
  ];
  const filtradas = base.filter(r => r.curso === 'Direito');
  it('mantém curso e semestre do filtro, e agrupa eixo e área sem a regra de departamentos', () => {
    const r = relatorioFeedback(filtradas.filter(r => r.semestre === '2025.2'), filtradas, publico);
    expect(r).toMatchObject({ publico, semestre: '2025.2', anterior: '2024.2', departamentos: ['Direito'], mediaGeral: 4.4 });
    expect(r.eixos.map(e => e.eixo)).toEqual(['Políticas Acadêmicas']);
    expect(r.eixos[0].dimensoes.map(d => d.dimensao)).toEqual(['Atendimento', 'Ensino']);
    expect(r.eixos[0].dimensoes[0]).toMatchObject({ media: 4.2, anterior: 4.1, variacao: 0.1 });
  });
  it('inclui todas as questões com média, mas recomenda prioridade somente abaixo de 4,10', () => {
    const r = relatorioFeedback(filtradas.filter(r => r.semestre === '2025.2'), filtradas, publico);
    const d = r.eixos[0].dimensoes[0];
    expect(d.todasQuestoes).toEqual([{ questao: 'Atendimento ao estudante', media: 3.9 }, { questao: 'Acesso aos serviços', media: 4.5 }]);
    expect(d.questoes).toEqual([{ questao: 'Atendimento ao estudante', media: 3.9 }]);
    expect(analiseDimensao(d, r).paragrafos.join(' ')).toContain(`percepção dos ${publico} na área Atendimento`);
    expect(analiseGeral(r).join(' ')).not.toMatch(/colaborador|departamento/i);
  });
});
