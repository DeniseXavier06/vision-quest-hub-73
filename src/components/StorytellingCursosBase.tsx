import { useState } from 'react';
import { useStorytellingBase } from '@/hooks/use-storytelling-base';
import { recorteStorytelling, resumoStorytelling } from '@/lib/storytelling-base';
import { conceito } from '@/lib/medidas';
import { ConceitoResultado } from '@/components/ConceitoResultado';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
export default function StorytellingCursosBase() {
  const { data = [], isPending, isError, refetch } = useStorytellingBase();
  const [nivel, setNivel] = useState('Alunos');
  const [semestre, setSemestre] = useState('');
  const linhas = recorteStorytelling(data, nivel, semestre);
  const cursos = [...new Set(linhas.map(r => r.curso).filter(Boolean))].map(curso => ({ curso, ...resumoStorytelling(linhas.filter(r => r.curso === curso)) })).sort((a,b) => b.media-a.media || a.curso.localeCompare(b.curso));
  return <Card><CardHeader><CardTitle>Resultados por curso · 2024–2026</CardTitle></CardHeader><CardContent className="space-y-4">
    <div className="flex flex-wrap gap-3"><SearchableSelect value={nivel} onValueChange={setNivel} options={['Alunos','Alunos EAD','Professores','Professores EAD'].map(v => ({ value:v,label:v }))} /><SearchableSelect value={semestre || '__todos__'} onValueChange={v => setSemestre(v === '__todos__' ? '' : v)} options={[{value:'__todos__',label:'Todos os semestres'}, ...[...new Set(data.map(r=>r.semestre))].sort().map(v=>({value:v,label:v}))]} /></div>
    <p className="text-sm text-muted-foreground">Médias e respostas da base atual, conforme público e semestre. Respostas não representam participantes únicos.</p>
    {isPending ? <p role="status">Carregando resultados por curso…</p> : isError ? <div role="alert">Não foi possível consultar os resultados. <Button onClick={()=>refetch()}>Tentar novamente</Button></div> : !cursos.length ? <p>Sem resultados neste recorte.</p> : <><p className="text-sm">Maior média: {cursos[0].curso} ({cursos[0].media.toFixed(2)}). Menor média: {cursos[cursos.length-1].curso} ({cursos[cursos.length-1].media.toFixed(2)}). {cursos.filter(c=>c.media>0 && c.media<4.1).length} cursos abaixo de Bom.</p><Table><TableHeader><TableRow><TableHead>Curso</TableHead><TableHead>Média</TableHead><TableHead>Conceito</TableHead><TableHead>% favorável</TableHead><TableHead>Respostas</TableHead></TableRow></TableHeader><TableBody>{cursos.map(c=><TableRow key={c.curso}><TableCell>{c.curso}</TableCell><TableCell>{c.media.toFixed(2)}</TableCell><TableCell><ConceitoResultado valor={conceito(c.media)} /></TableCell><TableCell>{c.favoravel}%</TableCell><TableCell>{c.respostas.toLocaleString('pt-BR')}</TableCell></TableRow>)}</TableBody></Table></>}
  </CardContent></Card>;
}
