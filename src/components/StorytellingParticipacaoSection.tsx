import StorytellingBaseResumo from '@/components/StorytellingBaseResumo';
import { ChartCustomizer, legendProps, useChartCustom } from '@/components/ChartCustomizer';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStorytellingBase } from '@/hooks/use-storytelling-base';
import { recorteParticipacao } from '@/lib/storytelling-participacao';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Laptop,
  Megaphone,
  Monitor,
  Presentation,
  TrendingDown,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

const defaultChartColors = {
  primary: 'currentColor',
  destructive: 'currentColor',
  info: 'currentColor',
  warning: 'currentColor',
  success: 'currentColor',
  border: 'currentColor',
  muted: 'currentColor',
  background: 'currentColor',
  foreground: 'currentColor',
};

type Segment = {
  publico: string;
  short: string;
  p2024: number;
  p2025: number;
  p2026: number;
  deadline: string;
  priority: 1 | 2 | 3;
  reading: string;
  message: string;
  actions?: string[];
};

const percent = (value: number) => `${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const pp = (value: number) => `${value >= 0 ? '+' : ''}${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} p.p.`;

const historico: Segment[] = [
  {
    publico: 'Alunos presenciais',
    short: 'Alunos Pres.',
    p2024: 72.97,
    p2025: 77.64,
    p2026: 79.77,
    deadline: '20/09',
    priority: 3,
    reading: 'Participação elevada, superando o resultado de 2025 e consolidando o avanço no triênio.',
    message:
      'Os alunos presenciais alcançaram o melhor resultado do triênio, demonstrando fortalecimento da cultura de avaliação.',
  },
  {
    publico: 'Alunos EAD',
    short: 'Alunos EAD',
    p2024: 33.88,
    p2025: 25.04,
    p2026: 21.72,
    deadline: '30/09',
    priority: 1,
    reading: 'Principal ponto de atenção, apesar da leve recuperação mais recente, com redução acumulada no triênio e baixa adesão em 2026.',
    message:
      'A modalidade EAD é hoje o principal desafio de participação e exige mobilização direta nos canais dos estudantes.',
    actions: [
      'reforçar a divulgação no ambiente virtual',
      'enviar lembretes segmentados por turma e polo',
      'solicitar apoio dos coordenadores e tutores',
      'acompanhar diariamente a evolução da participação',
    ],
  },
  {
    publico: 'Professores presenciais',
    short: 'Prof. Pres.',
    p2024: 67.92,
    p2025: 85.94,
    p2026: 95.28,
    deadline: '30/09',
    priority: 3,
    reading: 'Participação elevada e crescente, com o melhor resultado do triênio.',
    message:
      'A mobilização das coordenações e lideranças acadêmicas produziu avanço e deve ser mantida.',
  },
  {
    publico: 'Professores EAD',
    short: 'Prof. EAD',
    p2024: 100,
    p2025: 93.23,
    p2026: 90.24,
    deadline: '30/09',
    priority: 2,
    reading: 'Participação elevada, embora ainda abaixo do resultado alcançado em 2025.',
    message:
      'Os professores EAD apresentaram recuperação expressiva; a mobilização específica deve continuar para reduzir a diferença em relação a 2025.',
  },
  {
    publico: 'Coordenadores presenciais',
    short: 'Coord. Pres.',
    p2024: 100,
    p2025: 81.82,
    p2026: 100,
    deadline: '30/09',
    priority: 3,
    reading: 'Participação elevada e em recuperação, superando 2025 e reforçando seu papel estratégico.',
    message:
      'Os coordenadores devem ser usados como força de mobilização nesta reta final da avaliação.',
  },
  {
    publico: 'Coordenadores EAD',
    short: 'Coord. EAD',
    p2024: 100,
    p2025: 100,
    p2026: 100,
    deadline: '30/09',
    priority: 3,
    reading: 'Adesão integral e consistente nos três anos.',
    message:
      'Os coordenadores EAD demonstram participação plena e podem apoiar diretamente a mobilização da modalidade.',
  },
  {
    publico: 'Colaboradores',
    short: 'Colab.',
    p2024: 72.48,
    p2025: 91.45,
    p2026: 97.95,
    deadline: '30/09',
    priority: 3,
    reading: 'Participação elevada e estável em relação a 2025, mantendo forte adesão no triênio.',
    message:
      'A atuação das lideranças de cada setor sustentou a alta adesão e deve permanecer como prática de mobilização.',
  },
];

const historicoTendencia = [
  { ano: '2024', 'Alunos presenciais': 72.97, 'Alunos EAD': 33.88, 'Professores presenciais': 67.92, 'Professores EAD': 100, Colaboradores: 72.48, Média: 69.45 },
  { ano: '2025', 'Alunos presenciais': 77.64, 'Alunos EAD': 25.04, 'Professores presenciais': 85.94, 'Professores EAD': 93.23, Colaboradores: 91.45, Média: 74.66 },
  { ano: '2026', 'Alunos presenciais': 79.77, 'Alunos EAD': 21.72, 'Professores presenciais': 95.28, 'Professores EAD': 90.24, Colaboradores: 97.95, Média: 76.99 },
];

const barIconMap: Record<string, typeof GraduationCap> = {
  'Alunos presenciais': GraduationCap,
  'Alunos EAD': Laptop,
  'Professores presenciais': BookOpen,
  'Professores EAD': Monitor,
  Colaboradores: Briefcase,
};

const renderBarLabel = (props: any) => {
  const { x, y, width, value, fill, dataKey } = props;
  if (value == null || width == null) return null;
  const Icon = barIconMap[dataKey as string];
  return (
    <g>
      {Icon && (
        <foreignObject x={x + width / 2 - 9} y={y - 30} width={18} height={18}>
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', color: fill }}>
            <Icon size={15} />
          </div>
        </foreignObject>
      )}
      <text x={x + width / 2} y={y - 10} fill={fill} fontSize={10} textAnchor="middle" fontWeight={600}>
        {percent(value as number)}
      </text>
    </g>
  );
};

const priorityConfig = {
  1: { label: 'Mobilização imediata', icon: AlertTriangle, className: 'border-destructive/30 bg-destructive/10 text-destructive' },
  2: { label: 'Recuperação', icon: TrendingUp, className: 'border-warning/30 bg-warning/10 text-warning' },
  3: { label: 'Manutenção', icon: CheckCircle2, className: 'border-success/30 bg-success/10 text-success' },
};

const resolveTokenColor = (token: string) => {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return value ? `hsl(${value})` : 'currentColor';
};

const StorytellingParticipacaoSection = () => {
  const [params, setParams] = useSearchParams();
  const { data: base = [] } = useStorytellingBase();
  const semestre = params.get('participacaoSemestre') ?? '';
  const semestres = [...new Set(base.map(r => r.semestre))].sort();
  const { segmentos: segments, tendencia: trendData, ano, anterior, media: average2026 } = recorteParticipacao(historico, historicoTendencia, semestre);
  const periodo = semestre || '2024–2026';
  const biggestDrop = segments.filter(s => s.variacao !== null).sort((a,b) => a.variacao - b.variacao)[0];
  const courseChartData = segments.map(s => ({ publico: s.short, participacao: s.valor, prioridade: s.priority }));
  const analise = `${semestre ? `Em ${semestre}` : 'No triênio 2024–2026'}, a média das taxas históricas por público é ${percent(average2026)}${semestre ? '' : ` no último semestre (${ano}.2)`}. Estes percentuais são referências históricas, não taxas recalculadas a partir das respostas.`;
  const positivos = segments.filter(s => s.variacao !== null && s.variacao > 0);
  const negativos = segments.filter(s => s.variacao !== null && s.variacao < 0);
  const [chartColors, setChartColors] = useState(defaultChartColors);

  useEffect(() => {
    setChartColors({
      primary: resolveTokenColor('--primary'),
      destructive: resolveTokenColor('--destructive'),
      info: resolveTokenColor('--info'),
      warning: resolveTokenColor('--warning'),
      success: resolveTokenColor('--success'),
      border: resolveTokenColor('--border'),
      muted: resolveTokenColor('--muted-foreground'),
      background: resolveTokenColor('--background'),
      foreground: resolveTokenColor('--foreground'),
    });
  }, []);

  const getPriorityColor = (priority: Segment['priority']) => {
    if (priority === 1) return chartColors.destructive;
    if (priority === 2) return chartColors.warning;
    return chartColors.success;
  };

  const tri = useChartCustom('sp-trienio', { titulo: 'Visão geral do triênio', series: [
    { key: 'Alunos presenciais', nome: 'Alunos presenciais', cor: chartColors.primary },
    { key: 'Alunos EAD', nome: 'Alunos EAD', cor: chartColors.destructive },
    { key: 'Professores presenciais', nome: 'Professores presenciais', cor: chartColors.info },
    { key: 'Professores EAD', nome: 'Professores EAD', cor: chartColors.warning },
    { key: 'Colaboradores', nome: 'Colaboradores', cor: chartColors.success },
    { key: 'Média', nome: 'Média', cor: chartColors.foreground },
  ] });
  const pub = useChartCustom('sp-publico-2026', { titulo: 'Participação por público', legenda: false,
    series: courseChartData.map((c) => ({ key: c.publico, nome: c.publico, cor: getPriorityColor(c.prioridade) })) });

  const TOTAL_SLIDES = 5 + segments.length + 1;
  const [presenting, setPresenting] = useState(false);
  const [slide, setSlide] = useState(0);

  const goTo = (next: number) => setSlide(Math.min(TOTAL_SLIDES - 1, Math.max(0, next)));

  useEffect(() => {
    if (!presenting) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') setSlide((current) => Math.min(TOTAL_SLIDES - 1, current + 1));
      if (event.key === 'ArrowLeft') setSlide((current) => Math.max(0, current - 1));
    };
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) setPresenting(false);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [presenting, TOTAL_SLIDES]);

  const startPresentation = () => {
    setPresenting(true);
    setSlide(0);
    const element = document.getElementById('storytelling-participacao');
    if (element?.requestFullscreen) {
      element.requestFullscreen();
    }
  };

  const exitPresentation = () => {
    setPresenting(false);
    if (document.fullscreenElement) document.exitFullscreen();
  };

  const showSlide = (index: number) => cn(presenting && slide !== index && 'hidden');
  const showSegments = () => cn(presenting && !(slide >= 5 && slide < 5 + segments.length) && 'hidden');
  const finalSlide = 5 + segments.length;

  return (
    <section id="storytelling-participacao" className="space-y-6 bg-background text-foreground">
      {!presenting && <><Card><CardContent className="pt-5 space-y-2"><p className="text-sm font-medium">Semestre da participação</p><SearchableSelect value={semestre || '__todos__'} onValueChange={v => setParams(prev => { const next = new URLSearchParams(prev); if (v === '__todos__') next.delete('participacaoSemestre'); else next.set('participacaoSemestre', v); return next; })} options={[{ value: '__todos__', label: 'Todos os semestres' }, ...semestres.map(value => ({ value, label: value }))]} /></CardContent></Card><StorytellingBaseResumo semestre={semestre} /><p className="rounded-md border p-3 text-sm text-muted-foreground">As taxas de participação abaixo são a referência histórica já cadastrada, ainda não conferida com a base de participantes e público esperado. Os resultados acima são consultados na base atual.</p></>}
      <div className={cn('flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between', showSlide(0))}>
        <div className="space-y-2">
          <Badge variant="secondary" className="w-fit gap-2">
            <Presentation className="h-3.5 w-3.5" />
            Storytelling da participação
          </Badge>
          <div>
            <h1 className="text-3xl font-semibold leading-tight text-foreground lg:text-4xl">
              Da participação à representatividade: onde estamos na Autoavaliação Institucional {periodo}
            </h1>
            <p className="mt-3 max-w-4xl text-sm leading-6 text-muted-foreground lg:text-base">
              A participação revela o grau de envolvimento de cada público e determina o quanto os resultados representarão a realidade institucional. As taxas históricas precisam ser conferidas com os quantitativos de participantes e público esperado; a base de respostas não permite recalculá-las.
            </p>
          </div>
        </div>
        <Button onClick={startPresentation} className="shrink-0">
          <Presentation className="h-4 w-4" />
          Apresentar
        </Button>
      </div>

      <div className={cn('grid gap-4 md:grid-cols-3', showSlide(0))}>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-primary" />
              Média das taxas · {semestre || `${ano}.2`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold text-foreground">{percent(average2026)}</div>
            <p className="mt-2 text-sm text-muted-foreground">Média das taxas históricas cadastradas, pendente de conferência.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingDown className="h-4 w-4 text-destructive" />
              Maior queda
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold text-foreground">{biggestDrop ? pp(biggestDrop.variacao) : 'Sem comparação'}</div>
            <p className="mt-2 text-sm text-muted-foreground">{biggestDrop ? `${biggestDrop.publico} em relação a ${anterior}.2.` : 'Não há semestre anterior no triênio.'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="h-4 w-4 text-primary" />
              Recorte selecionado
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold text-foreground">{periodo}</div>
            <p className="mt-2 text-sm text-muted-foreground">Informações, gráficos e análise seguem o semestre selecionado.</p>
          </CardContent>
        </Card>
      </div>

      <div className={cn('grid gap-4 grid-cols-1', showSlide(1))}>
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle>{tri.cfg.titulo} · {periodo}</CardTitle><ChartCustomizer ctl={tri} />
          </CardHeader>
          <CardContent className="h-[460px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={trendData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={chartColors.border} strokeDasharray="3 3" />
                <XAxis dataKey="ano" stroke={chartColors.muted} tick={{ fontSize: tri.cfg.fonte }} />
                <YAxis stroke={chartColors.muted} tick={{ fontSize: tri.cfg.fonte }} tickFormatter={(value) => `${value}%`} domain={[0, 100]} />
                <Tooltip formatter={(value: number) => percent(value)} contentStyle={{ background: chartColors.background, borderColor: chartColors.border, color: chartColors.foreground }} />
                {tri.cfg.legenda && <Legend wrapperStyle={{ fontSize: tri.cfg.fonte }} {...legendProps(tri.cfg)} />}
                <Bar dataKey="Alunos presenciais" name={tri.cfg.series['Alunos presenciais'].nome} fill={tri.cfg.series['Alunos presenciais'].cor} radius={[4, 4, 0, 0]}>
                  {tri.cfg.rotulos && <LabelList dataKey="Alunos presenciais" position="top" content={renderBarLabel} />}
                </Bar>
                <Bar dataKey="Alunos EAD" name={tri.cfg.series['Alunos EAD'].nome} fill={tri.cfg.series['Alunos EAD'].cor} radius={[4, 4, 0, 0]}>
                  {tri.cfg.rotulos && <LabelList dataKey="Alunos EAD" position="top" content={renderBarLabel} />}
                </Bar>
                <Bar dataKey="Professores presenciais" name={tri.cfg.series['Professores presenciais'].nome} fill={tri.cfg.series['Professores presenciais'].cor} radius={[4, 4, 0, 0]}>
                  {tri.cfg.rotulos && <LabelList dataKey="Professores presenciais" position="top" content={renderBarLabel} />}
                </Bar>
                <Bar dataKey="Professores EAD" name={tri.cfg.series['Professores EAD'].nome} fill={tri.cfg.series['Professores EAD'].cor} radius={[4, 4, 0, 0]}>
                  {tri.cfg.rotulos && <LabelList dataKey="Professores EAD" position="top" content={renderBarLabel} />}
                </Bar>
                <Bar dataKey="Colaboradores" name={tri.cfg.series['Colaboradores'].nome} fill={tri.cfg.series['Colaboradores'].cor} radius={[4, 4, 0, 0]}>
                  {tri.cfg.rotulos && <LabelList dataKey="Colaboradores" position="top" content={renderBarLabel} />}
                </Bar>
                <Line type="monotone" dataKey="Média" name={tri.cfg.series['Média'].nome} stroke={tri.cfg.series['Média'].cor} strokeWidth={2.5} strokeDasharray="6 4" dot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle>{pub.cfg.titulo} · {semestre || `${ano}.2`}</CardTitle><ChartCustomizer ctl={pub} />
          </CardHeader>
          <CardContent className="h-[420px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={courseChartData} margin={{ top: 24, right: 8, left: 0, bottom: 36 }}>
                <CartesianGrid stroke={chartColors.border} strokeDasharray="3 3" />
                <XAxis dataKey="publico" stroke={chartColors.muted} tick={{ fontSize: pub.cfg.fonte }} angle={-25} textAnchor="end" interval={0} tickFormatter={(v: string) => pub.cfg.series[v]?.nome ?? v} height={62} />
                <YAxis stroke={chartColors.muted} tick={{ fontSize: pub.cfg.fonte }} tickFormatter={(value) => `${value}%`} domain={[0, 100]} />
                <Tooltip formatter={(value: number) => percent(value)} contentStyle={{ background: chartColors.background, borderColor: chartColors.border, color: chartColors.foreground }} />
                <Bar dataKey="participacao" radius={[6, 6, 0, 0]}>
                  {pub.cfg.rotulos && <LabelList dataKey="participacao" position="top" formatter={(value: number) => percent(value)} className="fill-foreground text-xs" />}
                  {courseChartData.map((entry) => (
                    <Cell key={entry.publico} fill={pub.cfg.series[entry.publico]?.cor ?? getPriorityColor(entry.prioridade)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card className={showSlide(2)}>
        <CardHeader>
          <CardTitle>Análise da participação · {periodo}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm leading-6 text-muted-foreground">
          <p>{analise}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-md border border-success/30 bg-success/10 p-4">
              <h3 className="font-semibold text-foreground">Tendências positivas{anterior && ` · ${ano}.2 x ${anterior}.2`}</h3>
              {positivos.length ? <ul>{positivos.map(s => <li key={s.publico}>{s.publico}: {percent(s.valor)} ({pp(s.variacao)}).</li>)}</ul> : <p>Não há crescimento comparável neste recorte.</p>}
            </div>
            <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4">
              <h3 className="font-semibold text-foreground">Pontos de atenção</h3>
              {negativos.length ? <ul>{negativos.map(s => <li key={s.publico}>{s.publico}: {percent(s.valor)} ({pp(s.variacao)}).</li>)}</ul> : <p>Não há queda comparável neste recorte.</p>}
            </div>
          </div>
          <p>Priorize a mobilização dos públicos com menor adesão histórica e confira participantes e público esperado antes de concluir sobre representatividade.</p>
        </CardContent>
      </Card>

      <Card className={showSlide(3)}>
        <CardHeader>
          <CardTitle>Resumo comparativo</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Público</TableHead>
                {!semestre && <><TableHead>2024.2</TableHead><TableHead>2025.2</TableHead></>}
                <TableHead>{semestre || '2026.2'}</TableHead>
                <TableHead>Variação{anterior && ` x ${anterior}.2`}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {segments.map((segment) => {
                const variation = segment.variacao;
                return (
                  <TableRow key={segment.publico}>
                    <TableCell className="font-medium">{segment.publico}</TableCell>
                    {!semestre && <><TableCell>{percent(segment.p2024)}</TableCell><TableCell>{percent(segment.p2025)}</TableCell></>}
                    <TableCell>{percent(segment.valor)}</TableCell>
                    <TableCell className={cn(variation < 0 ? 'text-destructive' : 'text-success')}>{variation === null ? 'Sem comparação' : variation === 0 ? 'Estável' : pp(variation)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className={cn('grid gap-4 lg:grid-cols-3', showSlide(4))}>
        {[1, 2, 3].map((priority) => {
          const config = priorityConfig[priority as Segment['priority']];
          const Icon = config.icon;
          return (
            <Card key={priority} className={cn('border', config.className)}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Icon className="h-4 w-4" />
                  Prioridade {priority} — {config.label}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {segments.filter((segment) => segment.priority === priority).map((segment) => (
                  <div key={segment.publico} className="rounded-md border border-border bg-card p-3 text-card-foreground">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium">{segment.publico}</span>
                      <span className="text-sm font-semibold">{percent(segment.valor)}</span>
                    </div>
                    <Progress value={segment.valor} className="mt-2 h-2" />
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className={cn('space-y-4', showSegments())}>
        {(presenting ? [segments[slide - 5]].filter(Boolean) : segments).map((segment, index) => {
          const variation = segment.variacao;
          return (
            <Card key={segment.publico}>
              <CardHeader>
                <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                  <div>
                    <Badge variant="outline" className="mb-2">{String(index + 2).padStart(2, '0')}</Badge>
                    <CardTitle>{segment.publico}</CardTitle>
                  </div>
                  <Badge className={cn('w-fit', priorityConfig[segment.priority].className)} variant="outline">
                    {priorityConfig[segment.priority].label}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
                <div className="space-y-3">
                  <div className="text-4xl font-semibold text-foreground">{percent(segment.valor)}</div>
                  <div className={cn('text-sm font-medium', variation < 0 ? 'text-destructive' : 'text-success')}>{variation === null ? 'Sem comparação anterior no triênio' : `${variation === 0 ? 'Estável' : pp(variation)} em relação a ${anterior}.2`}</div>
                  <Progress value={segment.valor} className="h-2" />
                  <p className="text-sm text-muted-foreground">Referência histórica: {semestre || `${ano}.2`}</p>
                </div>
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">O que essa história revela?</h3>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{segment.reading}</p>
                  </div>
                  <div className="rounded-md border border-border bg-muted/40 p-4">
                    <h3 className="text-sm font-semibold text-foreground">Mensagem para a Reitoria</h3>
                    <p className="mt-1 text-sm leading-6 text-muted-foreground">{segment.message}</p>
                  </div>
                  {segment.actions && (
                    <div>
                      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <Megaphone className="h-4 w-4 text-primary" />
                        Ações recomendadas
                      </h3>
                      <ul className="mt-2 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                        {segment.actions.map((action) => (
                          <li key={action} className="flex gap-2">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                            {action}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className={showSlide(finalSlide)}>
        <CardHeader><CardTitle>Mensagem final · {periodo}</CardTitle></CardHeader>
        <CardContent className="space-y-4 text-sm leading-6 text-muted-foreground">
          <p>{analise}</p>
          <p>{segments.length ? `O público com menor adesão histórica é ${[...segments].sort((a,b) => a.valor - b.valor)[0].publico}. Recomenda-se comunicação segmentada e apoio das coordenações.` : 'Sem taxas históricas cadastradas para este semestre.'}</p>
          <p>Os resultados da base são filtrados pelo mesmo semestre. Respostas às questões não equivalem ao número de participantes.</p>
        </CardContent>
      </Card>
      {presenting && (
        <div className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-border bg-background/95 p-2 shadow-lg">
          <Button variant="outline" size="icon" onClick={() => goTo(slide - 1)} disabled={slide === 0} aria-label="Retroceder">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-16 text-center text-sm text-muted-foreground">{slide + 1} / {TOTAL_SLIDES}</span>
          <Button variant="outline" size="icon" onClick={() => goTo(slide + 1)} disabled={slide === TOTAL_SLIDES - 1} aria-label="Avançar">
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={exitPresentation}>Sair</Button>
        </div>
      )}
    </section>
  );
};

export default StorytellingParticipacaoSection;