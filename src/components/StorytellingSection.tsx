import { useQueryClient } from '@tanstack/react-query';
import { useStorytellingBase } from '@/hooks/use-storytelling-base';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import StorytellingParticipacaoSection from '@/components/StorytellingParticipacaoSection';
import StorytellingPersonasSection from '@/components/StorytellingPersonasSection';
import StorytellingCursosSection from '@/components/StorytellingCursosSection';
import StorytellingColaboradoresSection from '@/components/StorytellingColaboradoresSection';
import StorytellingDiscentesSection from '@/components/StorytellingDiscentesSection';

const StorytellingSection = () => {
  const queryClient = useQueryClient();
  const { dataUpdatedAt, isFetching } = useStorytellingBase();
  return (
    <Tabs defaultValue="participacao" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">Base 2024–2026 {dataUpdatedAt > 0 && `· Consultada às ${new Date(dataUpdatedAt).toLocaleTimeString('pt-BR')}`}</p><Button variant="outline" disabled={isFetching} onClick={() => { queryClient.invalidateQueries({ queryKey: ['storytelling-base-trienio'] }); queryClient.invalidateQueries({ queryKey: ['storytelling-resultados'] }); }}>{isFetching ? 'Atualizando dados…' : 'Atualizar dados'}</Button></div>
      <TabsList className="h-auto flex-wrap">
        <TabsTrigger value="participacao">Participação</TabsTrigger>
        <TabsTrigger value="personas">Por persona</TabsTrigger>
        <TabsTrigger value="cursos">Por curso</TabsTrigger>
        <TabsTrigger value="discentes2026">Discentes/2026</TabsTrigger>
        <TabsTrigger value="trienioDiscentes">Triênio Discentes</TabsTrigger>
        <TabsTrigger value="colaboradores2026">Colaboradores/2026</TabsTrigger>
      </TabsList>
      <TabsContent value="participacao">
        <StorytellingParticipacaoSection />
      </TabsContent>
      <TabsContent value="personas">
        <StorytellingPersonasSection />
      </TabsContent>
      <TabsContent value="cursos">
        <StorytellingCursosSection />
      </TabsContent>
      <TabsContent value="discentes2026">
        <StorytellingDiscentesSection filtroSemestre />
      </TabsContent>
      <TabsContent value="trienioDiscentes">
        <StorytellingDiscentesSection trienio filtroSemestre />
      </TabsContent>
      <TabsContent value="colaboradores2026">
        <StorytellingColaboradoresSection />
      </TabsContent>
    </Tabs>
  );
};

export default StorytellingSection;
