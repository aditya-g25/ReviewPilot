import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  FolderGit2,
  History,
  ShieldAlert,
  FlaskConical,
  BarChart3,
  Settings,
  Menu,
  X,
  Radar,
  ShieldCheck,
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink,
  GitFork,
} from 'lucide-react';
import {
  CodeReview,
  Finding,
  GeneratedTest,
  NavSection,
  NewReviewRequest,
  Repository,
  ReviewDetailResponse,
  SettingsConfig,
  ToolAvailability,
} from './types/reviewpilot';
import {
  DEFAULT_SETTINGS,
  DEMO_FINDINGS,
  DEMO_REPOSITORIES,
  DEMO_REVIEWS,
  DEMO_TESTS,
} from './data/demoData';
import {
  addRepositoryApi,
  fetchBootstrapData,
  saveSettings,
  submitNewReview,
} from './services/api';
import { OverviewPage } from './pages/OverviewPage';
import { NewReviewPage } from './pages/NewReviewPage';
import { RepositoriesPage } from './pages/RepositoriesPage';
import { ReviewHistoryPage } from './pages/ReviewHistoryPage';
import { FindingsPage } from './pages/FindingsPage';
import { TestValidationPage } from './pages/TestValidationPage';
import { BenchmarkPage } from './pages/BenchmarkPage';
import { SettingsPage } from './pages/SettingsPage';
import { LandingPage } from './pages/LandingPage';
import { CodeReviewResultsPage } from './pages/CodeReviewResultsPage';
import { RoutingVisualizationPage } from './pages/RoutingVisualizationPage';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4 shrink-0" /> },
  { id: 'new-review', label: 'New Review', icon: <PlusCircle className="h-4 w-4 shrink-0" /> },
  { id: 'repositories', label: 'Repositories', icon: <FolderGit2 className="h-4 w-4 shrink-0" /> },
  { id: 'history', label: 'Review History', icon: <History className="h-4 w-4 shrink-0" /> },
  { id: 'findings', label: 'Findings', icon: <ShieldAlert className="h-4 w-4 shrink-0" /> },
  { id: 'routing', label: 'SLM–LLM Routing', icon: <GitFork className="h-4 w-4 shrink-0" /> },
  { id: 'tests', label: 'Test Validation', icon: <FlaskConical className="h-4 w-4 shrink-0" /> },
  { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="h-4 w-4 shrink-0" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4 shrink-0" /> },
];

