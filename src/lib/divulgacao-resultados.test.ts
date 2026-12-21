import { describe, expect, it } from 'vitest';
import { modalidadeRelatorio, analiseDivulgacao, dadosDivulgacao } from './divulgacao-resultados';
import type { LinhaResultado } from './medidas';

const linha = (dimensao: string, area: string, curso: string, media: number): LinhaResultado => ({
  semestre: '2025.2', nivel: 'Presencial', curso, dimensao, area, textoQuestao: `Q ${area}`,
  excelente: 1, bom: 1, atendeParcialmente: 0, regular: 0, muitoRuim: 0, naoSeAplica: 0, total: 2, media,
});
const rows = [
  linha('Eixo 1', 'Imagem', 'Direito', 4.8), linha('Eixo 1', 'Imagem', 'Nutrição', 5),
  linha('Eixo 1', 'Curso', 'Direito', 4.7),
  linha('Eixo 2', 'Gestão', 'Direito', 4.5), linha('Eixo 2', 'Ensino', 'Direito', 4.6),
  linha('Eixo 4', 'Biblioteca', 'Direito', 4.3), linha('Eixo 4', 'AVA', 'Direito', 4.0),
  linha('Eixo 4', 'Laboratórios', 'Direito', 3.5), linha('Eixo 4', 'Salas', 'Direito', 4.2),
];

describe('dadosDivulgacao', () => {
  const d = dadosDivulgacao(rows);
  it('pega os três melhores e os três piores resultados', () => {
    expect(d.melhores.map(i => i.nome)).toEqual(['Imagem', 'Curso', 'Ensino']);
    expect(d.piores.map(i => i.nome)).toEqual(['Laboratórios', 'AVA', 'Salas']);
  });
  it('indica para plano de ação só as áreas abaixo de 4,10', () => {
    expect(d.planoAcao.map(i => [i.nome, i.media])).toEqual([['Laboratórios', 3.5], ['AVA', 4]]);
  });
  it('calcula a média do eixo e a geral como média das áreas', () => {
    expect(d.dimensoes[0]).toMatchObject({ dimensao: 'Eixo 1', media: 4.8 });
    expect(d.mediaGeral).toBe(4.34);
    expect(d.colunas).toEqual(['Direito', 'Nutrição']);
    expect(d.mediasColunas[1]).toBe(5);
  });
  it('não repete um item entre melhores e piores quando há poucos', () => {
    const poucos = dadosDivulgacao(rows.slice(0, 5));
    expect(poucos.melhores).toHaveLength(3);
    expect(poucos.piores.map(i => i.nome)).toEqual(['Gestão']);
  });
  it('escreve a análise com melhores, piores e plano de ação', () => {
    const texto = analiseDivulgacao(d, 'docentes').join('\n');
    expect(texto).toContain('Melhores resultados: Imagem (4,90), Curso (4,70), Ensino (4,60).');
    expect(texto).toContain('Menores resultados: Laboratórios (3,50), AVA (4,00), Salas (4,20).');
    expect(texto).toContain('precisam de plano de ação: Laboratórios (3,50), AVA (4,00).');
    expect(texto).toContain("conceito 'BOM'");
  });
  it('identifica pela dimensão a área repetida em várias dimensões', () => {
    const repetida = dadosDivulgacao([linha('Gestão', 'Eixo A', 'RH', 4.5), linha('Serviços', 'Eixo A', 'RH', 3.9)]);
    expect(repetida.planoAcao.map(i => i.rotulo)).toEqual(['Serviços']);
  });
  it('usa a dimensão como item quando não há área', () => {
    const semArea = dadosDivulgacao(rows, { linha: () => '' });
    expect(semArea.semArea).toBe(true);
    expect(semArea.itens.map(i => i.nome)).toEqual(['Eixo 1', 'Eixo 2', 'Eixo 4']);
  });
});


describe('modalidade dos títulos dos relatórios', () => {
  it.each(['Aluno', 'Alunos', 'Professor', 'Professores'])('identifica %s como Cursos Presenciais', nivel => {
    expect(modalidadeRelatorio([{ nivel }])).toBe('Cursos Presenciais');
  });
  it.each(['Alunos EAD', 'Professores EAD'])('identifica %s como Cursos EAD', nivel => {
    expect(modalidadeRelatorio([{ nivel }])).toBe('Cursos EAD');
  });
  it('identifica ambas as modalidades no recorte misto', () => {
    expect(modalidadeRelatorio([{ nivel: 'Alunos' }, { nivel: 'Alunos EAD' }])).toBe('Cursos Presenciais e EAD');
  });
  it('não inventa uma modalidade quando o nível é desconhecido', () => {
    expect(modalidadeRelatorio([{ nivel: '' }])).toBe('Nível não informado');
  });
});
