import { describe, expect, it } from 'vitest';
import { ACESSO_COORDENADOR, normalizarModulos, podeAlterar, podeGerenciar, podeVer, primeiroModulo, type Acesso } from './acessos';

const coordenador: Acesso = { admin: false, restrito: true, modulos: ACESSO_COORDENADOR };
const equipe: Acesso = { admin: false, restrito: false, modulos: {} };
const admin: Acesso = { admin: true, restrito: false, modulos: {} };

describe('acessos por módulo', () => {
  it('coordenador e gestor só enxergam Resultados e Ações', () => {
    const menu = ['dashboard', 'setores', 'usuarios', 'acoes', 'resultados', 'reunioes', 'importacoes', 'configuracao', 'acessos'];
    expect(menu.filter((m) => podeVer(coordenador, m))).toEqual(['acoes', 'resultados']);
    expect(primeiroModulo(coordenador, menu)).toBe('acoes');
  });

  it('coordenador só visualiza Resultados', () => {
    expect(podeVer(coordenador, 'resultados')).toBe(true);
    expect(podeAlterar(coordenador, 'resultados')).toBe(false);
  });

  it('coordenador lista, visualiza e altera Ações, mas não cria nem exclui', () => {
    expect(podeVer(coordenador, 'acoes')).toBe(true);
    expect(podeAlterar(coordenador, 'acoes')).toBe(true);
    expect(podeGerenciar(coordenador)).toBe(false);
  });

  it('usuário restrito sem módulos não acessa nada', () => {
    const vazio: Acesso = { admin: false, restrito: true, modulos: {} };
    expect(primeiroModulo(vazio, ['dashboard', 'acoes', 'resultados'])).toBeNull();
  });

  it('equipe completa acessa tudo, e Acessos fica só com administradores', () => {
    expect(podeVer(equipe, 'importacoes')).toBe(true);
    expect(podeGerenciar(equipe)).toBe(true);
    expect(podeVer(equipe, 'acessos')).toBe(false);
    expect(podeVer(admin, 'acessos')).toBe(true);
  });

  it('descarta módulos e níveis desconhecidos', () => {
    expect(normalizarModulos({ resultados: 'alterar', acoes: 'alterar', importacoes: 'alterar', x: 1 })).toEqual({ acoes: 'alterar' });
    expect(normalizarModulos(null)).toEqual({});
  });
});
