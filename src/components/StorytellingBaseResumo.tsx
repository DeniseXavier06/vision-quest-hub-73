import { useState } from 'react';
import { useStorytellingBase } from '@/hooks/use-storytelling-base';
import { recorteStorytelling, resumoSemestresStorytelling, NIVEIS_PERSONAS } from '@/lib/storytelling-base';
import { ConceitoResultado } from '@/components/ConceitoResultado';
import { conceito } from '@/lib/medidas';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function StorytellingBaseResumo({ nivel: fixo, compacto = false, semestre = '' }: { nivel?: string; compacto?: boolean; semestre?: string }) {
  const { data = [], isPending, isError, refetch } = useStorytellingBase();
  const [nivel, setNivel] = useState('Alunos');
  if (isPending) return <p role="status">Carregando a base de 2024, 2025 e 2026…</p>;
  if (isError) return <div role="alert">Não foi possível consultar os resultados. <Button variant="outline" onClick={() => refetch()}>Tentar novamente</Button></div>;
  const resumo = resumoSemestresStorytelling(recorteStorytelling(data, fixo ?? nivel, semestre));
  return <Card><CardHeader><CardTitle className={compacto ? 'text-sm' : 'text-base'}>Resultados da base · {semestre || '2024–2026'}</CardTitle></CardHeader><CardContent className="space-y-3">
    {!fixo && <SearchableSelect value={nivel || '__todos__'} onValueChange={v => setNivel(v === '__todos__' ? '' : v)} options={Object.values(NIVEIS_PERSONAS).map(v => ({ value: v, label: v }))} />}
    <p className="text-xs text-muted-foreground">Respostas são a soma das respostas às questões, não pessoas únicas nem taxa de participação. Médias e conceitos seguem as medidas CPA.</p>
    {!resumo.length ? <p>Sem resultados neste recorte.</p> : <Table><TableHeader><TableRow><TableHead>Semestre</TableHead><TableHead>Média</TableHead><TableHead>Conceito</TableHead><TableHead>% favorável</TableHead><TableHead>Respostas</TableHead></TableRow></TableHeader><TableBody>{resumo.map(r => <TableRow key={r.semestre}><TableCell>{r.semestre}</TableCell><TableCell>{r.media.toFixed(2).replace('.', ',')}</TableCell><TableCell><ConceitoResultado valor={conceito(r.media)} /></TableCell><TableCell>{r.favoravel.toLocaleString('pt-BR')}%</TableCell><TableCell>{r.respostas.toLocaleString('pt-BR')}</TableCell></TableRow>)}</TableBody></Table>}
  </CardContent></Card>;
}
