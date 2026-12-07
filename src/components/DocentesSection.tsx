import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, CartesianGrid, Legend } from 'recharts';
import { Loader2, GraduationCap, ChevronDown, FileDown } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConceitoResultado, MediaConceito } from '@/components/ConceitoResultado';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  type LinhaResultado, mediaHierarquica, mediaQuestoes, percFavoravel, totalRespostas, conceito, corMedia,
} from '@/lib/medidas';
import type { ResultadoDiscente } from '@/lib/storytelling-discentes';
import { selecionarAvaliacoesProfessor } from '@/lib/avaliacao-professor';
import { filtrarResultados } from '@/lib/resultados-discentes-exportacao';
import { useToast } from '@/hooks/use-toast';

interface LinhaDocente extends LinhaResultado {
  professor: string;
  disciplina: string;
}

const TODOS = '__todos__';
const CACHE = new Map<string, Promise<LinhaDocente[]>>();
const CORES_SEMESTRE = ['#4285f4', '#34a853', '#fbbc04', '#ea4335', '#6c5ce7', '#2d8a9e'];

type Grupo = 'curso' | 'dimensao' | 'area' | 'professor' | 'disciplina';
const GRUPOS: { id: Grupo; rotulo: string }[] = [
  { id: 'curso', rotulo: 'Média por Curso' },
  { id: 'dimensao', rotulo: 'Média por Eixo / Dimensão' },
  { id: 'area', rotulo: 'Média por Área' },
  { id: 'professor', rotulo: 'Média por Professor' },
  { id: 'disciplina', rotulo: 'Média por Disciplina' },
];
const CAMPO_GRUPO: Record<Grupo, keyof LinhaDocente> = {
  curso: 'curso', dimensao: 'dimensao', area: 'area', professor: 'professor', disciplina: 'disciplina',
};