export function App() {
  const [viewMode, setViewMode] = useState<'landing' | 'dashboard'>('landing');
  const [activeNav, setActiveNav] = useState<NavSection>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [backendConnected, setBackendConnected] = useState(false);
  const [tools, setTools] = useState<ToolAvailability>({
    python_ast: false,
    ruff: false,
    bandit: false,
    radon: false,
    pytest: false,
    docker: false,
  });
  const [repositories, setRepositories] = useState<Repository[]>(DEMO_REPOSITORIES);
  const [reviews, setReviews] = useState<CodeReview[]>(DEMO_REVIEWS);
  const [findings, setFindings] = useState<Finding[]>(DEMO_FINDINGS);
  const [tests, setTests] = useState<GeneratedTest[]>(DEMO_TESTS);
  const [settings, setSettings] = useState<SettingsConfig>(DEFAULT_SETTINGS);
  const [selectedReview, setSelectedReview] = useState<CodeReview | null>(null);
  const [historyRepoFilter, setHistoryRepoFilter] = useState<string>('all');

  useEffect(() => {
    fetchBootstrapData().then((data) => {
      setBackendConnected(data.backendConnected);
      setTools(data.tools);
      setRepositories(data.repositories);
      setReviews(data.reviews);
      setFindings(data.findings);
      setTests(data.tests);
      setSettings(data.settings);
    });
  }, []);

  const handleRunReview = async (payload: NewReviewRequest): Promise<ReviewDetailResponse> => {
    const res = await submitNewReview(payload);
    // Remove demo data once real backend data is produced
    setReviews((prev) => [res.review, ...prev.filter((r) => r.data_source !== 'demo')]);
    setFindings((prev) => [...res.findings, ...prev.filter((f) => f.data_source !== 'demo')]);
    setTests((prev) => [...res.tests, ...prev.filter((t) => t.data_source !== 'demo')]);
    return res;
  };

  const handleSaveSettings = async (updated: SettingsConfig) => {
    if (backendConnected) {
      const saved = await saveSettings(updated);
      setSettings(saved);
    } else {
      setSettings({
        ...updated,
        autonomous_merge_allowed: false,
        autonomous_code_modification_allowed: false,
      });
    }
  };

  const handleNavClick = (id: NavSection) => {
    setSelectedReview(null);
    if (id === 'history') {
      setHistoryRepoFilter('all');
    }
    setActiveNav(id);
    setMobileMenuOpen(false);
  };

  if (viewMode === 'landing') {
    return (
      <LandingPage
        onStartReviewing={() => {
          setActiveNav('new-review');
          setViewMode('dashboard');
        }}
        onExploreDashboard={(tab = 'overview') => {
          setActiveNav(tab);
          setViewMode('dashboard');
        }}
      />
    );
  }

  const renderSidebar = (collapsed: boolean) => (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand + Collapse Toggle */}
        <div
          className={`flex items-center border-b border-slate-800/80 py-4 ${
            collapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            onClick={() => setViewMode('landing')}
            className="flex items-center gap-2.5 text-left hover:opacity-90 transition"
            title="ReviewPilot AI — Return to Landing Page"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-teal-400 to-cyan-500 text-slate-950 shadow-lg shadow-teal-500/20">
              <Radar className="h-4 w-4" />
            </div>
            {!collapsed && (
              <div>
                <div className="text-sm font-bold tracking-tight text-slate-50 leading-none">
                  ReviewPilot
                </div>
                <div className="text-[10px] text-teal-400 font-medium mt-1">Hybrid SLM–LLM</div>
              </div>
            )}
          </button>

          {!collapsed && (
            <button
              onClick={() => setSidebarCollapsed(true)}
              className="hidden lg:inline-flex rounded-md p-1.5 text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 transition"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="hidden lg:flex justify-center pt-3">
            <button
              onClick={() => setSidebarCollapsed(false)}
              className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800/70 hover:text-slate-100 transition"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Nav Items */}
        <nav className="p-2.5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center rounded-lg py-2 text-xs font-medium transition-all ${
                  collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                } ${
                  active
                    ? 'bg-gradient-to-r from-teal-500/15 to-cyan-500/10 text-teal-300 border border-teal-500/30'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/60 border border-transparent'
                }`}
              >
                <span className={active ? 'text-teal-400' : 'text-slate-500'}>{item.icon}</span>
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer status */}
      <div className={`border-t border-slate-800/80 p-3 space-y-2 ${collapsed ? 'items-center flex flex-col' : ''}`}>
        <div
          className={`flex items-center text-[11px] ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
          title={backendConnected ? 'FastAPI Backend Online' : 'Sample Demo Mode'}
        >
          {!collapsed && <span className="text-slate-400">Backend</span>}
          <span className="inline-flex items-center gap-1.5 font-mono">
            <span
              className={`h-2 w-2 rounded-full ${
                backendConnected ? 'bg-teal-400' : 'bg-amber-400'
              }`}
            />
            {!collapsed && (
              <span className={backendConnected ? 'text-teal-300' : 'text-amber-300'}>
                {backendConnected ? 'Online' : 'Demo Mode'}
              </span>
            )}
          </span>
        </div>
        {!collapsed && (
          <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-500/80 shrink-0" />
            <span>No auto-merge · Human review</span>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-slate-800/80 bg-[#070b14] transition-all duration-200 ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderSidebar(sidebarCollapsed)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-[#070b14] border-r border-slate-800">
            <button
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:text-slate-100"
              aria-label="Close navigation"
            >
              <X className="h-4 w-4" />
            </button>
            {renderSidebar(false)}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-[#060913]/90 backdrop-blur-md px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-100">ReviewPilot AI</span>
              <span className="text-slate-700">/</span>
              <span className="text-teal-300 font-medium capitalize">
                {NAV_ITEMS.find((n) => n.id === activeNav)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 text-[11px]">
            <span className="hidden md:inline-flex rounded-full border border-slate-800 bg-[#0b1120] px-2.5 py-1 font-mono text-slate-300">
              SLM: {settings.slm_model}
            </span>
            <button
              onClick={() => setViewMode('landing')}
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-700 transition"
            >
              Landing
              <ExternalLink className="h-3 w-3" />
            </button>
            <button
              onClick={() => setActiveNav('new-review')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-teal-500 to-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:opacity-95 transition"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              New Review
            </button>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {selectedReview ? (
            <CodeReviewResultsPage
              review={selectedReview}
              findings={findings}
              tests={tests}
              onBack={() => setSelectedReview(null)}
            />
          ) : (
            <>
              {activeNav === 'overview' && (
                <OverviewPage
                  reviews={reviews}
                  findings={findings}
                  tests={tests}
                  tools={tools}
                  backendConnected={backendConnected}
                  onNavigate={setActiveNav}
                  onSelectReview={setSelectedReview}
                />
              )}
              {activeNav === 'new-review' && (
                <NewReviewPage backendConnected={backendConnected} onRunReview={handleRunReview} />
              )}
              {activeNav === 'repositories' && (
                <RepositoriesPage
                  repositories={repositories}
                  reviews={reviews}
                  onAddRepository={async (repo) => {
                    if (backendConnected) {
                      const saved = await addRepositoryApi({
                        full_name: repo.full_name,
                        url: repo.url ?? undefined,
                        default_branch: repo.default_branch,
                        python_version: repo.python_version,
                      });
                      setRepositories((prev) => [
                        saved,
                        ...prev.filter((r) => r.data_source !== 'demo'),
                      ]);
                    } else {
                      setRepositories((prev) => [repo, ...prev]);
                    }
                  }}
                  onStartReview={() => setActiveNav('new-review')}
                  onOpenRepoHistory={(repoFullName) => {
                    setHistoryRepoFilter(repoFullName);
                    setActiveNav('history');
                  }}
                />
              )}
              {activeNav === 'history' && (
                <ReviewHistoryPage
                  reviews={reviews}
                  findings={findings}
                  tests={tests}
                  initialRepoFilter={historyRepoFilter}
                  onSelectReview={setSelectedReview}
                />
              )}
              {activeNav === 'findings' && <FindingsPage findings={findings} />}
              {activeNav === 'routing' && (
                <RoutingVisualizationPage reviews={reviews} findings={findings} />
              )}
              {activeNav === 'tests' && (
                <TestValidationPage findings={findings} tests={tests} />
              )}
              {activeNav === 'analytics' && (
                <BenchmarkPage reviews={reviews} findings={findings} tests={tests} />
              )}
              {activeNav === 'settings' && (
                <SettingsPage
                  settings={settings}
                  backendConnected={backendConnected}
                  onSave={handleSaveSettings}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
