import { describe, expect, it } from 'vitest';
import { COLUNAS_SUGESTOES, converterSugestoes, ehPlanilhaSugestoes, sugestoesUnicas } from './importar-sugestoes';

describe('Importação de sugestões', () => {
  it('preserva as 13 colunas, inclusive os códigos e textos de avaliação', () => {
    const row = Object.fromEntries(COLUNAS_SUGESTOES.map(c => [c, c === 'CODIGO_TURMA' ? 'ADM2N262' : c === 'SUGESTAO' ? 'Mais livros, por favor; obrigada.' : c]));
    const [result] = converterSugestoes([row], {});
    expect(Object.keys(result)).toHaveLength(13);
    expect(result.codigo_turma).toBe('ADM2N262');
    expect(result.sugestao).toBe('Mais livros, por favor; obrigada.');
    expect(result.coordenador_avaliado).toBe('COORDENADOR_AVALIADO');
  });
  it('permite campos vazios sem importar sugestões em branco', () => {
    const result = converterSugestoes([{ SUGESTAO: 'Biblioteca aberta por mais tempo' }, { SUGESTAO: ' ' }], {});
    expect(result).toHaveLength(1);
    expect(result[0].professor_avaliado).toBe('');
    expect(result[0].nome_curso).toBe('');
  });
  it('usa o mapeamento selecionado sem misturar colunas', () => {
    expect(converterSugestoes([{ Comentario: 'Melhorar o laboratório', Curso: 'Farmácia' }], { SUGESTAO: 'Comentario', NOME_CURSO: 'Curso' })[0]).toMatchObject({ nome_curso: 'Farmácia', sugestao: 'Melhorar o laboratório' });
  });
  it('identifica arquivo de sugestões pelo nome, mesmo com acento', () => {
    expect(ehPlanilhaSugestoes('SUGESTÕES PROFESSORES 2026.2.xlsx', [])).toBe(true);
  });
  it('identifica arquivo de sugestões pela coluna e não bloqueia avaliações', () => {
    expect(ehPlanilhaSugestoes('dados.xlsx', ['TEXTO_QUESTAO', 'SUGESTAO'])).toBe(true);
    expect(ehPlanilhaSugestoes('RESULTADO FINAL.xlsx', ['TEXTO_QUESTAO', 'MEDIA'])).toBe(false);
  });
  it('identifica a planilha dos docentes de 2025.2 como sugestões', () => {
    expect(ehPlanilhaSugestoes('SUGESTÕES PROFESSORES 2025.xlsx', [])).toBe(true);
  });
  it('não repete a mesma sugestão e contexto ao importar', () => {
    const row = { SUGESTAO: 'Mais livros', AREA: 'Biblioteca' };
    expect(converterSugestoes([row, { ...row, SUGESTAO: ' Mais livros ' }], {})).toHaveLength(1);
  });
  it('não repete sugestões com diferenças apenas de espaços nos campos', () => {
    expect(sugestoesUnicas([{ semestre: '2025.2', area: 'Biblioteca', sugestao: 'Mais livros' }, { semestre: '2025.2', area: ' Biblioteca ', sugestao: ' Mais livros ' }])).toHaveLength(1);
  });
  it('preserva o mesmo texto em semestres diferentes', () => {
    expect(sugestoesUnicas([{ semestre: '2025.2', sugestao: 'Mais livros' }, { semestre: '2026.2', sugestao: 'Mais livros' }])).toHaveLength(2);
  });
  it('preserva o mesmo texto em questões diferentes', () => {
    expect(sugestoesUnicas([{ texto_questao: 'Acervo', sugestao: 'Mais livros' }, { texto_questao: 'Horário', sugestao: 'Mais livros' }])).toHaveLength(2);
  });
  it('preserva avaliações de professores diferentes', () => {
    expect(sugestoesUnicas([{ professor_avaliado: 'Ana', sugestao: 'Excelente' }, { professor_avaliado: 'José', sugestao: 'Excelente' }])).toHaveLength(2);
  });
});