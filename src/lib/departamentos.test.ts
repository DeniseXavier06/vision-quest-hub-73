import { expect, it } from 'vitest';
import { departamentoSemSigla } from './departamentos';
import { converterSugestoes } from './importar-sugestoes';

it('preserva nomes existentes sem sigla e remove apenas a sigla final', () => {
  expect(departamentoSemSigla('GERÊNCIA ACADÊMICA - GAC')).toBe('GERÊNCIA ACADÊMICA');
  expect(departamentoSemSigla('GERÊNCIA ACADÊMICA')).toBe('GERÊNCIA ACADÊMICA');
  expect(departamentoSemSigla('GERENCIA DE TECNOLOGIA E COMUNICAÇÃO - GTEC')).toBe('GERENCIA DE TECNOLOGIA E COMUNICAÇÃO');
  expect(departamentoSemSigla('REITORIA')).toBe('REITORIA');
  expect(departamentoSemSigla('Eixo - Políticas de Gestão')).toBe('Eixo - Políticas de Gestão');
});

it('normaliza sugestões de colaboradores antes de comparar repetições, sem perder o texto', () => {
  const sugestao = { NOME_CURSO: 'GERÊNCIA ACADÊMICA', AREA: 'GERÊNCIA ACADÊMICA', SUGESTAO: 'Melhorar o atendimento' };
  const rows = [sugestao, { ...sugestao, NOME_CURSO: 'GERÊNCIA ACADÊMICA - GAC', AREA: 'GERÊNCIA ACADÊMICA - GAC' }];
  const normalizadas = converterSugestoes(rows, {}, 'colaborador');
  expect(normalizadas).toHaveLength(1);
  expect(normalizadas[0].nome_curso).toBe('GERÊNCIA ACADÊMICA');
  expect(normalizadas[0].sugestao).toBe('Melhorar o atendimento');
  expect(converterSugestoes(rows, {}, 'professor')).toHaveLength(2);
});