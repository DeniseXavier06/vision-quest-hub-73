import StorytellingBaseResumo from '@/components/StorytellingBaseResumo';
import { ChartCustomizer, legendProps, useChartCustom } from '@/components/ChartCustomizer';
import { useEffect, useState } from 'react';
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

const segments: Segment[] = [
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

const trendData = [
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

const courseChartData = segments.map((segment) => ({
  publico: segment.short,
  participacao: segment.p2026,
  prioridade: segment.priority,
}));

const resolveTokenColor = (token: string) => {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return value ? `hsl(${value})` : 'currentColor';
};

const StorytellingParticipacaoSection = () => {
  const biggestDrop = segments.reduce((lowest, segment) => {
    const variation = segment.p2026 - segment.p2025;
    return variation < lowest.variation ? { segment, variation } : lowest;
  }, { segment: segments[0], variation: segments[0].p2026 - segments[0].p2025 });

  const average2026 = segments.reduce((sum, segment) => sum + segment.p2026, 0) / segments.length;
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
  const pub = useChartCustom('sp-publico-2026', { titulo: 'Participação 2026 por público', legenda: false,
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
      {!presenting && <><StorytellingBaseResumo /><p className="rounded-md border p-3 text-sm text-muted-foreground">As taxas de participação abaixo são a referência histórica já cadastrada, ainda não conferida com a base de participantes e público esperado. Os resultados acima são consultados na base atual.</p></>}
      <div className={cn('flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between', showSlide(0))}>
        <div className="space-y-2">
          <Badge variant="secondary" className="w-fit gap-2">
            <Presentation className="h-3.5 w-3.5" />
            Storytelling da participação
          </Badge>
          <div>
            <h1 className="text-3xl font-semibold leading-tight text-foreground lg:text-4xl">
              Da participação à representatividade: onde estamos na Autoavaliação Institucional 2024–2026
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
              Média 2026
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
            <div className="text-3xl font-semibold text-foreground">{pp(biggestDrop.variation)}</div>
            <p className="mt-2 text-sm text-muted-foreground">{biggestDrop.segment.publico} em relação a 2025.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="h-4 w-4 text-primary" />
              Encerramento
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-semibold text-foreground">20/09 e 30/09</div>
            <p className="mt-2 text-sm text-muted-foreground">Alunos presenciais encerram primeiro; demais públicos seguem até 30/09.</p>
          </CardContent>
        </Card>
      </div>

      <div className={cn('grid gap-4 grid-cols-1', showSlide(1))}>
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle>{tri.cfg.titulo}</CardTitle><ChartCustomizer ctl={tri} />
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
            <CardTitle>{pub.cfg.titulo}</CardTitle><ChartCustomizer ctl={pub} />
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
          <CardTitle>Análise do triênio 2024–2026</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm leading-6 text-muted-foreground">
          <p>
            No triênio 2024–2026, a participação na Autoavaliação Institucional evoluiu de forma heterogênea entre os públicos. A média geral passou de 69,45% em 2024 para 74,66% em 2025 e alcançou 76,99% em 2026 — um avanço líquido de cerca de 7,5 pontos percentuais no período, com o melhor resultado do triênio no encerramento da avaliação.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-md border border-success/30 bg-success/10 p-4">
              <h3 className="flex items-center gap-2 font-semibold text-foreground">
                <TrendingUp className="h-4 w-4 text-success" />
                Tendências positivas
              </h3>
              <ul className="mt-2 space-y-1.5">
                <li><strong className="text-foreground">Alunos presenciais</strong>: crescimento contínuo (72,97% → 79,77%), maior taxa do triênio entre discentes.</li>
                <li><strong className="text-foreground">Professores presenciais</strong>: salto expressivo (67,92% → 95,28%), o maior avanço absoluto (+27,36 p.p.).</li>
                <li><strong className="text-foreground">Coordenadores EAD e presenciais</strong>: adesão integral em 2026 (100% nos dois públicos).</li>
                <li><strong className="text-foreground">Colaboradores</strong>: forte elevação (72,48% → 97,95%), maior taxa entre todos os públicos em 2026.</li>
              </ul>
            </div>
            <div className="rounded-md border border-destructive/30 bg-destructive/10 p-4">
              <h3 className="flex items-center gap-2 font-semibold text-foreground">
                <TrendingDown className="h-4 w-4 text-destructive" />
                Pontos de atenção
              </h3>
              <ul className="mt-2 space-y-1.5">
                <li><strong className="text-foreground">Alunos EAD</strong>: queda acentuada no triênio (33,88% → 21,72%), apesar da leve recuperação em 2026; segue o maior desafio (–12,16 p.p.).</li>
                <li><strong className="text-foreground">Professores EAD</strong>: recuo de 100% para 90,24% (–9,76 p.p.), ainda exigindo mobilização específica.</li>
              </ul>
            </div>
          </div>
          <div className="rounded-md border border-border bg-muted/40 p-4">
            <h3 className="font-semibold text-foreground">Leitura consolidada</h3>
            <p className="mt-1">
              O triênio demonstra amadurecimento da cultura de avaliação nos públicos presenciais e entre colaboradores, com seis dos sete segmentos acima de 79% em 2026. Contudo, a modalidade EAD — especialmente os alunos — concentra o principal risco à representatividade dos resultados. A estabilização da média geral em 2026 indica que novos patamares de participação dependerão de estratégias diferenciadas para a EAD, enquanto a manutenção dos avanços presenciais já é uma conquista consolidada.
            </p>
          </div>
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
                <TableHead>2024</TableHead>
                <TableHead>2025</TableHead>
                <TableHead>2026</TableHead>
                <TableHead>Variação 2026 x 2025</TableHead>
                <TableHead>Prazo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {segments.map((segment) => {
                const variation = segment.p2026 - segment.p2025;
                return (
                  <TableRow key={segment.publico}>
                    <TableCell className="font-medium">{segment.publico}</TableCell>
                    <TableCell>{percent(segment.p2024)}</TableCell>
                    <TableCell>{percent(segment.p2025)}</TableCell>
                    <TableCell>{percent(segment.p2026)}</TableCell>
                    <TableCell className={cn(variation < 0 ? 'text-destructive' : 'text-success')}>{variation === 0 ? 'Estável' : pp(variation)}</TableCell>
                    <TableCell>{segment.deadline}</TableCell>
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
                      <span className="text-sm font-semibold">{percent(segment.p2026)}</span>
                    </div>
                    <Progress value={segment.p2026} className="mt-2 h-2" />
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className={cn('space-y-4', showSegments())}>
        {(presenting ? [segments[slide - 5]].filter(Boolean) : segments).map((segment, index) => {
          const variation = segment.p2026 - segment.p2025;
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
                  <div className="text-4xl font-semibold text-foreground">{percent(segment.p2026)}</div>
                  <div className={cn('text-sm font-medium', variation < 0 ? 'text-destructive' : 'text-success')}>{variation === 0 ? 'Estável em relação a 2025' : `${pp(variation)} em relação a 2025`}</div>
                  <Progress value={segment.p2026} className="h-2" />
                  <p className="text-sm text-muted-foreground">Encerramento da avaliação: {segment.deadline}</p>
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

      <div className={cn('grid gap-4 lg:grid-cols-[0.9fr_1.1fr]', showSlide(finalSlide))}>
        <Card>
          <CardHeader>
            <CardTitle>Prazos e orientação</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                ['Alunos presenciais', '20/09', 'Intensificar a mobilização imediatamente'],
                ['Alunos EAD', '30/09', 'Prioridade máxima de comunicação'],
                ['Colaboradores', '30/09', 'Reforçar comunicação das lideranças'],
                ['Coordenadores', '30/09', 'Utilizar o segmento como agente mobilizador'],
                ['Professores', '30/09', 'Solicitar apoio das coordenações e gestores'],
              ].map(([publico, prazo, orientacao]) => (
                <div key={publico} className="grid gap-2 rounded-md border border-border p-3 sm:grid-cols-[1fr_auto_1.3fr] sm:items-center">
                  <span className="font-medium text-foreground">{publico}</span>
                  <Badge variant="secondary" className="w-fit">{prazo}</Badge>
                  <span className="text-sm text-muted-foreground">{orientacao}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Mensagem final</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-6 text-muted-foreground">
            <p>
              A participação na Autoavaliação Institucional de 2026 apresenta resultados elevados na maioria dos públicos, com crescimento entre alunos e professores presenciais e coordenadores presenciais. Os coordenadores EAD mantêm adesão integral, enquanto os colaboradores permanecem próximos ao patamar de 2025. O principal ponto de atenção continua sendo a participação dos alunos EAD.
            </p>
            <div className="rounded-md border border-primary/30 bg-primary/10 p-4 text-primary">
              <h3 className="font-semibold">Frase-síntese</h3>
              <p className="mt-1">
                Em 2026, a mobilização alcançou ou superou 79% em seis dos sete públicos, mas a baixa adesão dos alunos EAD ainda compromete sua representatividade.
              </p>
            </div>
            <div className="rounded-md border border-border bg-muted/40 p-4">
              <h3 className="font-semibold text-foreground">Recomendação para a versão final</h3>
              <p className="mt-1">
                Acrescentar o quantitativo real com avaliados, público esperado e participação para cada ano, reforçando a leitura da taxa de adesão e do número absoluto de pessoas alcançadas.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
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