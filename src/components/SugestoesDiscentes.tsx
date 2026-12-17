import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { classificarSentimento, resumoSentimentos, type Sentimento } from '@/lib/sentimento';
import { sugestoesUnicas, type LinhaSugestao } from '@/lib/importar-sugestoes';
import { ExportarSugestoesPdf } from '@/components/ExportarSugestoesPdf';
import { CURSO_NAO_INFORMADO, filtrarSugestoes, filtrosSugestoesDescritos } from '@/lib/sugestoes-exportacao';

const ROT: Record<Sentimento, string> = { positivo: 'Positivo', negativo: 'Negativo', neutro: 'Neutro' };
const COR: Record<Sentimento, string> = { positivo: 'border-success/40 text-success', negativo: 'border-destructive/40 text-destructive', neutro: 'border-border text-muted-foreground' };

type Sug = LinhaSugestao & { id: string; semestre: string };
type SugConsulta = Omit<Sug, 'semestre'> & { ambientes_avaliacao: { semestres_letivos: { nome: string } | null } | null };
const TODOS = '__todos__';

interface Props {
  perfil?: 'aluno' | 'professor' | 'colaborador';
  /** Semestres compartilhados com os filtros da tela; vazio ou omitido mostra todos. */
  semestres?: string[];
  /** Cursos dos filtros iniciais; para sugestões institucionais, qualquer curso mantém o mesmo conjunto. */
  cursosDisponiveis?: string[];
}

