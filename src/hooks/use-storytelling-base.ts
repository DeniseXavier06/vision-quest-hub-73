import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { expandirResultados, type ResultadosCompactos } from '@/lib/resultados-compactos';
import { recorteStorytelling } from '@/lib/storytelling-base';

export function useStorytellingBase() {
  return useQuery({
    queryKey: ['storytelling-base-trienio'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('storytelling_base_trienio');
      if (error) throw error;
      return recorteStorytelling(expandirResultados(data as unknown as ResultadosCompactos));
    },
    staleTime: 60_000,
    refetchOnMount: 'always',
  });
}
