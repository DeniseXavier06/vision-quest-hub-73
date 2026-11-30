import { useState, useMemo, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SearchableSelect } from '@/components/ui/searchable-select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
  PieChart, Pie, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  LineChart, Line, Legend, ComposedChart,
} from 'recharts';
import { Upload, FileSpreadsheet, BarChart3, PieChartIcon, Search, ChevronLeft, ChevronRight, Database, BookOpen, Layers, Calendar, History, Trash2, Eye, Users, Settings2, Minus, Plus } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useSortable } from '@/hooks/use-sortable';
import { SortableTableHead } from '@/components/ui/sortable-table-head';
import { useColumnOrder, type ColumnDef } from '@/hooks/use-column-order';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import { SugestoesDiscentes } from '@/components/SugestoesDiscentes';
import { conceito as conceitoCPA, mediaQuestoes, percFavoravel, totalRespostas } from '@/lib/medidas';
import DocentesSection from '@/components/DocentesSection';
import StorytellingDiscentesSection from '@/components/StorytellingDiscentesSection';
import SugestoesImportacao from '@/components/SugestoesImportacao';
import { ehPlanilhaSugestoes, lerArquivoSugestoes } from '@/lib/importar-sugestoes';

export interface ResultadoRow {
  semestre: string;
  nivel: string;
  curso: string;
  dimensao: string;
  area: string;
  textoQuestao: string;
  excelente: number;
  bom: number;
  atendeParcialmente: number;
  regular: number;
  muitoRuim: number;
  naoSeAplica: number;
  total: number;
  media: number;
  conceito: string;
  tipoAvaliacao: string;
}

interface Importacao {
  id: string;
  periodo: string;
  perfil: string;
  nome_arquivo: string;
  total_registros: number;
  observacoes: string | null;
  created_at: string;
}

const chartColors = [
  'hsl(214, 60%, 35%)', 'hsl(200, 65%, 45%)', 'hsl(152, 60%, 40%)',
  'hsl(38, 92%, 50%)', 'hsl(280, 50%, 50%)', 'hsl(340, 60%, 50%)',
  'hsl(170, 50%, 40%)', 'hsl(25, 70%, 50%)', 'hsl(300, 40%, 45%)', 'hsl(60, 60%, 40%)',
];
const pieColors = ['#1e3a5f', '#2d8a9e', '#5cbdb9', '#e8b84a', '#c45c7c', '#6c5ce7', '#4a6741', '#cd7f32', '#8b6f5e', '#574b90'];

// Cores padronizadas por conceito (conforme referência CPA)
const CONCEITO_COLORS: Record<string, string> = {
  'E': '#34a853',       // Excelente - verde
  'EXCELENTE': '#34a853',
  'B': '#4285f4',       // Bom - azul
  'BOM': '#4285f4',
  'AP': '#fbbc04',      // Atende Parcialmente - amarelo
  'ATENDE PARCIALMENTE': '#fbbc04',
  'RE': '#ea4335',      // Regular - vermelho/laranja
  'REGULAR': '#ea4335',
  'MR': '#c5221f',      // Muito Ruim - vermelho escuro
  'MUITO RUIM': '#c5221f',
  'MUITO_RUIM': '#c5221f',
  '--': '#1a237e',      // Não se aplica - azul escuro
};

const RESPOSTA_COLORS: Record<string, string> = {
  'Excelente': '#34a853',
  'Bom': '#4285f4',
  'Regular': '#ea4335',
  'Atende Parc.': '#fbbc04',
  'Muito Ruim': '#c5221f',
};

function getConceptColor(name: string): string {
  return CONCEITO_COLORS[name] || CONCEITO_COLORS[name.toUpperCase()] || pieColors[0];
}

// Cor da média conforme legenda CPA:
// Excelente 4.7-5.0 | Bom 4.1-4.6 | Atende Parcialmente 3.1-4.0 | Regular 2.2-3.0 | Muito Ruim <2.2
function getMediaColor(media: number): string {
  if (!media || media <= 0) return CONCEITO_COLORS['--'];
  if (media >= 4.7) return CONCEITO_COLORS['EXCELENTE'];
  if (media >= 4.1) return CONCEITO_COLORS['BOM'];
  if (media >= 3.1) return CONCEITO_COLORS['ATENDE PARCIALMENTE'];
  if (media >= 2.2) return CONCEITO_COLORS['REGULAR'];
  return CONCEITO_COLORS['MUITO RUIM'];
}

// Custom label renderer for bars showing value
const renderBarLabel = (props: any) => {
  const { x, y, width, height, value } = props;
  if (width < 20 && height < 15) return null;
  return (
    <text x={x + width / 2} y={y + height / 2} fill="#fff" textAnchor="middle" dominantBaseline="middle" fontSize={10} fontWeight={600}>
      {typeof value === 'number' ? (value % 1 === 0 ? value : value.toFixed(2)) : value}
    </text>
  );
};

const renderHBarLabel = (props: any) => {
  const { x, y, width, height, value } = props;
  if (width < 25) return null;
  return (
    <text x={x + width - 4} y={y + height / 2} fill="#fff" textAnchor="end" dominantBaseline="middle" fontSize={10} fontWeight={600}>
      {typeof value === 'number' ? (value % 1 === 0 ? value : value.toFixed(2)) : value}
    </text>
  );
};

// ─── Chart font size control ───
const FONT_SIZE_KEY = 'chart-font-sizes';
const DEFAULT_FONT_SIZE = 11;