export function SugestoesDiscentes({ perfil = 'aluno', semestres, cursosDisponiveis }: Props) {
  const [rows, setRows] = useState<Sug[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState(false);
  const [semestre, setSemestre] = useState(TODOS);
  const [nivel, setNivel] = useState(TODOS);
  const [curso, setCurso] = useState(TODOS);
  const [dimensao, setDimensao] = useState(TODOS);
  const [area, setArea] = useState(TODOS);
  const [professor, setProfessor] = useState(TODOS);
  const [disciplina, setDisciplina] = useState(TODOS);
  const [limite, setLimite] = useState(30);
  const [sent, setSent] = useState<Sentimento | null>(null);
  const chaveSemestres = (semestres ?? []).join('|');

  useEffect(() => {
    let ativo = true;
    setLoading(true);
    setErro(false);
    const carregar = async () => {
      const todas: SugConsulta[] = [];
      try {
        for (let inicio = 0; ativo; inicio += 1000) {
          const { data, error } = await supabase.from('sugestoes').select('*,ambientes_avaliacao!inner(semestres_letivos!inner(nome))')
            .eq('perfil', perfil).order('id').range(inicio, inicio + 999);
          if (error) throw error;
          todas.push(...((data ?? []) as unknown as SugConsulta[]));
          if ((data?.length ?? 0) < 1000) break;
        }
        if (!ativo) return;
        setRows(sugestoesUnicas(todas.map(r => ({ ...r, semestre: r.ambientes_avaliacao?.semestres_letivos?.nome ?? '' }))));
      } catch {
        if (!ativo) return;
        setRows([]); setErro(true);
      } finally {
        if (ativo) setLoading(false);
      }
    };
    void carregar();
    return () => { ativo = false; };
  }, [perfil]);

  useEffect(() => {
    setSemestre(TODOS); setNivel(TODOS); setCurso(TODOS); setDimensao(TODOS); setArea(TODOS); setProfessor(TODOS); setDisciplina(TODOS); setSent(null); setLimite(30);
  }, [chaveSemestres]);

  const rowsEscopo = useMemo(() => semestres?.length ? rows.filter(r => semestres.includes(r.semestre)) : rows, [rows, semestres]);
  const rowsSemestre = semestre === TODOS ? rowsEscopo : rowsEscopo.filter(r => r.semestre === semestre);
  const opts = (vals: string[], todos = 'Todos') => [{ value: TODOS, label: todos }, ...[...new Set(vals.filter(Boolean))].sort().map(v => ({ value: v, label: v }))];
  const porNivel = rowsSemestre.filter(r => nivel === TODOS || r.nivel === nivel);
  const cursoCompartilhado = perfil === 'professor' && !!cursosDisponiveis?.length;
  const porCurso = porNivel.filter(r => curso === TODOS || cursoCompartilhado || (r.nome_curso || CURSO_NAO_INFORMADO) === curso);
  const opcoesCurso = cursosDisponiveis?.length ? opts(cursosDisponiveis, 'Todos os cursos') : opts(porNivel.map(r => r.nome_curso), perfil === 'colaborador' ? 'Todos os departamentos' : 'Todos os cursos');
  if (!cursosDisponiveis?.length && opcoesCurso.length === 1 && porNivel.length) opcoesCurso.push({ value: CURSO_NAO_INFORMADO, label: perfil === 'colaborador' ? 'Departamento não informado' : 'Curso não informado' });
  const porDim = porCurso.filter(r => dimensao === TODOS || r.dimensao === dimensao);
  const porArea = porDim.filter(r => area === TODOS || r.area === area);
  const porProfessor = porArea.filter(r => professor === TODOS || r.professor_avaliado === professor);
  const filtrosAtuais = {
    semestre: semestre === TODOS ? null : semestre,
    nivel: nivel === TODOS ? null : nivel,
    curso: curso === TODOS ? null : curso,
    cursoCompartilhado,
    dimensao: dimensao === TODOS ? null : dimensao,
    area: area === TODOS ? null : area,
    professor: professor === TODOS ? null : professor,
    disciplina: disciplina === TODOS ? null : disciplina,
  };
  const recorte = useMemo(() => filtrarSugestoes(rowsEscopo, filtrosAtuais), [rowsEscopo, semestre, nivel, curso, cursoCompartilhado, dimensao, area, professor, disciplina]);
  const resumo = useMemo(() => resumoSentimentos(recorte.map(r => r.sugestao)), [recorte]);
  const visiveis = useMemo(() => filtrarSugestoes(recorte, { sentimento: sent }), [recorte, sent]);
  const rotuloSemestres = semestre !== TODOS ? semestre : semestres?.length ? semestres.join(' · ') : 'todos os semestres';

  return <section className="space-y-4 border-t pt-6">
    <h3 className="text-xl font-bold">Sugestões dos {perfil === 'professor' ? 'docentes' : perfil === 'colaborador' ? 'colaboradores' : 'discentes'} – {rotuloSemestres}</h3>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <SearchableSelect value={semestre} onValueChange={v => { setSemestre(v); setNivel(TODOS); setCurso(TODOS); setDimensao(TODOS); setArea(TODOS); setProfessor(TODOS); setDisciplina(TODOS); }} options={opts(rowsEscopo.map(r => r.semestre), 'Todos os semestres')} placeholder="Semestre" />
      {perfil === 'professor' && <SearchableSelect value={nivel} onValueChange={v => { setNivel(v); setCurso(TODOS); setDimensao(TODOS); setArea(TODOS); setProfessor(TODOS); setDisciplina(TODOS); }} options={opts(rowsSemestre.map(r => r.nivel), 'Todos os níveis')} placeholder="Nível" />}
      <SearchableSelect value={curso} onValueChange={v => { setCurso(v); setDimensao(TODOS); setArea(TODOS); setProfessor(TODOS); setDisciplina(TODOS); }} options={opcoesCurso} placeholder={perfil === 'colaborador' ? 'Departamento' : 'Curso'} />
      <SearchableSelect value={dimensao} onValueChange={v => { setDimensao(v); setArea(TODOS); setProfessor(TODOS); setDisciplina(TODOS); }} options={opts(porCurso.map(r => r.dimensao), 'Todas as dimensões')} placeholder="Dimensão" />
      <SearchableSelect value={area} onValueChange={v => { setArea(v); setProfessor(TODOS); setDisciplina(TODOS); }} options={opts(porDim.map(r => r.area), 'Todas as áreas')} placeholder="Área" />
      {perfil === 'professor' && <>
        <SearchableSelect value={professor} onValueChange={v => { setProfessor(v); setDisciplina(TODOS); }} options={opts(porArea.map(r => r.professor_avaliado), 'Todos os professores')} placeholder="Professor" />
        <SearchableSelect value={disciplina} onValueChange={setDisciplina} options={opts(porProfessor.map(r => r.disciplina_avaliada), 'Todas as disciplinas')} placeholder="Disciplina" />
      </>}
    </div>
    {loading ? <p className="text-sm text-muted-foreground">Carregando sugestões…</p>
      : erro ? <p className="text-sm text-destructive">Não foi possível carregar as sugestões. Atualize a página para tentar novamente.</p>
      : recorte.length === 0 ? <p className="text-sm text-muted-foreground">Nenhuma sugestão importada para este recorte. Envie o arquivo em Importações → Importar Sugestões.</p>
      : <>
        <div className="space-y-2 rounded-md border p-4">
          <p className="font-semibold">Análise de sentimentos</p>
          <div className="flex h-3 overflow-hidden rounded-full bg-muted">{(['positivo', 'neutro', 'negativo'] as Sentimento[]).map(k => <div key={k} style={{ width: `${resumo[k] / recorte.length * 100}%` }} className={k === 'positivo' ? 'bg-success' : k === 'negativo' ? 'bg-destructive' : 'bg-muted-foreground/40'} />)}</div>
          <div className="flex flex-wrap gap-2">{(['positivo', 'neutro', 'negativo'] as Sentimento[]).map(k => <Button key={k} size="sm" variant={sent === k ? 'secondary' : 'outline'} onClick={() => setSent(sent === k ? null : k)}>{ROT[k]}: {resumo[k]} ({Math.round(resumo[k] / recorte.length * 100)}%)</Button>)}</div>
          <p className="text-xs text-muted-foreground">Classificação automática pelas palavras usadas; clique para filtrar.</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{visiveis.length} sugestões</p>
          {(perfil === 'aluno' || perfil === 'colaborador') && <ExportarSugestoesPdf
            rows={visiveis}
            publico={perfil === 'colaborador' ? 'colaboradores' : 'discentes'}
            filtros={filtrosSugestoesDescritos({ ...filtrosAtuais, sentimento: sent }, semestres)
              .filter(f => perfil !== 'colaborador' || !/^(Nível|Professor|Disciplina):/.test(f))
              .map(f => perfil === 'colaborador' ? f.replace(/^Curso:/, 'Departamento:') : f)}
          />}
        </div>
        <ul className="space-y-3">{visiveis.slice(0, limite).map(s => <li key={s.id} className="rounded-md border border-l-4 border-l-primary p-4">
          <div className="flex items-start justify-between gap-3"><p className="leading-6">“{s.sugestao}”</p>{(() => { const k = classificarSentimento(s.sugestao); return <Badge variant="outline" className={COR[k]}>{ROT[k]}</Badge>; })()}</div>
          <p className="mt-2 text-xs text-muted-foreground">{[s.semestre, s.nome_curso, s.nivel, s.dimensao, s.area, s.professor_avaliado, s.disciplina_avaliada].filter(Boolean).join(' · ')}{s.texto_questao && ` — ${s.texto_questao}`}</p>
        </li>)}</ul>
        {visiveis.length > limite && <Button variant="outline" onClick={() => setLimite(l => l + 30)}>Mostrar mais</Button>}
      </>}
  </section>;
}
