import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const codigos: Record<string, string> = {
  E: 'excelente', EXCELENTE: 'excelente',
  B: 'bom', BOM: 'bom',
  AP: 'parcial', 'ATENDE PARCIALMENTE': 'parcial',
  RE: 'regular', R: 'regular', REGULAR: 'regular',
  MR: 'muito-ruim', 'MUITO RUIM': 'muito-ruim', PESSIMO: 'muito-ruim', 'MUITO RUIM / PESSIMO': 'muito-ruim',
};

export function ConceitoResultado({ valor, className }: { valor: string; className?: string }) {
  const chave = valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/_/g, ' ').trim().toUpperCase();
  return <Badge variant="outline" className={cn('conceito-resultado whitespace-normal', className)} data-conceito={codigos[chave]}>{valor}</Badge>;
}
export function MediaConceito({ valor, conceito, className }: { valor: string; conceito: string; className?: string }) {
  const chave = conceito.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/_/g, ' ').trim().toUpperCase();
  return <span className={cn('conceito-media', className)} data-conceito={codigos[chave]}>{valor}</span>;
}