interface Props {
  perfil?: 'docentes' | 'discentes' | 'discentes-docentes';
  complementos?: (dados: ResultadoDiscente[], semestres: string[], semestresSugestoes: string[]) => ReactNode;
}
const Capitulo = ({ n, titulo, texto }: { n: number; titulo: string; texto: string }) => (
  <div className="flex items-start gap-3 border-t pt-6"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{n}</span><div><h3 className="text-xl font-bold">{titulo}</h3><p className="text-sm text-muted-foreground">{texto}</p></div></div>
);
const DocentesSection = ({ perfil = 'docentes', complementos }: Props) => {
  const isDisc = perfil === 'discentes';
  const isMisto = perfil === 'discentes-docentes';
  const { toast } = useToast();
  const [exportandoPdf, setExportandoPdf] = useState(false);
  const [pdfPronto, setPdfPronto] = useState<{ blob: Blob; rows: LinhaDocente[] } | null>(null);
  const [rows, setRows] = useState<LinhaDocente[]>([]);
  const [loading, setLoading] = useState(true);
  const [nivel, setNivel] = useState(TODOS);
  const [semestresSel, setSemestresSel] = useState<string[]>([]);
  const [curso, setCurso] = useState(TODOS);
  const [dimensao, setDimensao] = useState(TODOS);
  const [area, setArea] = useState(TODOS);
  const [professor, setProfessor] = useState(TODOS);
  const [disciplina, setDisciplina] = useState(TODOS);

  useEffect(() => {
    let cancel = false;
    const carregar = (chave: string) => {
    if (!CACHE.has(chave)) CACHE.set(chave, (async () => {
      const { data, error } = await supabase.rpc('resultados_perfil_agregados' as any, { perfil: chave });
      if (error) throw error;
      return ((data as unknown as any[][]) || []).map(([semestre, nivel, curso, dimensao, area, textoQuestao, professor, disciplina,
        excelente, bom, atendeParcialmente, regular, muitoRuim, naoSeAplica, total, somaMedia, n]) => ({
        semestre: String(semestre), nivel: String(nivel), curso: String(curso || ''), dimensao: String(dimensao || ''), area: String(area || ''),
        textoQuestao: String(textoQuestao || ''), professor: String(professor || ''), disciplina: String(disciplina || ''),
        excelente: Number(excelente), bom: Number(bom), atendeParcialmente: Number(atendeParcialmente), regular: Number(regular),
        muitoRuim: Number(muitoRuim), naoSeAplica: Number(naoSeAplica), total: Number(total),
        media: Number(somaMedia) / Number(n), peso: Number(n) })) as LinhaDocente[];
    })().catch((e) => { CACHE.delete(chave); throw e; }));
    const resultado = CACHE.get(chave);
    if (!resultado) return Promise.reject(new Error('Resultados indisponíveis'));
    return resultado;
    };
    setLoading(true);
    carregar(isDisc || isMisto ? 'discentes' : 'docentes').then((r) => { if (!cancel) { setRows(isMisto ? selecionarAvaliacoesProfessor(r) : r); setLoading(false); } }).catch(() => { if (!cancel) setLoading(false); });
    return () => { cancel = true; };
  }, [isDisc, isMisto]);

  const opcoes = useMemo(() => {
    const uniq = (k: keyof LinhaDocente) => [...new Set(rows.map((r) => String(r[k])).filter(Boolean))].sort();
    return { niveis: uniq('nivel'), semestres: uniq('semestre'), cursos: uniq('curso'), dimensoes: uniq('dimensao'), areas: uniq('area'), professores: uniq('professor'), disciplinas: uniq('disciplina') };
  }, [rows]);

  const semestresAtivos = semestresSel.length ? semestresSel : opcoes.semestres;

  const filtrado = useMemo(() => filtrarResultados(rows, {
    semestres: semestresSel,
    campos: Object.fromEntries(Object.entries({ nivel, curso, dimensao, area, professor, disciplina }).map(([k, v]) => [k, v === TODOS ? '' : v])),
  }), [rows, nivel, semestresSel, curso, dimensao, area, professor, disciplina]);

  const exportarPdf = async () => {
    if (pdfPronto?.rows === filtrado) {
      const url = URL.createObjectURL(pdfPronto.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `resultados-${isMisto ? 'discentes-docentes' : 'discentes'}-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      return;
    }
    setExportandoPdf(true);
    try {
      const { criarPdfResultadosDiscentes } = await import('@/lib/resultados-discentes-pdf');
      const doc = criarPdfResultadosDiscentes(filtrado, [
        `Semestres: ${semestresAtivos.join(', ')}`,
        `Nível: ${nivel === TODOS ? 'Todos' : nivel}`,
        `Curso: ${curso === TODOS ? 'Todos' : curso}`,
        ...(isMisto ? [
          `Professor: ${professor === TODOS ? 'Todos' : professor}`,
          `Disciplina: ${disciplina === TODOS ? 'Todas' : disciplina}`,
        ] : [
          `Dimensão: ${dimensao === TODOS ? 'Todas' : dimensao}`,
          `Área: ${area === TODOS ? 'Todas' : area}`,
        ]),
      ], isMisto ? { titulo: 'Discentes / Docentes', campos: ['curso', 'professor', 'disciplina'] } : undefined);
      setPdfPronto({ blob: doc.output('blob'), rows: filtrado });
      toast({ title: 'PDF pronto', description: 'Clique em Baixar PDF para salvar o relatório.' });
    } catch {
      toast({ title: 'Não foi possível gerar o PDF', description: 'Tente novamente.', variant: 'destructive' });
    } finally { setExportandoPdf(false); }
  };

  const comparativo = semestresAtivos.length > 1;

  // Gráfico agrupado: eixo X = grupo; uma barra por semestre quando comparativo.
  const dadosPorGrupo = useMemo(() => {
    const out = {} as Record<Grupo, any[]>;
    for (const g of GRUPOS) {
      const campo = CAMPO_GRUPO[g.id];
      const map = new Map<string, LinhaDocente[]>();
      filtrado.forEach((r) => {
        const k = String(r[campo] || '(sem valor)');
        map.set(k, [...(map.get(k) || []), r]);
      });
      out[g.id] = [...map.entries()].map(([nome, rs]) => {
        const item: any = { nome, media: mediaHierarquica(rs) };
        semestresAtivos.forEach((s) => {
          const rsS = rs.filter((r) => r.semestre === s);
          item[s] = rsS.length ? mediaHierarquica(rsS) : null;
        });
        return item;
      }).sort((a, b) => b.media - a.media);
    }
    return out;
  }, [filtrado, semestresAtivos]);

  const geral = useMemo(() => semestresAtivos.map((s) => {
    const rs = filtrado.filter((r) => r.semestre === s);
    const m = mediaHierarquica(rs);
    return { semestre: s, media: m, conceito: conceito(m), favoravel: percFavoravel(rs), respostas: totalRespostas(rs) };
  }), [filtrado, semestresAtivos]);

  // Tabela de questões: média por semestre + média geral + conceito.
  const tabelaQuestoes = useMemo(() => {
    const map = new Map<string, LinhaDocente[]>();
    filtrado.forEach((r) => map.set(r.textoQuestao, [...(map.get(r.textoQuestao) || []), r]));
    return [...map.entries()].map(([questao, rs]) => {
      const porSemestre = semestresAtivos.map((s) => {
        const rsS = rs.filter((r) => r.semestre === s);
        return rsS.length ? mediaQuestoes(rsS) : null;
      });
      const m = mediaQuestoes(rs);
      return { questao, dimensao: rs[0].dimensao, area: rs[0].area, porSemestre, media: m, conceito: conceito(m), respostas: totalRespostas(rs) };
    }).sort((a, b) => a.questao.localeCompare(b.questao));
  }, [filtrado, semestresAtivos]);

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;

  const toggleSemestre = (s: string) =>
    setSemestresSel((prev) => prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]);

  const mediaGeral = mediaHierarquica(filtrado);

  const renderGrafico = (g: Grupo, rotulo: string) => {
    const dados = dadosPorGrupo[g];
    return (
      <Card key={g}>
        <CardHeader className="pb-2"><CardTitle className="text-base">{rotulo}</CardTitle></CardHeader>
        <CardContent>
          {dados.length === 0 ? (
            <p className="text-sm text-muted-foreground py-10 text-center">Sem dados para o filtro selecionado.</p>
          ) : (
            <ResponsiveContainer width="100%" height={Math.max(280, dados.length * 36)}>
              <BarChart data={dados} layout="vertical" margin={{ left: 10, right: 40 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" domain={[0, 5]} />
                <YAxis type="category" dataKey="nome" width={220} tick={{ fontSize: 11 }}
                  tickFormatter={(v: string) => (v.length > 34 ? v.slice(0, 34) + '…' : v)} />
                <Tooltip formatter={(v: number) => (v == null ? '—' : Number(v).toFixed(2))} />
                {comparativo && <Legend />}
                {comparativo ? (
                  semestresAtivos.map((s, i) => (
                    <Bar key={s} dataKey={s} name={s} fill={CORES_SEMESTRE[i % CORES_SEMESTRE.length]} radius={[0, 4, 4, 0]} />
                  ))
                ) : (
                  <Bar dataKey="media" name="Média" radius={[0, 4, 4, 0]}
                    label={{ position: 'right', fontSize: 11, formatter: (v: number) => v.toFixed(2) }}>
                    {dados.map((d, i) => <Cell key={i} fill={corMedia(d.media)} />)}
                  </Bar>
                )}
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-xl font-heading font-bold flex items-center gap-2"><GraduationCap className="w-5 h-5 text-primary" />{isMisto ? 'Discentes / Docentes' : isDisc ? 'Discentes' : 'Docentes'}</h3>
        <p className="text-sm text-muted-foreground">{isMisto ? 'Alunos avaliando o professor — Estratégias de Ensino, presencial e EAD.' : isDisc ? 'Resultados dos alunos presenciais e EAD.' : 'Resultados dos perfis Professores e Professores EAD.'} Selecione vários semestres para comparar.</p>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <SearchableSelect value={nivel} onValueChange={setNivel} placeholder="Nível" className="w-[180px]"
          options={[{ value: TODOS, label: 'Todos os níveis' }, ...opcoes.niveis.map((s) => ({ value: s, label: s }))]} />
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="outline" className="w-[220px] justify-between">
              {semestresSel.length === 0 ? 'Todos os semestres' : `${semestresSel.length} semestre(s)`}
              <ChevronDown className="w-4 h-4 ml-2 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-56 p-3" align="start">
            <div className="space-y-2">
              {opcoes.semestres.map((s) => (
                <label key={s} className="flex items-center gap-2 text-sm cursor-pointer">
                  <Checkbox checked={semestresSel.includes(s)} onCheckedChange={() => toggleSemestre(s)} />
                  {s}
                </label>
              ))}
              {semestresSel.length > 0 && (
                <Button variant="ghost" size="sm" className="w-full" onClick={() => setSemestresSel([])}>Limpar seleção</Button>
              )}
            </div>
          </PopoverContent>
        </Popover>
        <SearchableSelect value={curso} onValueChange={setCurso} placeholder="Curso" className="w-[200px]"
          options={[{ value: TODOS, label: 'Todos os cursos' }, ...opcoes.cursos.map((s) => ({ value: s, label: s }))]} />
        {!isMisto && <>
        <SearchableSelect value={dimensao} onValueChange={setDimensao} placeholder="Eixo / Dimensão" className="w-[200px]"
          options={[{ value: TODOS, label: 'Todos os eixos' }, ...opcoes.dimensoes.map((s) => ({ value: s, label: s }))]} />
        <SearchableSelect value={area} onValueChange={setArea} placeholder="Área" className="w-[200px]"
          options={[{ value: TODOS, label: 'Todas as áreas' }, ...opcoes.areas.map((s) => ({ value: s, label: s }))]} />
        </>}
        {!isDisc && <>
        <SearchableSelect value={professor} onValueChange={setProfessor} placeholder="Professor" className="w-[200px]"
          options={[{ value: TODOS, label: 'Todos os professores' }, ...opcoes.professores.map((s) => ({ value: s, label: s }))]} />
        <SearchableSelect value={disciplina} onValueChange={setDisciplina} placeholder="Disciplina" className="w-[200px]"
          options={[{ value: TODOS, label: 'Todas as disciplinas' }, ...opcoes.disciplinas.map((s) => ({ value: s, label: s }))]} />
        </>}
        <Button variant="ghost" size="sm" onClick={() => { setNivel(TODOS); setSemestresSel([]); setCurso(TODOS); setDimensao(TODOS); setArea(TODOS); setProfessor(TODOS); setDisciplina(TODOS); }}>Limpar filtros</Button>
        {(isDisc || isMisto) && <Button variant="outline" onClick={exportarPdf} disabled={exportandoPdf || !filtrado.length}>
          {exportandoPdf ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileDown className="mr-2 h-4 w-4" />}{pdfPronto?.rows === filtrado ? 'Baixar PDF' : 'Exportar PDF'}
        </Button>}
      </div>

      {complementos && <Capitulo n={1} titulo="Panorama" texto="Onde estamos: média, conceito e evolução por semestre." />}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { l: 'Média Geral', v: mediaGeral.toFixed(2) },
          { l: 'Conceito', v: conceito(mediaGeral) },
          { l: '% Favorável', v: `${percFavoravel(filtrado).toFixed(1)}%` },
          { l: 'Total de Respostas', v: totalRespostas(filtrado).toLocaleString('pt-BR') },
        ].map((k) => (
          <Card key={k.l}><CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{k.l}</p>
            {k.l === 'Conceito' ? <ConceitoResultado valor={k.v} className="mt-1 text-xl" /> : <p className="text-xl font-bold">{k.l === 'Média Geral' ? <MediaConceito valor={k.v} conceito={conceito(mediaGeral)} /> : k.v}</p>}
          </CardContent></Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Visão geral por semestre</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow>
              <TableHead>Semestre</TableHead><TableHead className="text-right">Média</TableHead>
              <TableHead>Conceito</TableHead><TableHead className="text-right">% Favorável</TableHead><TableHead className="text-right">Respostas</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {geral.map((g) => (
                <TableRow key={g.semestre}>
                  <TableCell className="font-medium">{g.semestre}</TableCell>
                  <TableCell className="text-right font-medium"><MediaConceito valor={g.media.toFixed(2)} conceito={g.conceito} /></TableCell>
                  <TableCell><ConceitoResultado valor={g.conceito} /></TableCell>
                  <TableCell className="text-right">{g.favoravel.toFixed(1)}%</TableCell>
                  <TableCell className="text-right">{g.respostas.toLocaleString('pt-BR')}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {complementos && <Capitulo n={2} titulo="Onde estão as diferenças" texto="Comparação por dimensão, eixo e área para localizar forças e fragilidades." />}
      {GRUPOS.filter((g) => (!isMisto || ['curso', 'professor', 'disciplina'].includes(g.id)) && (!isDisc || (g.id !== 'professor' && g.id !== 'disciplina')) && (!complementos || g.id !== 'curso')).map((g) => renderGrafico(g.id, g.rotulo))}

      {complementos && <Capitulo n={3} titulo="O que cada questão mostra" texto="Evidências por questão para entender as causas das médias." />}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">Questões — média e conceito</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow>
              <TableHead>Questão</TableHead>
              <TableHead>Eixo / Dimensão</TableHead>
              <TableHead>Área</TableHead>
              {semestresAtivos.map((s) => <TableHead key={s} className="text-right">{s}</TableHead>)}
              <TableHead className="text-right">Média</TableHead>
              <TableHead>Conceito</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {tabelaQuestoes.map((q) => (
                <TableRow key={q.questao}>
                  <TableCell className="max-w-md">{q.questao}</TableCell>
                  <TableCell className="text-sm">{q.dimensao}</TableCell>
                  <TableCell className="text-sm">{q.area}</TableCell>
                  {q.porSemestre.map((m, i) => (
                    <TableCell key={i} className="text-right">{m == null ? '—' : m.toFixed(2)}</TableCell>
                  ))}
                  <TableCell className="text-right font-medium">{q.media.toFixed(2)}</TableCell>
                  <TableCell><ConceitoResultado valor={q.conceito} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {complementos && <Capitulo n={4} titulo="Do diagnóstico à ação" texto="Leitura por curso, prioridades, encaminhamentos e a voz dos respondentes." />}
      {complementos?.(filtrado, semestresAtivos, semestresSel.length ? semestresSel : ['2024.2', '2025.2', '2026.2'])}
    </div>
  );
};

export default DocentesSection;
