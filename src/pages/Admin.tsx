import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useAdmin } from '@/hooks/useAdmin';
import { Button } from '@/components/ui/button';
import {
  AlertTriangle, ArrowLeft, Flag, ArrowUpRight, BarChart3, Cpu, Crown, Egg, Home, Images, LayoutDashboard, Loader2, Map,
  Megaphone, MessageCircle, MessagesSquare, Settings2, Shield, ToggleLeft, Tv,
} from 'lucide-react';
import { SEO } from '@/components/SEO';
import TrailVisualEditor from '@/components/admin/TrailVisualEditor';
import { SiteSettingsEditor, type SettingsSection } from '@/components/admin/SiteSettingsEditor';
import { AdminBuddyHatcher } from '@/components/admin/AdminBuddyHatcher';

type Tab = 'overview' | SettingsSection | 'trail' | 'buddys';

const NAV: { key: Tab; label: string; icon: typeof Home; group: string }[] = [
  { key: 'overview', label: 'Visão geral', icon: LayoutDashboard, group: 'Painel' },
  { key: 'site', label: 'Aparência e textos', icon: Home, group: 'Personalizar' },
  { key: 'features', label: 'Recursos', icon: Settings2, group: 'Personalizar' },
  { key: 'ads', label: 'Anúncios', icon: Tv, group: 'Personalizar' },
  { key: 'chat', label: 'Chat Buddy', icon: MessagesSquare, group: 'Personalizar' },
  { key: 'pro', label: 'Página Pro', icon: Crown, group: 'Personalizar' },
  { key: 'trail', label: 'Editor da trilha', icon: Map, group: 'Personalizar' },
  { key: 'buddys', label: 'Chocar Buddys', icon: Egg, group: 'Testes' },
];

const TOOLS = [
  { path: '/manage-users', label: 'Usuários e estatísticas', desc: 'Contas, uso e visitas', icon: BarChart3 },
  { path: '/support-admin', label: 'Suporte', desc: 'Responder mensagens', icon: MessageCircle },
  { path: '/feedback-admin', label: 'Avisos e avaliações', desc: 'Erros avisados e notas dos conteúdos', icon: Flag },
  { path: '/carousel-banners', label: 'Banners do carrossel', desc: 'Cards da página inicial', icon: Images },
  { path: '/section-flags', label: 'Seções em desenvolvimento', desc: 'Liga/desliga abas com aviso', icon: ToggleLeft },
  { path: '/update-notices', label: 'Avisos de atualização', desc: 'Novidades em destaque', icon: Megaphone },
  { path: '/engine-notices', label: 'Status dos motores', desc: 'Avisos sobre a IA', icon: AlertTriangle },
  { path: '/ai-config', label: 'Dados da IA', desc: 'Modelos e capacidades exibidas', icon: Cpu },
];

const TABS: Tab[] = ['overview', 'site', 'features', 'ads', 'chat', 'pro', 'trail', 'buddys'];

const Admin = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, loading: adminLoading } = useAdmin();
  const tabParam = params.get('tab') as Tab | null;
  const [tab, setTabState] = useState<Tab>(tabParam && TABS.includes(tabParam) ? tabParam : 'overview');
  const setTab = (t: Tab) => { setTabState(t); setParams(t === 'overview' ? {} : { tab: t }, { replace: true }); };

  useEffect(() => {
    if (!authLoading && !user) navigate('/auth');
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (!adminLoading && !isAdmin && user) navigate('/');
  }, [isAdmin, adminLoading, user, navigate]);

  if (authLoading || adminLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // A interface só esconde; quem realmente bloqueia é o banco (RLS com papel admin).
  if (!isAdmin) return null;

  const current = NAV.find((n) => n.key === tab)!;
  const groups = [...new Set(NAV.map((n) => n.group))];

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Painel Administrativo — Learn Buddy" description="Painel de administração da plataforma Learn Buddy." path="/admin" />
      <div className="container flex max-w-6xl gap-6 py-6">
        {/* Menu lateral (desktop) */}
        <aside className="sticky top-6 hidden h-[calc(100vh-3rem)] w-60 shrink-0 flex-col gap-5 lg:flex">
          <button type="button" onClick={() => navigate('/')} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" /> Voltar ao site
          </button>
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-primary/15 text-primary"><Shield className="h-5 w-5" /></span>
            <div>
              <p className="font-display font-bold leading-tight">Painel admin</p>
              <p className="max-w-[10rem] truncate text-xs text-muted-foreground">{user?.email}</p>
            </div>
          </div>
          <nav className="space-y-4">
            {groups.map((g) => (
              <div key={g} className="space-y-1">
                <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{g}</p>
                {NAV.filter((n) => n.group === g).map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTab(key)}
                    aria-current={tab === key ? 'page' : undefined}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                      tab === key ? 'bg-primary/15 text-primary' : 'text-foreground/80 hover:bg-foreground/5'
                    }`}
                  >
                    <Icon className="h-4 w-4" /> {label}
                  </button>
                ))}
              </div>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 space-y-5">
          {/* Cabeçalho + abas (celular) */}
          <div className="flex items-center gap-3 lg:hidden">
            <Button variant="ghost" size="icon" onClick={() => navigate('/')} aria-label="Voltar"><ArrowLeft className="h-5 w-5" /></Button>
            <p className="font-display text-lg font-bold">Painel admin</p>
          </div>
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:hidden">
            {NAV.map(({ key, label }) => (
              <button key={key} type="button" onClick={() => setTab(key)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${tab === key ? 'bg-primary text-primary-foreground' : 'bg-foreground/5'}`}>
                {label}
              </button>
            ))}
          </div>

          {tab !== 'trail' && (
            <header>
              <h1 className="font-display text-2xl font-bold sm:text-3xl">{current.label}</h1>
              {tab === 'overview' && <p className="text-muted-foreground">Tudo o que você controla no Learn Buddy, num lugar só.</p>}
            </header>
          )}

          {tab === 'overview' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {NAV.filter((n) => n.key !== 'overview').map(({ key, label, icon: Icon }) => (
                  <button key={key} type="button" onClick={() => setTab(key)}
                    className="liquid-glass group flex items-center gap-3 rounded-2xl p-4 text-left transition-transform hover:-translate-y-0.5">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>
                    <span className="font-semibold">{label}</span>
                  </button>
                ))}
              </div>
              <h2 className="pt-2 font-display text-lg font-bold">Outras ferramentas</h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {TOOLS.map(({ path, label, desc, icon: Icon }) => (
                  <button key={path} type="button" onClick={() => navigate(path)}
                    className="group flex items-start gap-3 rounded-2xl border border-foreground/10 bg-card/40 p-4 text-left transition-colors hover:border-primary/40">
                    <Icon className="mt-0.5 h-5 w-5 text-muted-foreground group-hover:text-primary" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1 font-semibold">{label} <ArrowUpRight className="h-3.5 w-3.5 opacity-50" /></span>
                      <span className="block text-xs text-muted-foreground">{desc}</span>
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === 'trail' && <TrailVisualEditor onBack={() => setTab('overview')} />}
          {tab === 'buddys' && <AdminBuddyHatcher />}
          {tab !== 'overview' && tab !== 'trail' && tab !== 'buddys' && <SiteSettingsEditor key={tab} section={tab} />}
        </main>
      </div>
    </div>
  );
};

export default Admin;
