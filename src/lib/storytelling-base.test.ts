import { describe, expect, it } from 'vitest';
import { recorteStorytelling, resumoSemestresStorytelling, NIVEIS_PERSONAS } from './storytelling-base';
import type { LinhaResultado } from './medidas';
const linha = (semestre: string, total: number, nivel='Colaboradores', media=4): LinhaResultado => ({ semestre,nivel,curso:'Departamento',dimensao:'Dimensão',area:'Área',textoQuestao:'Questão',excelente:total,bom:0,atendeParcialmente:0,regular:0,muitoRuim:0,naoSeAplica:0,total,media });
describe('base dos menus de Storytelling', () => {
  it('usa somente 2024, 2025 e 2026 e respeita o público e semestre', () => {
    const rows=[linha('2023.2',1),linha('2024.2',4022),linha('2025.2',5270),linha('2026.2',4998),linha('2026.2',12,'Alunos')];
    expect(recorteStorytelling(rows,'Colaboradores').map(r=>r.total)).toEqual([4022,5270,4998]);
    expect(recorteStorytelling(rows,'Alunos','2026.2').map(r=>r.total)).toEqual([12]);
  });
  it('separa os semestres e soma respostas, sem contá-las como pessoas', () => {
    expect(resumoSemestresStorytelling([linha('2024.2',4022),linha('2025.2',5270),linha('2026.2',4998)]).map(r=>r.respostas)).toEqual([4022,5270,4998]);
  });
  it('preserva o peso das linhas agregadas e usa o denominador favorável sem N/A', () => {
    const a={...linha('2026.2',10,'Colaboradores',3),excelente:4,naoSeAplica:6,peso:3};
    const b={...linha('2026.2',2,'Colaboradores',5),peso:1};
    const [resumo]=resumoSemestresStorytelling([a,b]);
    expect(resumo.media).toBe(3.5);expect(resumo.respostas).toBe(12);expect(resumo.favoravel).toBe(100);
    expect(resumo).not.toHaveProperty('participantes');
  });
  it('mapeia todas as sete personas e distingue EAD de presencial', () => {
    expect(Object.keys(NIVEIS_PERSONAS)).toHaveLength(7);
    expect(NIVEIS_PERSONAS['discente-ead']).toBe('Alunos EAD');
    expect(NIVEIS_PERSONAS['docente-presencial']).toBe('Professores');
  });
});