function loadChartFontSizes(): Record<string, number> {
  try {
    const saved = localStorage.getItem(FONT_SIZE_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch { return {}; }
}

function ChartFontControl({ chartId, sizes, onChange }: { chartId: string; sizes: Record<string, number>; onChange: (id: string, size: number) => void }) {
  const size = sizes[chartId] || DEFAULT_FONT_SIZE;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="h-6 w-6 ml-auto flex-shrink-0" title="Tamanho da fonte">
          <Settings2 className="w-3.5 h-3.5 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-3" align="end">
        <p className="text-xs font-medium mb-2">Tamanho da fonte</p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => onChange(chartId, Math.max(7, size - 1))} disabled={size <= 7}>
            <Minus className="w-3 h-3" />
          </Button>
          <span className="text-sm font-mono w-8 text-center">{size}</span>
          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => onChange(chartId, Math.min(20, size + 1))} disabled={size >= 20}>
            <Plus className="w-3 h-3" />
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function parseNum(val: unknown): number {
  if (val == null || val === '') return 0;
  const n = Number(val);
  return isNaN(n) ? 0 : n;
}

function parseRow(row: Record<string, unknown>, tipoAvaliacao: string, fallbackSemestre = ''): ResultadoRow {
  return {
    semestre: String(row['SEMESTRE_LETIVO'] ?? row['SEMESTRE'] ?? '').trim() || fallbackSemestre,
    nivel: String(row['NIVEL'] ?? row['NÍVEL'] ?? '').trim() || tipoAvaliacao,
    curso: String(row['NOME_CURSO'] ?? row['NOME_SECAO'] ?? ''),
    dimensao: String(row['DIMENSAO'] ?? ''),
    area: String(row['AREA'] ?? row['EIXO'] ?? row['NOME_SECAO'] ?? ''),
    textoQuestao: String(row['TEXTO_QUESTAO'] ?? ''),
    excelente: parseNum(row['EXCELENTE']),
    bom: parseNum(row['BOM']),
    atendeParcialmente: parseNum(row['ATENDE_PARCIALMENTE']),
    regular: parseNum(row['REGULAR']),
    muitoRuim: parseNum(row['MUITO_RUIM_PÉSSIMO'] ?? row['MUITO_RUIM_PESSIMO'] ?? row['MUITO_RUIM']),
    naoSeAplica: parseNum(row['NÃO_SE_APLICA'] ?? row['NAO_SE_APLICA']),
    total: parseNum(row['TOTAL']),
    media: parseNum(row['MEDIA']),
    conceito: String(row['CONCEITO'] ?? ''),
    tipoAvaliacao,
  };
}

const PAGE_SIZE = 200;

const ResultadosSection = () => {
  const [data, setData] = useState<ResultadoRow[]>([]);
  const [grupo, setGrupo] = useState<'discdoc' | 'colaborador' | 'coordenador' | 'docentes'>('discdoc');
  const [importacoes, setImportacoes] = useState<Importacao[]>([]);
  const [filterSemestre, setFilterSemestre] = useState('all');
  const [filterNivel, setFilterNivel] = useState('all');
  const [filterCurso, setFilterCurso] = useState('all');
  const [filterDimensao, setFilterDimensao] = useState('all');
  const [filterArea, setFilterArea] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const [importing, setImporting] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [showHistoryDialog, setShowHistoryDialog] = useState(false);
  const [importPeriodo, setImportPeriodo] = useState('');
  const [importPerfil, setImportPerfil] = useState('');
  const [importObservacoes, setImportObservacoes] = useState('');
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [arquivoSugestoes, setArquivoSugestoes] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [chartFontSizes, setChartFontSizes] = useState<Record<string, number>>(loadChartFontSizes);

  const updateFontSize = useCallback((chartId: string, size: number) => {
    setChartFontSizes(prev => {
      const next = { ...prev, [chartId]: size };
      localStorage.setItem(FONT_SIZE_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const fs = (chartId: string) => chartFontSizes[chartId] || DEFAULT_FONT_SIZE;

  const fetchData = useCallback(async () => {
    setLoading(true);
    const COLS = 'semestre,nivel,curso,dimensao,area,texto_questao,excelente,bom,atende_parcialmente,regular,muito_ruim,nao_se_aplica,total,media,conceito,tipo_avaliacao,created_at';
    // Discentes/Docentes carregam um resumo próprio; aqui só Colaborador e Coordenador.
    const FILTRO = 'nivel.ilike.%colabora%,nivel.ilike.%coordena%,tipo_avaliacao.ilike.%colabora%,tipo_avaliacao.ilike.%coordena%';
    const PAGE = 1000;
    const { count } = await supabase.from('resultados').select('id', { count: 'exact', head: true }).or(FILTRO);
    const paginas = Math.ceil((count || 0) / PAGE);
    const allRows: any[] = [];
    for (let i = 0; i < paginas; i += 8) {
      const lote = await Promise.all(Array.from({ length: Math.min(8, paginas - i) }, (_, j) =>
        supabase.from('resultados').select(COLS).or(FILTRO).order('id').range((i + j) * PAGE, (i + j + 1) * PAGE - 1)));
      lote.forEach(({ data: rows, error }) => { if (error) console.error('Fetch error:', error); else allRows.push(...(rows || [])); });
    }
    allRows.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    setData(allRows.map((r: any) => ({
      semestre: r.semestre,
      nivel: r.nivel,
      curso: r.curso,
      dimensao: r.dimensao,
      area: r.area,
      textoQuestao: r.texto_questao,
      excelente: r.excelente,
      bom: r.bom,
      atendeParcialmente: r.atende_parcialmente,
      regular: r.regular,
      muitoRuim: r.muito_ruim,
      naoSeAplica: r.nao_se_aplica,
      total: r.total,
      media: Number(r.media),
      conceito: r.conceito,
      tipoAvaliacao: r.tipo_avaliacao,
    })));
    setLoading(false);
  }, []);

  const fetchImportacoes = useCallback(async () => {
    const { data } = await supabase.from('importacoes').select('*').eq('tipo', 'avaliacoes').order('created_at', { ascending: false });
    if (data) setImportacoes(data as Importacao[]);
  }, []);

  useEffect(() => { fetchData(); fetchImportacoes(); }, [fetchData, fetchImportacoes]);

  const resetImportState = () => {
    setShowImportDialog(false);
    setPendingFiles([]);
    setImportPeriodo('');
    setImportPerfil('');
    setImportObservacoes('');
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    try {
      const tipos = await Promise.all(files.map(async file => {
        const parsed = await lerArquivoSugestoes(file);
        return ehPlanilhaSugestoes(file.name, parsed.columns);
      }));
      if (tipos.some(Boolean)) {
        if (files.length !== 1) {
          toast.error('Envie cada arquivo de sugestões separadamente, sem misturar com avaliações.');
          return;
        }
        setArquivoSugestoes(files[0]);
        return;
      }
    } catch {
      toast.error('Não foi possível ler o arquivo.');
      return;
    }
    setPendingFiles(files);
    const name = files[0].name.toUpperCase();
    if (name.includes('ALUNO')) setImportPerfil('Alunos');
    else if (name.includes('PROFESSOR')) setImportPerfil('Professores');
    else if (name.includes('COORDENADOR')) setImportPerfil('Coordenadores');
    else if (name.includes('COLABORADOR')) setImportPerfil('Colaboradores');
    else setImportPerfil('Geral');
    setShowImportDialog(true);
  };

  const handleImportConfirm = async () => {
    if (pendingFiles.length === 0 || !importPeriodo || !importPerfil) {
      toast.error('Preencha o período e o perfil');
      return;
    }
    setImporting(true);
    try {
      // Revalida todos os arquivos antes de gravar qualquer histórico ou resultado.
      for (const file of pendingFiles) {
        const parsed = await lerArquivoSugestoes(file);
        if (ehPlanilhaSugestoes(file.name, parsed.columns)) {
          throw new Error('Este arquivo contém sugestões. Use Importações → Importar Sugestões.');
        }
      }
      for (const file of pendingFiles) {
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
        const allRows = json.map((row) => parseRow(row, importPerfil, importPeriodo.trim()));

        if (allRows.length === 0) {
          toast.error(`O arquivo "${file.name}" não possui linhas válidas para importar`);
          continue;
        }

        const { data: imp, error: impErr } = await supabase.from('importacoes').insert({
          periodo: importPeriodo,
          perfil: importPerfil,
          nome_arquivo: file.name,
          total_registros: allRows.length,
          observacoes: importObservacoes || '',
        }).select().single();

        if (impErr || !imp) {
          throw impErr ?? new Error('Erro ao registrar importação');
        }

        const BATCH = 500;
        for (let i = 0; i < allRows.length; i += BATCH) {
          const batch = allRows.slice(i, i + BATCH).map((r) => ({
            importacao_id: imp.id,
            semestre: r.semestre,
            nivel: r.nivel,
            curso: r.curso,
            dimensao: r.dimensao,
            area: r.area,
            texto_questao: r.textoQuestao,
            excelente: r.excelente,
            bom: r.bom,
            atende_parcialmente: r.atendeParcialmente,
            regular: r.regular,
            muito_ruim: r.muitoRuim,
            nao_se_aplica: r.naoSeAplica,
            total: r.total,
            media: r.media,
            conceito: r.conceito,
            tipo_avaliacao: r.tipoAvaliacao,
          }));
          const { error } = await supabase.from('resultados').insert(batch);
          if (error) throw error;
        }

        toast.success(`${allRows.length} registros de "${file.name}" importados!`);
      }

      resetImportState();
      await Promise.all([fetchData(), fetchImportacoes()]);
    } catch (err) {
      console.error('Erro ao importar resultados:', err);
      toast.error(err instanceof Error ? err.message : 'Erro ao importar');
    } finally {
      setImporting(false);
    }
  };

  const handleDeleteImport = async (imp: Importacao) => {
    if (!confirm(`Excluir importação "${imp.nome_arquivo}" e todos os ${imp.total_registros} registros?`)) return;
    // Delete resultados first, then importacao
    const { error: resErr } = await supabase.from('resultados').delete().eq('importacao_id', imp.id);
    if (resErr) { console.error('Erro ao excluir resultados:', resErr); toast.error('Erro ao excluir resultados'); return; }
    const { error } = await supabase.from('importacoes').delete().eq('id', imp.id);
    if (error) { toast.error('Erro ao excluir importação'); return; }
    toast.success('Importação excluída');
    fetchData();
    fetchImportacoes();
  };

  // Escopo por submenu (nível): Discentes/Docentes, Colaborador, Coordenador
  const scopedData = useMemo(() => {
    return data.filter((r) => {
      // Linhas sem avaliação (inclusive sugestões importadas no fluxo errado) não formam médias.
      if (r.media <= 0 && r.total <= 0) return false;
      const t = (r.tipoAvaliacao || '').toLowerCase();
      const n = (r.nivel || '').toLowerCase();
      const isColab = t.includes('colabora') || n.includes('colabora');
      const isCoord = t.includes('coordena') || n.includes('coordena');
      if (grupo === 'colaborador') return isColab;
      if (grupo === 'coordenador') return isCoord;
      return !isColab && !isCoord;
    });
  }, [data, grupo]);

  // Filter options
  const filterOptions = useMemo(() => {
    const semestres = [...new Set(scopedData.map((r) => r.semestre).filter(Boolean))].sort();
    const niveis = [...new Set(scopedData.map((r) => r.nivel).filter(Boolean))].sort();
    const cursos = [...new Set(scopedData.map((r) => r.curso).filter(Boolean))].sort();
    const dimensoes = [...new Set(scopedData.map((r) => r.dimensao).filter(Boolean))].sort();
    const areas = [...new Set(scopedData.map((r) => r.area).filter(Boolean))].sort();
    return { semestres, niveis, cursos, dimensoes, areas };
  }, [scopedData]);

  const filtered = useMemo(() => {
    return scopedData.filter((r) => {
      if (filterSemestre !== 'all' && r.semestre !== filterSemestre) return false;
      if (filterNivel !== 'all' && r.nivel !== filterNivel) return false;
      if (filterCurso !== 'all' && r.curso !== filterCurso) return false;
      if (filterDimensao !== 'all' && r.dimensao !== filterDimensao) return false;
      if (filterArea !== 'all' && r.area !== filterArea) return false;
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        if (!r.textoQuestao.toLowerCase().includes(term) && !r.curso.toLowerCase().includes(term) && !r.dimensao.toLowerCase().includes(term) && !r.area.toLowerCase().includes(term)) return false;
      }
      return true;
    });
  }, [scopedData, filterSemestre, filterNivel, filterCurso, filterDimensao, filterArea, searchTerm]);

  const stats = useMemo(() => ({
    total: filtered.length,
    cursos: new Set(filtered.map((r) => r.curso).filter(Boolean)).size,
    dimensoes: new Set(filtered.map((r) => r.dimensao).filter(Boolean)).size,
    semestres: new Set(filtered.map((r) => r.semestre).filter(Boolean)).size,
  }), [filtered]);

  const chartByCurso = useMemo(() => {
    // Cálculo hierárquico (Power BI):
    // 1) Média da Área = AVG(media das questões da área), incluindo médias 0
    // 2) Média do Curso = SOMA(médias das áreas) / CONTAGEM(áreas)
    type AreaAcc = { soma: number; n: number };
    const cursoMap = new Map<string, {
      count: number;
      areas: Map<string, AreaAcc>;
    }>();

    filtered.forEach((r) => {
      if (!r.curso) return;
      const c = cursoMap.get(r.curso) || { count: 0, areas: new Map() };
      c.count += 1;
      const m = Number(r.media);
      if (!isNaN(m) && r.area) {
        const areaAcc = c.areas.get(r.area) || { soma: 0, n: 0 };
        areaAcc.soma += m;
        areaAcc.n += 1;
        c.areas.set(r.area, areaAcc);
      }
      cursoMap.set(r.curso, c);
    });

    return [...cursoMap.entries()]
      .map(([name, v]) => {
        let somaAreas = 0;
        let nAreas = 0;
        v.areas.forEach((a) => {
          if (a.n > 0) { somaAreas += a.soma / a.n; nAreas += 1; }
        });
        const media = nAreas > 0 ? Number((somaAreas / nAreas).toFixed(2)) : 0;
        return {
          name: name.length > 20 ? name.substring(0, 20) + '…' : name,
          fullName: name,
          registros: v.count,
          media,
        };
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt-BR'));
  }, [filtered]);

  // ---- Análise baseada em CONCEITOS (Excelente, Bom, Atende Parcialmente) por questão ----
  // Acumulador de conceitos por questão
  type ConcAcc = {
    exc: number; bom: number; ap: number; reg: number; mr: number;
    somaMedia: number; nMedia: number;
  };
  const newConcAcc = (): ConcAcc => ({ exc: 0, bom: 0, ap: 0, reg: 0, mr: 0, somaMedia: 0, nMedia: 0 });
  const addRowToAcc = (acc: ConcAcc, r: ResultadoRow) => {
    acc.exc += Number(r.excelente) || 0;
    acc.bom += Number(r.bom) || 0;
    acc.ap += Number(r.atendeParcialmente) || 0;
    acc.reg += Number(r.regular) || 0;
    acc.mr += Number(r.muitoRuim) || 0;
    const m = Number(r.media);
    if (!isNaN(m) && m > 0) { acc.somaMedia += m; acc.nMedia += 1; }
  };
  const summarize = (acc: ConcAcc) => {
    const total = acc.exc + acc.bom + acc.ap + acc.reg + acc.mr;
    const pct = (n: number) => (total > 0 ? (n / total) * 100 : 0);
    return {
      total,
      media: acc.nMedia > 0 ? acc.somaMedia / acc.nMedia : 0,
      pctExc: pct(acc.exc), pctBom: pct(acc.bom), pctAp: pct(acc.ap),
      pctReg: pct(acc.reg), pctMr: pct(acc.mr),
      pctPositivo: pct(acc.exc + acc.bom),
      pctCritico: pct(acc.reg + acc.mr),
    };
  };

  // Para cada grupo (curso/dimensão/área), guardamos lista de questões com seus conceitos
  type ItemQ = { nome: string } & ReturnType<typeof summarize>;

  const buildAnalise = <K extends string>(
    groupKey: (r: ResultadoRow) => string | null,
    itemKey: (r: ResultadoRow) => string | null,
    groupLabel: K,
  ) => {
    const map = new Map<string, Map<string, ConcAcc>>();
    filtered.forEach((r) => {
      const g = groupKey(r); const i = itemKey(r);
      if (!g || !i) return;
      const items = map.get(g) || new Map<string, ConcAcc>();
      const acc = items.get(i) || newConcAcc();
      addRowToAcc(acc, r);
      items.set(i, acc);
      map.set(g, items);
    });

    return [...map.entries()].map(([grupo, items]) => {
      const list: ItemQ[] = [...items.entries()]
        .map(([nome, acc]) => ({ nome, ...summarize(acc) }))
        .filter((q) => q.total > 0);

      // Agregado do grupo (soma todos os conceitos)
      const groupAcc = newConcAcc();
      [...items.values()].forEach((a) => {
        groupAcc.exc += a.exc; groupAcc.bom += a.bom; groupAcc.ap += a.ap;
        groupAcc.reg += a.reg; groupAcc.mr += a.mr;
        groupAcc.somaMedia += a.somaMedia; groupAcc.nMedia += a.nMedia;
      });
      const resumo = summarize(groupAcc);

      // Pontos de destaque: questões com alto % de Excelente+Bom (≥ 60%)
      const fortes = [...list]
        .filter((q) => q.pctPositivo >= 60)
        .sort((a, b) => b.pctPositivo - a.pctPositivo)
        .slice(0, 3);

      // Pontos de atenção: questões com % significativo de Atende Parcialmente (≥ 25%)
      // ou com % crítico (Reg+MR) ≥ 15%. Ordena pelas mais problemáticas.
      const atencao = [...list]
        .filter((q) => q.pctAp >= 25 || q.pctCritico >= 15)
        .sort((a, b) => (b.pctAp + b.pctCritico) - (a.pctAp + a.pctCritico))
        .slice(0, 3);

      return { grupo, groupLabel, resumo, list, fortes, atencao };
    });
  };

  const buildAcoes = (
    fortes: ItemQ[],
    atencao: ItemQ[],
    resumo: ReturnType<typeof summarize>,
    contexto: string,
    truncar = 80,
  ) => {
    const acoes: string[] = [];
    const trunc = (s: string) => (s.length > truncar ? s.substring(0, truncar) + '…' : s);
    // Propostas para itens em "Atende Parcialmente"
    atencao.forEach((q) => {
      if (q.pctAp >= 25) {
        acoes.push(
          `Propor melhorias para "${trunc(q.nome)}" — ${q.pctAp.toFixed(0)}% atende parcialmente; revisar processos e capacitar equipe`,
        );
      } else if (q.pctCritico >= 15) {
        acoes.push(
          `Plano de ação imediato para "${trunc(q.nome)}" — ${q.pctCritico.toFixed(0)}% avaliações negativas (Regular/Muito Ruim)`,
        );
      }
    });
    // Manutenção / disseminação para itens fortes
    if (fortes.length > 0) {
      const nomes = fortes.map((f) => `"${trunc(f.nome)}"`).slice(0, 2).join(', ');
      acoes.push(`Manter e disseminar boas práticas dos destaques (Excelente/Bom): ${nomes}`);
    }
    // Recomendação geral pelo perfil de conceitos
    if (resumo.pctPositivo >= 70) {
      acoes.push(`Reforçar a cultura de excelência em ${contexto} (${resumo.pctPositivo.toFixed(0)}% Excelente+Bom)`);
    } else if (resumo.pctAp >= 30) {
      acoes.push(`Estabelecer plano de evolução em ${contexto} — ${resumo.pctAp.toFixed(0)}% das respostas estão em "Atende Parcialmente"`);
    } else if (resumo.pctCritico >= 20) {
      acoes.push(`Revisão estratégica em ${contexto} — ${resumo.pctCritico.toFixed(0)}% de avaliações críticas`);
    }
    if (acoes.length === 0) acoes.push('Manter o padrão atual e monitorar indicadores periodicamente');
    return acoes;
  };

  const analiseCursos = useMemo(() => {
    return buildAnalise((r) => r.curso, (r) => r.textoQuestao, 'curso')
      .map(({ grupo, resumo, fortes, atencao }) => ({
        curso: grupo,
        mediaGeral: resumo.media,
        resumo,
        fortes,
        atencao,
        acoes: buildAcoes(fortes, atencao, resumo, `no curso "${grupo}"`),
      }))
      .sort((a, b) => a.curso.localeCompare(b.curso, 'pt-BR'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered]);

  const analiseDimensoes = useMemo(() => {
    return buildAnalise((r) => r.dimensao, (r) => r.textoQuestao, 'dimensao')
      .map(({ grupo, resumo, fortes, atencao }) => ({
        dimensao: grupo,
        mediaGeral: resumo.media,
        resumo,
        fortes,
        atencao,
        acoes: buildAcoes(fortes, atencao, resumo, `na dimensão "${grupo}"`),
      }))
      .sort((a, b) => a.dimensao.localeCompare(b.dimensao, 'pt-BR'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered]);

  const analiseAreas = useMemo(() => {
    return buildAnalise((r) => r.area, (r) => r.textoQuestao, 'area')
      .map(({ grupo, resumo, fortes, atencao }) => ({
        area: grupo,
        mediaGeral: resumo.media,
        resumo,
        fortes,
        atencao,
        acoes: buildAcoes(fortes, atencao, resumo, `na área "${grupo}"`, 90),
      }))
      .sort((a, b) => a.area.localeCompare(b.area, 'pt-BR'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered]);

  const pieConceito = useMemo(() => {
    const map = new Map<string, number>();
    filtered.forEach((r) => { if (r.conceito) map.set(r.conceito, (map.get(r.conceito) || 0) + 1); });
    return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, fullName: name, value }));
  }, [filtered]);

  const handleCursoBarClick = useCallback((data: any) => {
    if (data?.fullName) { setFilterCurso(data.fullName); setPage(0); }
  }, []);

  const mediaPorDimensao = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    filtered.forEach((r) => {
      if (r.dimensao && r.media > 0) {
        const e = map.get(r.dimensao) || { sum: 0, count: 0 };
        e.sum += r.media; e.count += 1; map.set(r.dimensao, e);
      }
    });
    return [...map.entries()]
      .map(([name, { sum, count }]) => ({ name: name.length > 20 ? name.substring(0, 20) + '…' : name, fullName: name, media: Number((sum / count).toFixed(2)) }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt-BR'));
  }, [filtered]);

  const desempenhoDimensao = useMemo(() => {
    const map = new Map<string, number>();
    filtered.forEach((r) => { if (r.dimensao) map.set(r.dimensao, (map.get(r.dimensao) || 0) + 1); });
    return [...map.entries()].map(([name, count]) => ({ name: name.length > 20 ? name.substring(0, 20) + '…' : name, fullName: name, registros: count }));
  }, [filtered]);

  const desempenhoArea = useMemo(() => {
    // Média da Área = AVG(media das questões da área), incluindo médias 0
    const map = new Map<string, { sum: number; count: number }>();
    filtered.forEach((r) => {
      if (!r.area) return;
      const m = Number(r.media);
      if (isNaN(m)) return;
      const e = map.get(r.area) || { sum: 0, count: 0 };
      e.sum += m; e.count += 1; map.set(r.area, e);
    });
    return [...map.entries()]
      .map(([name, { sum, count }]) => ({
        name: name.length > 20 ? name.substring(0, 20) + '…' : name,
        fullName: name,
        media: count > 0 ? Number((sum / count).toFixed(2)) : 0,
      }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName, 'pt-BR'));
  }, [filtered]);

  const handleDimensaoBarClick = useCallback((data: any) => {
    if (data?.fullName) { setFilterDimensao(data.fullName); setPage(0); }
  }, []);

  const handleAreaBarClick = useCallback((data: any) => {
    if (data?.fullName) { setFilterArea(data.fullName); setPage(0); }
  }, []);

  const handleAreaChartDoubleClick = useCallback(() => {
    setFilterArea('all'); setPage(0);
  }, []);

  const handleCursoChartDoubleClick = useCallback(() => {
    setFilterCurso('all'); setPage(0);
  }, []);

  const handleDimensaoChartDoubleClick = useCallback(() => {
    setFilterDimensao('all'); setPage(0);
  }, []);

  // === Colaboradores-specific charts ===
  const colabData = useMemo(() => filtered, [filtered]);
  const colabPorSemestre = useMemo(() => {
    const grupos = new Map<string, ResultadoRow[]>();
    colabData.forEach((r) => {
      if (!r.semestre) return;
      const linhas = grupos.get(r.semestre) ?? [];
      linhas.push(r);
      grupos.set(r.semestre, linhas);
    });
    return [...grupos.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([semestre, linhas]) => {
        const media = mediaQuestoes(linhas);
        return { semestre, media, conceito: conceitoCPA(media), favoravel: percFavoravel(linhas), respostas: totalRespostas(linhas) };
      });
  }, [colabData]);

  const colabMediaDimensao = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    colabData.forEach(r => {
      if (r.dimensao && r.media > 0) {
        const e = map.get(r.dimensao) || { sum: 0, count: 0 };
        e.sum += r.media; e.count += 1; map.set(r.dimensao, e);
      }
    });
    return [...map.entries()].map(([name, { sum, count }]) => ({
      name: name.length > 25 ? name.substring(0, 25) + '…' : name,
      media: Number((sum / count).toFixed(2)),
    })).sort((a, b) => b.media - a.media);
  }, [colabData]);

  const colabConceitos = useMemo(() => {
    const map = new Map<string, number>();
    colabData.forEach(r => { if (r.conceito) map.set(r.conceito, (map.get(r.conceito) || 0) + 1); });
    return [...map.entries()].map(([name, value]) => ({ name, value }));
  }, [colabData]);

  const colabMediaArea = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    colabData.forEach(r => {
      if (r.area && r.media > 0) {
        const e = map.get(r.area) || { sum: 0, count: 0 };
        e.sum += r.media; e.count += 1; map.set(r.area, e);
      }
    });
    return [...map.entries()].map(([name, { sum, count }]) => ({
      name: name.length > 25 ? name.substring(0, 25) + '…' : name,
      media: Number((sum / count).toFixed(2)),
    })).sort((a, b) => b.media - a.media).slice(0, 15);
  }, [colabData]);

  const colabRespostas = useMemo(() => {
    let excelente = 0, bom = 0, regular = 0, atendeParcialmente = 0, muitoRuim = 0;
    colabData.forEach(r => {
      excelente += r.excelente; bom += r.bom; regular += r.regular;
      atendeParcialmente += r.atendeParcialmente; muitoRuim += r.muitoRuim;
    });
    return [
      { name: 'Excelente', value: excelente },
      { name: 'Bom', value: bom },
      { name: 'Regular', value: regular },
      { name: 'Atende Parc.', value: atendeParcialmente },
      { name: 'Muito Ruim', value: muitoRuim },
    ].filter(d => d.value > 0);
  }, [colabData]);

  const colabRadarDimensao = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    colabData.forEach(r => {
      if (r.dimensao && r.media > 0) {
        const e = map.get(r.dimensao) || { sum: 0, count: 0 };
        e.sum += r.media; e.count += 1; map.set(r.dimensao, e);
      }
    });
    return [...map.entries()].map(([name, { sum, count }]) => ({
      dimensao: name.length > 18 ? name.substring(0, 18) + '…' : name,
      media: Number((sum / count).toFixed(2)),
      fullMark: 5,
    }));
  }, [colabData]);

  const { sorted: sortedFiltered, sortConfig, requestSort } = useSortable(filtered);

  const resColumns: ColumnDef[] = [
    { key: 'tipoAvaliacao', label: 'Tipo' },
    { key: 'semestre', label: 'Semestre' },
    { key: 'curso', label: 'Curso' },
    { key: 'dimensao', label: 'Dimensão' },
    { key: 'area', label: 'Área' },
    { key: 'textoQuestao', label: 'Questão' },
    { key: 'excelente', label: 'Excelente', className: 'text-right' },
    { key: 'bom', label: 'Bom', className: 'text-right' },
    { key: 'regular', label: 'Regular', className: 'text-right' },
    { key: 'total', label: 'Total', className: 'text-right' },
    { key: 'media', label: 'Média', className: 'text-right' },
    { key: 'conceito', label: 'Conceito' },
  ];
  const { columns: orderedCols, dragIndex, overIndex, onDragStart, onDragOver, onDragEnd } = useColumnOrder(resColumns, 'resultados');

  const renderResCell = (key: string, r: ResultadoRow) => {
    switch (key) {
      case 'tipoAvaliacao': return <TableCell key={key}><Badge variant="outline" className="text-xs">{r.tipoAvaliacao}</Badge></TableCell>;
      case 'semestre': return <TableCell key={key} className="text-sm">{r.semestre}</TableCell>;
      case 'curso': return <TableCell key={key} className="text-sm max-w-[150px] truncate">{r.curso}</TableCell>;
      case 'dimensao': return <TableCell key={key} className="text-sm max-w-[150px] truncate">{r.dimensao}</TableCell>;
      case 'area': return <TableCell key={key} className="text-sm max-w-[120px] truncate">{r.area}</TableCell>;
      case 'textoQuestao': return <TableCell key={key} className="text-sm max-w-[200px] truncate">{r.textoQuestao}</TableCell>;
      case 'excelente': return <TableCell key={key} className="text-sm text-right">{r.excelente}</TableCell>;
      case 'bom': return <TableCell key={key} className="text-sm text-right">{r.bom}</TableCell>;
      case 'regular': return <TableCell key={key} className="text-sm text-right">{r.regular}</TableCell>;
      case 'total': return <TableCell key={key} className="text-sm text-right font-medium">{r.total}</TableCell>;
      case 'media': return <TableCell key={key} className="text-sm text-right font-medium">{r.media.toFixed(2)}</TableCell>;
      case 'conceito': return <TableCell key={key}><Badge variant="secondary" className={r.conceito === 'EXCELENTE' ? 'bg-success/10 text-success' : r.conceito === 'BOM' ? 'bg-primary/10 text-primary' : r.conceito === 'REGULAR' ? 'bg-warning/10 text-warning' : 'bg-muted text-muted-foreground'}>{r.conceito}</Badge></TableCell>;
      default: return null;
    }
  };

  const totalPages = Math.ceil(sortedFiltered.length / PAGE_SIZE);
  const paged = sortedFiltered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const clearFilters = () => {
    setFilterSemestre('all'); setFilterNivel('all'); setFilterCurso('all');
    setFilterDimensao('all'); setFilterArea('all'); setSearchTerm(''); setPage(0);
  };

  const dialogSugestoes = <Dialog open={arquivoSugestoes !== null} onOpenChange={open => { if (!open) setArquivoSugestoes(null); }}>
    <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
      <DialogHeader><DialogTitle>Importar Sugestões</DialogTitle></DialogHeader>
      {arquivoSugestoes && <SugestoesImportacao initialFile={arquivoSugestoes} onImported={() => { setArquivoSugestoes(null); void fetchImportacoes(); }} />}
    </DialogContent>
  </Dialog>;

  if (loading) {
    return <div className="flex items-center justify-center py-16 text-muted-foreground">Carregando resultados...</div>;
  }

  if (data.length === 0) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-heading font-bold text-foreground">Resultados</h2>
            <p className="text-sm text-muted-foreground mt-1">Importe os dados das avaliações para visualizar os resultados</p>
          </div>
          <Button variant="outline" className="gap-2" onClick={() => { setShowHistoryDialog(true); fetchImportacoes(); }}>
            <History className="w-4 h-4" /> Histórico
          </Button>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 gap-4">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center">
              <FileSpreadsheet className="w-8 h-8 text-primary" />
            </div>
            <div className="text-center">
              <h3 className="text-lg font-heading font-semibold text-foreground">Importar Dados</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-md">
                Selecione um ou mais arquivos Excel (.xlsx) com os resultados das avaliações.
              </p>
            </div>
            <label className="cursor-pointer">
              <Button className="gap-2" disabled={importing} asChild>
                <span><Upload className="w-4 h-4" />{importing ? 'Importando...' : 'Selecionar Arquivos'}</span>
              </Button>
              <input type="file" accept=".xlsx,.xls" multiple className="hidden" onChange={handleFileSelect} />
            </label>
          </CardContent>
        </Card>

        {dialogSugestoes}
        {/* Import Dialog */}
        <Dialog open={showImportDialog} onOpenChange={(open) => { if (!open) resetImportState(); }}>
          <DialogContent>
            <DialogHeader><DialogTitle>Configurar Importação</DialogTitle></DialogHeader>
            <div className="space-y-4">
              <div><Label>Período / Semestre *</Label><Input placeholder="Ex: 2025.1" value={importPeriodo} onChange={(e) => setImportPeriodo(e.target.value)} /></div>
              <div><Label>Perfil *</Label>
                <SearchableSelect value={importPerfil} onValueChange={setImportPerfil} options={[
                  { value: 'Alunos', label: 'Alunos' }, { value: 'Professores', label: 'Professores' },
                  { value: 'Coordenadores', label: 'Coordenadores' }, { value: 'Colaboradores', label: 'Colaboradores' }, { value: 'Geral', label: 'Geral' },
                ]} placeholder="Perfil" className="w-full" />
              </div>
              <div><Label>Observações</Label><Input value={importObservacoes} onChange={(e) => setImportObservacoes(e.target.value)} placeholder="Opcional" /></div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={resetImportState}>Cancelar</Button>
                <Button onClick={handleImportConfirm} disabled={importing}>{importing ? 'Importando...' : 'Confirmar Importação'}</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* History Dialog */}
        <Dialog open={showHistoryDialog} onOpenChange={setShowHistoryDialog}>
          <DialogContent className="max-w-2xl">
            <DialogHeader><DialogTitle>Histórico de Importações</DialogTitle></DialogHeader>
            {importacoes.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhuma importação realizada.</p>
            ) : (
              <div className="max-h-[400px] overflow-y-auto space-y-3">
                {importacoes.map((imp) => (
                  <Card key={imp.id}>
                    <CardContent className="p-4 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold">{imp.nome_arquivo}</p>
                        <div className="flex gap-3 mt-1 text-xs text-muted-foreground">
                          <Badge variant="outline">{imp.periodo}</Badge>
                          <Badge variant="secondary">{imp.perfil}</Badge>
                          <span>{imp.total_registros.toLocaleString('pt-BR')} registros</span>
                          <span>{new Date(imp.created_at).toLocaleDateString('pt-BR')}</span>
                        </div>
                        {imp.observacoes && <p className="text-xs text-muted-foreground mt-1">{imp.observacoes}</p>}
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => handleDeleteImport(imp)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-heading font-bold text-foreground">Resultados</h2>
          <p className="text-sm text-muted-foreground mt-1">Análise dos resultados das avaliações institucionais</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="gap-2" onClick={() => { setShowHistoryDialog(true); fetchImportacoes(); }}>
            <History className="w-4 h-4" /> Histórico
          </Button>
          <label className="cursor-pointer">
            <Button variant="outline" className="gap-2" disabled={importing} asChild>
              <span><Upload className="w-4 h-4" />Importar Mais</span>
            </Button>
            <input type="file" accept=".xlsx,.xls" multiple className="hidden" onChange={handleFileSelect} />
          </label>
        </div>
      </div>

      {/* Submenus por nível */}
      <div className="flex flex-wrap gap-1 p-1 rounded-lg bg-muted w-fit">
        {([
          { id: 'discdoc', label: 'Discentes' },
          { id: 'docentes', label: 'Docentes' },
          { id: 'colaborador', label: 'Colaborador' },
          { id: 'coordenador', label: 'Coordenador' },
        ] as const).map((t) => (
          <button
            key={t.id}
            onClick={() => { setGrupo(t.id); clearFilters(); }}
            className={`px-4 py-2 text-sm rounded-md transition-colors ${grupo === t.id ? 'bg-background text-foreground font-medium shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {grupo === 'docentes' || grupo === 'discdoc' ? (
        <DocentesSection
          key={grupo}
          perfil={grupo === 'docentes' ? 'docentes' : 'discentes'}
          complementos={(dados, semestres, semestresSugestoes) => (
            <StorytellingDiscentesSection
              publico={grupo === 'docentes' ? 'docentes' : 'discentes'}
              dadosCompartilhados={dados}
              semestresCompartilhados={semestres}
              semestresSugestoes={semestresSugestoes}
            />
          )}
        />
      ) : (<>

      {grupo === 'colaborador' && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Visão geral por semestre</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader><TableRow>
                <TableHead>Semestre</TableHead>
                <TableHead className="text-right">Média</TableHead>
                <TableHead>Conceito</TableHead>
                <TableHead className="text-right">% Favorável</TableHead>
                <TableHead className="text-right">Respostas</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {colabPorSemestre.map((g) => (
                  <TableRow key={g.semestre}>
                    <TableCell className="font-medium">{g.semestre}</TableCell>
                    <TableCell className="text-right font-medium">{g.media.toFixed(2)}</TableCell>
                    <TableCell><Badge variant="outline" className="text-primary border-primary">{g.conceito}</Badge></TableCell>
                    <TableCell className="text-right">{g.favoravel.toFixed(1)}%</TableCell>
                    <TableCell className="text-right">{g.respostas.toLocaleString('pt-BR')}</TableCell>
                  </TableRow>
                ))}
                {colabPorSemestre.length === 0 && (
                  <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">Sem dados para os filtros selecionados.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card><CardContent className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><Database className="w-5 h-5 text-primary" /></div>
          <div><p className="text-2xl font-heading font-bold text-foreground">{stats.total.toLocaleString('pt-BR')}</p><p className="text-xs text-muted-foreground">Total de registros</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><BookOpen className="w-5 h-5 text-primary" /></div>
          <div><p className="text-2xl font-heading font-bold text-foreground">{stats.cursos}</p><p className="text-xs text-muted-foreground">Cursos</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><Layers className="w-5 h-5 text-primary" /></div>
          <div><p className="text-2xl font-heading font-bold text-foreground">{stats.dimensoes}</p><p className="text-xs text-muted-foreground">Dimensões</p></div>
        </CardContent></Card>
        <Card><CardContent className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><Calendar className="w-5 h-5 text-primary" /></div>
          <div><p className="text-2xl font-heading font-bold text-foreground">{stats.semestres}</p><p className="text-xs text-muted-foreground">Semestres</p></div>
        </CardContent></Card>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-[300px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Pesquisar..." value={searchTerm} onChange={(e) => { setSearchTerm(e.target.value); setPage(0); }} className="pl-9" />
        </div>
        <SearchableSelect value={filterSemestre} onValueChange={(v) => { setFilterSemestre(v); setPage(0); }} options={[{ value: 'all', label: 'Todos os semestres' }, ...filterOptions.semestres.map((s) => ({ value: s, label: s }))]} placeholder="Semestre" className="w-[180px]" />
        <SearchableSelect value={filterNivel} onValueChange={(v) => { setFilterNivel(v); setPage(0); }} options={[{ value: 'all', label: 'Todos os níveis' }, ...filterOptions.niveis.map((s) => ({ value: s, label: s }))]} placeholder="Nível" className="w-[180px]" />
        <SearchableSelect value={filterCurso} onValueChange={(v) => { setFilterCurso(v); setPage(0); }} options={[{ value: 'all', label: 'Todos os cursos' }, ...filterOptions.cursos.map((s) => ({ value: s, label: s }))]} placeholder="Curso" className="w-[200px]" />
        <SearchableSelect value={filterDimensao} onValueChange={(v) => { setFilterDimensao(v); setPage(0); }} options={[{ value: 'all', label: 'Todas as dimensões' }, ...filterOptions.dimensoes.map((s) => ({ value: s, label: s }))]} placeholder="Dimensão" className="w-[200px]" />
        <SearchableSelect value={filterArea} onValueChange={(v) => { setFilterArea(v); setPage(0); }} options={[{ value: 'all', label: 'Todas as áreas' }, ...filterOptions.areas.map((s) => ({ value: s, label: s }))]} placeholder="Área" className="w-[200px]" />
        <Button variant="ghost" size="sm" onClick={clearFilters}>Limpar filtros</Button>
      </div>

      {/* Charts Row 1 - hidden when viewing Colaboradores */}
      {grupo !== 'colaborador' && (<>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base font-heading flex items-center gap-2"><BarChart3 className="w-4 h-4 text-primary" />Registros por Curso<ChartFontControl chartId="cursoBar" sizes={chartFontSizes} onChange={updateFontSize} /></CardTitle></CardHeader>
          <CardContent>
            <div className="h-[350px]" onDoubleClick={handleCursoChartDoubleClick} title="Duplo clique para resetar filtro">
              {chartByCurso.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartByCurso} layout="vertical" margin={{ top: 5, right: 40, left: 10, bottom: 5 }}>
                    <XAxis xAxisId="reg" type="number" tick={{ fontSize: fs('cursoBar') }} />
                    <XAxis xAxisId="media" type="number" orientation="top" domain={[0, 5]} tick={{ fontSize: fs('cursoBar') - 1 }} stroke="hsl(var(--primary))" />
                    <YAxis dataKey="name" type="category" tick={{ fontSize: fs('cursoBar') - 1 }} width={150} />
                    <Tooltip contentStyle={{ borderRadius: '8px', fontSize: `${fs('cursoBar')}px` }} formatter={(value: number, name: string) => name === 'Média' ? [Number(value).toFixed(2), 'Média'] : [value, 'Registros']} />
                    <Legend wrapperStyle={{ fontSize: `${fs('cursoBar')}px` }} />
                    <Bar xAxisId="reg" dataKey="registros" name="Registros" radius={[0, 4, 4, 0]} label={renderHBarLabel} onClick={handleCursoBarClick} cursor="pointer">{chartByCurso.map((_, idx) => (<Cell key={idx} fill={chartColors[idx % chartColors.length]} />))}</Bar>
                    <Line xAxisId="media" dataKey="media" name="Média" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} label={{ position: 'right', fontSize: fs('cursoBar') - 1, fill: 'hsl(var(--primary))', formatter: (v: number) => v ? v.toFixed(2) : '' }} />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Sem dados</div>}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-primary" />Análise por Curso
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[350px] overflow-y-auto pr-2 space-y-3">
              {analiseCursos.length > 0 ? analiseCursos.map((c) => (
                <div key={c.curso} className="border rounded-lg p-3 bg-muted/30">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-semibold text-sm">{c.curso}</h4>
                    <Badge style={{ backgroundColor: getMediaColor(c.mediaGeral), color: 'white' }} className="text-xs">
                      Média {c.mediaGeral.toFixed(2)}
                    </Badge>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div>
                      <p className="font-medium text-emerald-700 dark:text-emerald-400 mb-1">✓ Principais pontos identificados (Excelente / Bom)</p>
                      {c.fortes.length > 0 ? (
                        <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                          {c.fortes.map((a) => (
                            <li key={a.nome}><span className="text-foreground">{a.nome.length > 90 ? a.nome.substring(0, 90) + '…' : a.nome}</span> — {a.pctPositivo.toFixed(0)}% Exc+Bom</li>
                          ))}
                        </ul>
                      ) : <p className="text-muted-foreground italic">Nenhum item com ≥ 60% de avaliações Excelente/Bom.</p>}
                    </div>
                    <div>
                      <p className="font-medium text-amber-700 dark:text-amber-400 mb-1">⚠ Pontos de atenção (Atende Parcialmente)</p>
                      {c.atencao.length > 0 ? (
                        <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                          {c.atencao.map((a) => (
                            <li key={a.nome}><span className="text-foreground">{a.nome.length > 90 ? a.nome.substring(0, 90) + '…' : a.nome}</span> — {a.pctAp.toFixed(0)}% AP{a.pctCritico >= 10 ? ` · ${a.pctCritico.toFixed(0)}% crítico` : ''}</li>
                          ))}
                        </ul>
                      ) : <p className="text-muted-foreground italic">Sem itens com concentração relevante em "Atende Parcialmente".</p>}
                    </div>
                    <div>
                      <p className="font-medium text-primary mb-1">→ Ações propostas</p>
                      <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                        {c.acoes.map((a, i) => (<li key={i}>{a}</li>))}
                      </ul>
                    </div>
                  </div>
                </div>
              )) : (
                <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Sem dados</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base font-heading flex items-center gap-2"><BarChart3 className="w-4 h-4 text-primary" />Média por Dimensão<ChartFontControl chartId="mediaDim" sizes={chartFontSizes} onChange={updateFontSize} /></CardTitle></CardHeader>
          <CardContent>
            <div className="h-[300px]" onDoubleClick={handleDimensaoChartDoubleClick} title="Duplo clique para resetar filtro">
              {mediaPorDimensao.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={mediaPorDimensao} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                    <XAxis dataKey="name" tick={{ fontSize: fs('mediaDim') - 1 }} angle={-30} textAnchor="end" height={80} />
                    <YAxis tick={{ fontSize: fs('mediaDim') }} domain={[0, 'auto']} />
                    <Tooltip contentStyle={{ borderRadius: '8px', fontSize: `${fs('mediaDim')}px` }} formatter={(value: number) => [value.toFixed(2), 'Média']} />
                    <Bar dataKey="media" radius={[4, 4, 0, 0]} label={renderBarLabel} onClick={handleDimensaoBarClick} cursor="pointer">{mediaPorDimensao.map((entry, idx) => (<Cell key={idx} fill={getMediaColor(entry.media)} />))}</Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Sem dados</div>}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-base font-heading flex items-center gap-2"><Layers className="w-4 h-4 text-primary" />Desempenho por Área<ChartFontControl chartId="desempArea" sizes={chartFontSizes} onChange={updateFontSize} /></CardTitle></CardHeader>
          <CardContent>
            <div className="h-[300px]" onDoubleClick={handleAreaChartDoubleClick} title="Duplo clique para resetar filtro">
              {desempenhoArea.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={desempenhoArea} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                    <XAxis dataKey="name" tick={{ fontSize: fs('desempArea') - 1 }} angle={-30} textAnchor="end" height={80} />
                    <YAxis tick={{ fontSize: fs('desempArea') }} />
                    <Tooltip contentStyle={{ borderRadius: '8px', fontSize: `${fs('desempArea')}px` }} />
                    <Bar dataKey="media" radius={[4, 4, 0, 0]} label={renderBarLabel} onClick={handleAreaBarClick} cursor="pointer">{desempenhoArea.map((entry, idx) => (<Cell key={idx} fill={getMediaColor(entry.media)} />))}</Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Sem dados</div>}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Análise por Dimensão e por Área */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" />Análise por Dimensão
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[350px] overflow-y-auto pr-2 space-y-3">
              {analiseDimensoes.length > 0 ? analiseDimensoes.map((d) => (
                <div key={d.dimensao} className="border rounded-lg p-3 bg-muted/30">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-semibold text-sm">{d.dimensao}</h4>
                    <Badge style={{ backgroundColor: getMediaColor(d.mediaGeral), color: 'white' }} className="text-xs">
                      Média {d.mediaGeral.toFixed(2)}
                    </Badge>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div>
                      <p className="font-medium text-emerald-700 dark:text-emerald-400 mb-1">✓ Principais pontos identificados (Excelente / Bom)</p>
                      {d.fortes.length > 0 ? (
                        <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                          {d.fortes.map((a) => (
                            <li key={a.nome}><span className="text-foreground">{a.nome.length > 90 ? a.nome.substring(0, 90) + '…' : a.nome}</span> — {a.pctPositivo.toFixed(0)}% Exc+Bom</li>
                          ))}
                        </ul>
                      ) : <p className="text-muted-foreground italic">Nenhum item com ≥ 60% de avaliações Excelente/Bom.</p>}
                    </div>
                    <div>
                      <p className="font-medium text-amber-700 dark:text-amber-400 mb-1">⚠ Pontos de atenção (Atende Parcialmente)</p>
                      {d.atencao.length > 0 ? (
                        <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                          {d.atencao.map((a) => (
                            <li key={a.nome}><span className="text-foreground">{a.nome.length > 90 ? a.nome.substring(0, 90) + '…' : a.nome}</span> — {a.pctAp.toFixed(0)}% AP{a.pctCritico >= 10 ? ` · ${a.pctCritico.toFixed(0)}% crítico` : ''}</li>
                          ))}
                        </ul>
                      ) : <p className="text-muted-foreground italic">Sem itens com concentração relevante em "Atende Parcialmente".</p>}
                    </div>
                    <div>
                      <p className="font-medium text-primary mb-1">→ Ações propostas</p>
                      <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                        {d.acoes.map((a, i) => (<li key={i}>{a}</li>))}
                      </ul>
                    </div>
                  </div>
                </div>
              )) : (
                <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Sem dados</div>
              )}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-heading flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary" />Análise por Área
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[350px] overflow-y-auto pr-2 space-y-3">
              {analiseAreas.length > 0 ? analiseAreas.map((a) => (
                <div key={a.area} className="border rounded-lg p-3 bg-muted/30">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-semibold text-sm">{a.area}</h4>
                    <Badge style={{ backgroundColor: getMediaColor(a.mediaGeral), color: 'white' }} className="text-xs">
                      Média {a.mediaGeral.toFixed(2)}
                    </Badge>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div>
                      <p className="font-medium text-emerald-700 dark:text-emerald-400 mb-1">✓ Principais pontos identificados (Excelente / Bom)</p>
                      {a.fortes.length > 0 ? (
                        <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                          {a.fortes.map((q) => (
                            <li key={q.nome}><span className="text-foreground">{q.nome.length > 90 ? q.nome.substring(0, 90) + '…' : q.nome}</span> — {q.pctPositivo.toFixed(0)}% Exc+Bom</li>
                          ))}
                        </ul>
                      ) : <p className="text-muted-foreground italic">Nenhum item com ≥ 60% de avaliações Excelente/Bom.</p>}
                    </div>
                    <div>
                      <p className="font-medium text-amber-700 dark:text-amber-400 mb-1">⚠ Pontos de atenção (Atende Parcialmente)</p>
                      {a.atencao.length > 0 ? (
                        <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                          {a.atencao.map((q) => (
                            <li key={q.nome}><span className="text-foreground">{q.nome.length > 90 ? q.nome.substring(0, 90) + '…' : q.nome}</span> — {q.pctAp.toFixed(0)}% AP{q.pctCritico >= 10 ? ` · ${q.pctCritico.toFixed(0)}% crítico` : ''}</li>
                          ))}
                        </ul>
                      ) : <p className="text-muted-foreground italic">Sem itens com concentração relevante em "Atende Parcialmente".</p>}
                    </div>
                    <div>
                      <p className="font-medium text-primary mb-1">→ Ações propostas</p>
                      <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                        {a.acoes.map((ac, i) => (<li key={i}>{ac}</li>))}
                      </ul>
                    </div>
                  </div>
                </div>
              )) : (
                <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Sem dados</div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
      </>)}

      {/* === Colaboradores Section - only when nivel = Colaboradores === */}
      {grupo === 'colaborador' && colabData.length > 0 && (
        <>
          <div className="pt-4">
            <h3 className="text-xl font-heading font-bold text-foreground flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              Gráficos — Colaboradores
              <Badge variant="secondary" className="ml-2">{colabData.length.toLocaleString('pt-BR')} registros</Badge>
            </h3>
            <p className="text-sm text-muted-foreground mt-1">Visão específica dos resultados do perfil Colaboradores</p>
          </div>
          {(() => { const m = mediaQuestoes(colabData); const f = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            const qs = new Map<string, typeof colabData>(); colabData.forEach(r => qs.set(r.textoQuestao, [...(qs.get(r.textoQuestao) || []), r]));
            const prio = [...qs.values()].filter(rs => { const x = mediaQuestoes(rs); return x > 0 && x < 4.1; }).length;
            return <div className="grid gap-4 md:grid-cols-4">{[{ l: 'Média geral', v: f(m), c: conceitoCPA(m) }, { l: '% favorável', v: `${f(percFavoravel(colabData))}%` }, { l: 'Respostas', v: totalRespostas(colabData).toLocaleString('pt-BR') }, { l: 'Questões prioritárias', v: String(prio) }].map(k =>
              <Card key={k.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{k.l}</p><p className="text-xl font-bold">{k.v}</p>{k.c && <Badge variant="outline">{k.c}</Badge>}</CardContent></Card>)}</div>; })()}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base font-heading flex items-center gap-2"><Layers className="w-4 h-4 text-primary" />Radar — Média por Dimensão<ChartFontControl chartId="radarDim" sizes={chartFontSizes} onChange={updateFontSize} /></CardTitle></CardHeader>
              <CardContent>
                <div className="h-[350px]">
                  {colabRadarDimensao.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <RadarChart data={colabRadarDimensao} cx="50%" cy="50%" outerRadius="70%">
                        <PolarGrid />
                        <PolarAngleAxis dataKey="dimensao" tick={{ fontSize: fs('radarDim') - 2 }} />
                        <PolarRadiusAxis angle={90} domain={[0, 5]} tick={{ fontSize: fs('radarDim') - 1 }} />
                        <Radar name="Média" dataKey="media" stroke="hsl(214, 60%, 35%)" fill="hsl(214, 60%, 35%)" fillOpacity={0.3} />
                        <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '12px' }} />
                      </RadarChart>
                    </ResponsiveContainer>
                  ) : <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Sem dados</div>}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base font-heading flex items-center gap-2"><PieChartIcon className="w-4 h-4 text-primary" />Distribuição de Conceitos<ChartFontControl chartId="conceitoPie" sizes={chartFontSizes} onChange={updateFontSize} /></CardTitle></CardHeader>
              <CardContent>
                <div className="h-[350px]">
                  {colabConceitos.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={colabConceitos} cx="50%" cy="50%" labelLine={true} outerRadius={110} innerRadius={60} dataKey="value"
                          label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                          fontSize={fs('conceitoPie')}>
                          {colabConceitos.map((entry, idx) => (<Cell key={idx} fill={getConceptColor(entry.name)} />))}
                        </Pie>
                        <Legend formatter={(value: string) => {
                          const labels: Record<string, string> = { 'E': 'Excelente (4.7–5.0)', 'B': 'Bom (4.1–4.6)', 'AP': 'Atende Parcialmente (3.1–4.0)', 'RE': 'Regular (2.2–3.0)', 'MR': 'Muito Ruim (1.0–2.1)' };
                          return labels[value] || value;
                        }} wrapperStyle={{ fontSize: `${fs('conceitoPie')}px` }} />
                        <Tooltip contentStyle={{ borderRadius: '8px', fontSize: `${fs('conceitoPie')}px` }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Sem dados</div>}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base font-heading flex items-center gap-2"><BarChart3 className="w-4 h-4 text-primary" />Média por Área<ChartFontControl chartId="mediaArea" sizes={chartFontSizes} onChange={updateFontSize} /></CardTitle></CardHeader>
              <CardContent>
                <div className="h-[350px]">
                  {colabMediaArea.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={colabMediaArea} layout="vertical" margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                        <XAxis type="number" tick={{ fontSize: fs('mediaArea') }} domain={[0, 'auto']} />
                        <YAxis dataKey="name" type="category" tick={{ fontSize: fs('mediaArea') - 1 }} width={180} />
                        <Tooltip contentStyle={{ borderRadius: '8px', fontSize: `${fs('mediaArea')}px` }} formatter={(value: number) => [value.toFixed(2), 'Média']} />
                        <Bar dataKey="media" radius={[0, 4, 4, 0]} label={renderHBarLabel}>{colabMediaArea.map((entry, idx) => (<Cell key={idx} fill={getMediaColor(entry.media)} />))}</Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Sem dados</div>}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base font-heading flex items-center gap-2"><BarChart3 className="w-4 h-4 text-primary" />Distribuição de Respostas<ChartFontControl chartId="respostas" sizes={chartFontSizes} onChange={updateFontSize} /></CardTitle></CardHeader>
              <CardContent>
                <div className="h-[350px]">
                  {colabRespostas.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={colabRespostas} margin={{ top: 20, right: 20, left: 0, bottom: 5 }}>
                        <XAxis dataKey="name" tick={{ fontSize: fs('respostas') }} />
                        <YAxis tick={{ fontSize: fs('respostas') }} />
                        <Tooltip contentStyle={{ borderRadius: '8px', fontSize: `${fs('respostas')}px` }} />
                        <Bar dataKey="value" name="Respostas" radius={[4, 4, 0, 0]} label={renderBarLabel}>
                          {colabRespostas.map((entry, idx) => (
                            <Cell key={idx} fill={RESPOSTA_COLORS[entry.name] || chartColors[idx % chartColors.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Sem dados</div>}
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base font-heading flex items-center gap-2"><BarChart3 className="w-4 h-4 text-primary" />Média por Dimensão (Colaboradores)<ChartFontControl chartId="colabMediaDim" sizes={chartFontSizes} onChange={updateFontSize} /></CardTitle></CardHeader>
            <CardContent>
              <div className="h-[300px]">
                {colabMediaDimensao.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={colabMediaDimensao} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                      <XAxis dataKey="name" tick={{ fontSize: fs('colabMediaDim') - 1 }} angle={-30} textAnchor="end" height={80} />
                      <YAxis tick={{ fontSize: fs('colabMediaDim') }} domain={[0, 5]} />
                      <Tooltip contentStyle={{ borderRadius: '8px', fontSize: `${fs('colabMediaDim')}px` }} formatter={(value: number) => [value.toFixed(2), 'Média']} />
                      <Bar dataKey="media" radius={[4, 4, 0, 0]} label={renderBarLabel}>{colabMediaDimensao.map((entry, idx) => (<Cell key={idx} fill={getMediaColor(entry.media)} />))}</Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : <div className="flex items-center justify-center h-full text-muted-foreground text-sm">Sem dados</div>}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {grupo === 'colaborador' && <SugestoesDiscentes perfil="colaborador" semestres={filterSemestre === 'all' ? undefined : [filterSemestre]} />}

      {/* Data Table removed */}

      </>)}

      {dialogSugestoes}
      {/* Import Dialog */}
      <Dialog open={showImportDialog} onOpenChange={(open) => { if (!open) resetImportState(); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Configurar Importação</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Período / Semestre *</Label><Input placeholder="Ex: 2025.1" value={importPeriodo} onChange={(e) => setImportPeriodo(e.target.value)} /></div>
            <div><Label>Perfil *</Label>
              <SearchableSelect value={importPerfil} onValueChange={setImportPerfil} options={[
                { value: 'Alunos', label: 'Alunos' }, { value: 'Professores', label: 'Professores' },
                { value: 'Coordenadores', label: 'Coordenadores' }, { value: 'Colaboradores', label: 'Colaboradores' }, { value: 'Geral', label: 'Geral' },
              ]} placeholder="Perfil" className="w-full" />
            </div>
            <div><Label>Observações</Label><Input value={importObservacoes} onChange={(e) => setImportObservacoes(e.target.value)} placeholder="Opcional" /></div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={resetImportState}>Cancelar</Button>
              <Button onClick={handleImportConfirm} disabled={importing}>{importing ? 'Importando...' : 'Confirmar Importação'}</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* History Dialog */}
      <Dialog open={showHistoryDialog} onOpenChange={setShowHistoryDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Histórico de Importações</DialogTitle></DialogHeader>
          {importacoes.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">Nenhuma importação realizada.</p>
          ) : (
            <div className="max-h-[400px] overflow-y-auto space-y-3">
              {importacoes.map((imp) => (
                <Card key={imp.id}>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold">{imp.nome_arquivo}</p>
                      <div className="flex gap-3 mt-1 text-xs text-muted-foreground">
                        <Badge variant="outline">{imp.periodo}</Badge>
                        <Badge variant="secondary">{imp.perfil}</Badge>
                        <span>{imp.total_registros.toLocaleString('pt-BR')} registros</span>
                        <span>{new Date(imp.created_at).toLocaleDateString('pt-BR')}</span>
                      </div>
                      {imp.observacoes && <p className="text-xs text-muted-foreground mt-1">{imp.observacoes}</p>}
                    </div>
                    <Button variant="ghost" size="icon" onClick={() => handleDeleteImport(imp)}><Trash2 className="w-4 h-4 text-destructive" /></Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ResultadosSection;
