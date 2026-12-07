import { useState, useEffect, useCallback } from 'react';
import { type Setor } from '@/lib/mockData';
import { supabase } from '@/integrations/supabase/client';
import SidebarCPA, { menuItems } from '@/components/SidebarCPA';
import { useAuth } from '@/hooks/use-auth';
import { podeVer, primeiroModulo } from '@/lib/acessos';
import DashboardOverview from '@/components/DashboardOverview';
import AcoesSection from '@/components/AcoesSection';
import CronogramaSection from '@/components/CronogramaSection';
import ResultadosSection from '@/components/ResultadosSection';
import ReunioesSection from '@/components/ReunioesSection';
import RelatoriosSection from '@/components/RelatoriosSection';
import UsuariosSection from '@/components/UsuariosSection';
import ProfessoresSection from '@/components/ProfessoresSection';
import SetoresSection from '@/components/SetoresSection';
import ConfiguracaoAmbienteSection from '@/components/ConfiguracaoAmbienteSection';
import ImportacoesSection from '@/components/ImportacoesSection';
import AvaliadoresSection from '@/components/AvaliadoresSection';
import AcessosSection from '@/components/AcessosSection';
import AnaliseSection from '@/components/AnaliseSection';
import StorytellingSection from '@/components/StorytellingSection';
import MedidasDrillSection from '@/components/MedidasDrillSection';


const Index = () => {
  const { acesso } = useAuth();
  const [secaoEscolhida, setActiveSection] = useState('dashboard');
  // Quem tem acesso restrito só abre os módulos liberados para ele.
  const activeSection = podeVer(acesso, secaoEscolhida)
    ? secaoEscolhida
    : primeiroModulo(acesso, ['resultados', ...menuItems.map((m) => m.id)]) ?? '';
  const podeLerSetores = podeVer(acesso, 'setores') || podeVer(acesso, 'acoes');
  const [setores, setSetores] = useState<Setor[]>([]);

  const fetchSetores = useCallback(async () => {
    const { data } = await supabase.from('setores').select('*').order('nome');
    if (data) setSetores(data.map((s) => ({ id: s.id, nome: s.nome, sigla: s.sigla, tipo: s.tipo, descricao: s.descricao || '', ativo: s.ativo })));
  }, []);

  useEffect(() => { if (podeLerSetores) fetchSetores(); }, [fetchSetores, podeLerSetores]);

  const renderSection = () => {
    switch (activeSection) {
      case '': return <p className="text-sm text-muted-foreground">Nenhum módulo foi liberado para o seu usuário. Fale com a administração da CPA.</p>;
      case 'setores': return <SetoresSection setores={setores} setSetores={setSetores} />;
      case 'usuarios': return <UsuariosSection setores={setores} />;
      case 'professores': return <ProfessoresSection />;
      case 'acoes': return <AcoesSection />;
      case 'cronograma': return <CronogramaSection />;
      case 'resultados': return <ResultadosSection />;
      case 'analise': return <AnaliseSection />;
      case 'medidas': return <MedidasDrillSection />;
      case 'storytelling': return <StorytellingSection />;
      case 'reunioes': return <ReunioesSection />;
      case 'relatorios': return <RelatoriosSection />;
      case 'configuracao': return <ConfiguracaoAmbienteSection />;
      case 'importacoes': return <ImportacoesSection />;
      case 'avaliadores': return <AvaliadoresSection />;
      case 'acessos': return <AcessosSection />;
      default: return <DashboardOverview onSectionChange={setActiveSection} />;

    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      <SidebarCPA activeSection={activeSection} onSectionChange={setActiveSection} />
      <main className="flex-1 overflow-auto">
        <div className="max-w-6xl mx-auto p-6 lg:p-8">
          {renderSection()}
        </div>
      </main>
    </div>
  );
};

export default Index;
