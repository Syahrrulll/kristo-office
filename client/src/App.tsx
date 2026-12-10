import { useCallback, useEffect, useRef, useState } from 'react';
import { Focus, MessageSquare, Radio, SlidersHorizontal } from 'lucide-react';
import { ActivityFeed } from './components/ActivityFeed';
import { AgentChatModal, type ChatTarget } from './components/AgentChatModal';
import { AvatarBadge } from './components/AvatarBadge';
import { CustomAvatarModal } from './components/CustomAvatarModal';
import { DeskDrawer } from './components/DeskDrawer';
import { FeaturedTeamRoster } from './components/FeaturedTeamRoster';
import { IncomePanel } from './components/IncomePanel';
import { KanbanBoard } from './components/KanbanBoard';
import { LoginScreen } from './components/LoginScreen';
import { MobileBottomNav, type MobileTab } from './components/MobileBottomNav';
import { MuseConnectModal } from './components/MuseConnectModal';
import { Office3DScene, type CameraPreset } from './components/Office3DScene';
import { ProfileCard } from './components/ProfileCard';
import { ServerStatusCard } from './components/ServerStatusCard';
import { TaskModal } from './components/TaskModal';
import { TopBar, type DesktopView, type OfficeTheme } from './components/TopBar';
import { useOfficeSocket } from './hooks/useOfficeSocket';
import { usePwaInstall } from './hooks/usePwaInstall';
import { getSavedToken, officeApi, saveToken } from './lib/api';
import { AvatarProvider, useCharacterImage } from './lib/avatars';
import type {
  AgentActivity,
  AgentProfile,
  AgentStatus,
  AgentUsername,
  AuthUser,
  FinanceData,
  OfficeState,
  OfficeTask,
  TaskCategory,
  TaskColumn,
  TaskPriority,
} from './types';

const THEME_KEY = 'kristo_office_theme_v2';
const THEMES: OfficeTheme[] = ['sky', 'amber', 'emerald'];

function loadInitialTheme(): OfficeTheme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'sky' || saved === 'amber' || saved === 'emerald') return saved;
  } catch {
    // ignore
  }
  return 'sky';
}

function HeroSpotlightBadge({
  profile,
  onOpenChat,
  onOpenDesk,
}: {
  profile: AgentProfile;
  onOpenChat: () => void;
  onOpenDesk: () => void;
}) {
  const imgSrc = useCharacterImage(profile.username);
  const initials = profile.name
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="pointer-events-auto absolute bottom-14 left-4 z-30 hidden max-w-[420px] items-center gap-3 rounded-lg border border-white/10 bg-[#121621]/82 px-3 py-2 backdrop-blur-md xl:flex">
      {/* Circular portrait with glowing cyan ArtStation ring (MAXIMILIAN DEGEN vibe!) */}
      <button
        type="button"
        onClick={onOpenDesk}
        className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#13aff0] bg-[#171c28] shadow-[0_0_14px_rgba(19,175,240,0.55)] transition hover:scale-105"
        title={`Buka meja ${profile.name}`}
      >
        <div className="h-9 w-9 overflow-hidden rounded-full">
          {imgSrc ? (
            <img src={imgSrc} alt={profile.name} className="h-full w-full object-cover object-top" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-sky-500/20 font-mono text-xs font-bold text-sky-200">
              {initials}
            </div>
          )}
        </div>
        <span
          className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#121621] ${
            profile.isConnected ? 'bg-emerald-400' : 'bg-slate-500'
          }`}
        />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#38d2ff]">
            {profile.name} · {profile.title}
          </span>
        </div>
        <div className="art-display mt-0.5 truncate text-[12px] font-semibold text-white">
          {profile.thought || profile.currentTask || 'AKTIF DI KRISTO GRAND HQ'}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 border-l border-white/10 pl-2">
        <button
          type="button"
          onClick={onOpenChat}
          className="flex h-7 w-7 items-center justify-center rounded border border-[#13aff0]/35 bg-[#13aff0]/12 text-sky-200 transition hover:bg-[#13aff0]/25"
          title={`Chat dengan ${profile.name}`}
        >
          <MessageSquare className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onOpenDesk}
          className="flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-white/[0.04] text-slate-300 transition hover:border-[#13aff0]/50 hover:text-white"
          title={`Detail meja ${profile.name}`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function App() {
  const [sessionToken, setSessionToken] = useState<string | null>(() => getSavedToken());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [state, setState] = useState<OfficeState | null>(null);
  const [booting, setBooting] = useState<boolean>(() => Boolean(getSavedToken()));

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [featuredAgent, setFeaturedAgent] = useState<AgentUsername>('priz');
  const [desktopView, setDesktopView] = useState<DesktopView>('studio');
  const [theme, setTheme] = useState<OfficeTheme>(() => loadInitialTheme());
  const [mobileTab, setMobileTab] = useState<MobileTab>('studio');
  const { canNativeInstall, promptInstall } = usePwaInstall();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const handleCycleTheme = () => {
    const next = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    setTheme(next);
    const label = next === 'sky' ? 'ArtStation Cyan' : next === 'amber' ? 'Warm Gold' : 'Emerald';
    showToast(`Tema warna: ${label}`);
  };

  const [deskUsername, setDeskUsername] = useState<AgentUsername | null>(null);
  const [taskModalMode, setTaskModalMode] = useState<'create' | 'edit' | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [museModalOpen, setMuseModalOpen] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [chatTarget, setChatTarget] = useState<ChatTarget | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('pair')) {
      saveToken(null);
      setSessionToken(null);
      setUser(null);
      setState(null);
      setBooting(false);
      return;
    }

    if (!sessionToken) {
      setBooting(false);
      return;
    }
    let cancelled = false;
    Promise.all([officeApi.me(), officeApi.getState()])
      .then(([meRes, officeState]) => {
        if (cancelled) return;
        setUser(meRes.user);
        setState(officeState);
      })
      .catch(() => {
        if (cancelled) return;
        saveToken(null);
        setSessionToken(null);
        setUser(null);
        setState(null);
      })
      .finally(() => {
        if (!cancelled) setBooting(false);
      });

    return () => {
      cancelled = true;
    };
  }, [sessionToken]);

  const handleStateSync = useCallback(
    (nextState: OfficeState, eventMeta?: { kind?: string; username?: string; name?: string }) => {
      setState(nextState);
      if (eventMeta?.kind === 'muse:online' && eventMeta.name) {
        showToast(`${eventMeta.name} terhubung live ke kantor`);
      } else if (eventMeta?.kind === 'muse:offline' && eventMeta.name) {
        showToast(`${eventMeta.name} terputus (offline)`);
      }
    },
    [showToast]
  );

  const handleSessionInvalid = useCallback(() => {
    saveToken(null);
    setSessionToken(null);
    setUser(null);
    setState(null);
  }, []);

  const { status: socketStatus, transport: syncTransport } = useOfficeSocket(
    user ? sessionToken : null,
    user ? user.username : null,
    handleStateSync,
    handleSessionInvalid
  );

  const handleLoginSuccess = (token: string, loggedUser: AuthUser, initialState: OfficeState) => {
    saveToken(token);
    setSessionToken(token);
    setUser(loggedUser);
    setState(initialState);
    showToast(`Masuk sebagai ${loggedUser.name}`);
  };

  const handleLogout = async () => {
    try {
      await officeApi.logout();
    } catch {
      // proceed with client logout
    }
    saveToken(null);
    setSessionToken(null);
    setUser(null);
    setState(null);
    setDeskUsername(null);
    setMuseModalOpen(false);
    setAvatarModalOpen(false);
  };

  const handleQuickStatus = async (username: AgentUsername, status: AgentStatus) => {
    const res = await officeApi.updateProfile(username, { status });
    setState(res.state);
  };

  const handleChangeActivity = async (username: AgentUsername, activity: AgentActivity) => {
    const res = await officeApi.updateProfile(username, { activity });
    setState(res.state);
    const labelMap: Record<AgentActivity, string> = {
      auto: 'Otomatis',
      working: 'Kerja di meja',
      sofa_tv: 'Nonton TV di sofa',
      lying: 'Baring / istirahat',
      gaming: 'Main game di ruang santai',
      coffee: 'Ngopi di pantry',
      balcony: 'Santai di balkon',
      meeting: 'Diskusi di ruang meeting',
      server: 'Cek Server Lab',
      cat: 'Main sama Mochi',
      tease: 'Ngegangguin partner',
      roaming: 'Keliling kantor',
    };
    const prof = state?.profiles.find((p) => p.username === username);
    const agentLabel =
      prof?.name || (username === 'priz' ? 'Priz' : username === 'zutta' ? 'Zutta' : username === 'rpgbot' ? 'XIlotlle' : username);
    showToast(`${agentLabel} → ${labelMap[activity]}`);
  };

  const handleSaveDesk = async (
    username: AgentUsername,
    patch: { status: AgentStatus; activity: AgentActivity; currentTask: string; lastCompleted: string; deskNote: string }
  ) => {
    const res = await officeApi.updateProfile(username, patch);
    setState(res.state);
  };

  const handleInstallApp = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      showToast('Kristo Office terpasang sebagai aplikasi!');
    } else if (outcome === 'manual') {
      showToast('Di HP: buka menu Browser → "Tambahkan ke Layar Utama" / "Install App"');
    }
  };

  const handleCreateTask = async (payload: {
    title: string;
    description: string;
    owner: AgentUsername;
    category: TaskCategory;
    priority: TaskPriority;
    columnStatus: TaskColumn;
    dueDate: string;
    resultSummary: string;
  }) => {
    const res = await officeApi.createTask(payload);
    setState(res.state);
  };

  const handleUpdateTask = async (
    id: number,
    patch: {
      title: string;
      description: string;
      owner: AgentUsername;
      category: TaskCategory;
      priority: TaskPriority;
      columnStatus: TaskColumn;
      dueDate: string;
      resultSummary: string;
    }
  ) => {
    const res = await officeApi.updateTask(id, patch);
    setState(res.state);
  };

  const handleMoveTask = async (task: OfficeTask, nextColumn: TaskColumn) => {
    const res = await officeApi.updateTask(task.id, { columnStatus: nextColumn });
    setState(res.state);
  };

  const handleAddTimeline = async (id: number, action: string) => {
    const res = await officeApi.addTaskTimeline(id, action);
    setState(res.state);
  };

  const handleDeleteTask = async (id: number) => {
    const res = await officeApi.deleteTask(id);
    setState(res.state);
  };

  const handlePostActivity = async (message: string) => {
    const res = await officeApi.postActivity(message);
    setState(res.state);
  };

  const handleUpdateFinance = async (patch: Partial<Omit<FinanceData, 'updatedAt'>>) => {
    const res = await officeApi.updateFinance(patch);
    setState(res.state);
  };

  const handleUpdateServer = async (patch: { isOnline?: boolean; pid?: number; note?: string }) => {
    const res = await officeApi.updateServerStatus(patch);
    setState(res.state);
  };

  const focusCameraOn = (preset: CameraPreset) => {
    setDesktopView('studio');
    setMobileTab('studio');
    setCameraPreset(preset);
    if (state?.profiles.some((p) => p.username === preset)) {
      setFeaturedAgent(preset as AgentUsername);
    }
  };

  if (booting) {
    return (
      <div className="office-backdrop flex min-h-screen items-center justify-center">
        <div className="glass-card flex items-center gap-3 px-5 py-4 text-sm text-slate-300">
          <span className="h-2.5 w-2.5 animate-ping rounded-full bg-[#13aff0]" />
          Memuat Kristo Office...
        </div>
      </div>
    );
  }

  if (!user || !state) {
    return <LoginScreen onSuccess={handleLoginSuccess} />;
  }

  const activeDeskProfile: AgentProfile | null =
    state.profiles.find((p) => p.username === deskUsername) || null;

  const selectedTask: OfficeTask | null =
    state.tasks.find((t) => t.id === selectedTaskId) || null;

  const featuredProfile: AgentProfile =
    state.profiles.find((p) => p.username === featuredAgent) || state.profiles[0];

  const liveOnlineCount = state.profiles.filter((p) => p.isConnected).length;

  const handleChangeView = (view: DesktopView) => {
    setDesktopView(view);
    if (view === 'studio') setMobileTab('studio');
    else if (view === 'tasks') setMobileTab('tasks');
    else if (view === 'team') setMobileTab('team');
    else setMobileTab('feed');
  };

  return (
    <AvatarProvider avatars={state.avatars}>
      <div
        className={`office-backdrop flex w-full max-w-[100vw] flex-col overflow-x-hidden lg:static lg:h-screen lg:overflow-hidden ${
          mobileTab === 'studio'
            ? 'fixed inset-0 h-[100dvh] overflow-hidden pb-[calc(3.8rem+env(safe-area-inset-bottom))] lg:pb-0'
            : 'min-h-[100dvh] pb-[calc(4.6rem+env(safe-area-inset-bottom))] lg:pb-0'
        }`}
      >
        {/* Minimalist ArtStation-Style Top Navigation Bar */}
        <TopBar
          user={user}
          profiles={state.profiles}
          taskCount={state.tasks.length}
          socketStatus={socketStatus}
          syncTransport={syncTransport}
          tunnel={state.tunnel}
          activeView={desktopView}
          onChangeView={handleChangeView}
          theme={theme}
          onCycleTheme={handleCycleTheme}
          canInstallApp={canNativeInstall}
          onInstallApp={handleInstallApp}
          onOpenMuseConnect={() => setMuseModalOpen(true)}
          onOpenCustomAvatars={() => setAvatarModalOpen(true)}
          onLogout={handleLogout}
        />

        {/* MAIN STAGE 1: CINEMATIC 3D HERO + FEATURED TEAM ROSTER SHELF (ArtStation Layout!) */}
        <div
          className={`${
            mobileTab === 'studio' ? 'flex' : 'hidden'
          } ${
            desktopView === 'studio' ? 'lg:flex' : 'lg:hidden'
          } min-h-0 flex-1 flex-col`}
        >
          {/* Full-Bleed Panoramic 3D Hero Stage (~75% Viewport Height) */}
          <div className="relative flex min-h-0 flex-1 flex-col bg-[#0d111a]">
            <Office3DScene
              profiles={state.profiles}
              tasks={state.tasks}
              finance={state.finance}
              serverStatus={state.serverStatus}
              cameraPreset={cameraPreset}
              onCameraPresetChange={(preset) => {
                setCameraPreset(preset);
                if (state.profiles.some((p) => p.username === preset)) {
                  setFeaturedAgent(preset as AgentUsername);
                }
              }}
              expanded={true}
              onToggleExpand={() => setDesktopView('tasks')}
              onSelectAgent={(who) => {
                setFeaturedAgent(who);
                setCameraPreset(who);
                setDeskUsername(who);
              }}
              onChangeActivity={handleChangeActivity}
              onPetCat={() => showToast('Mochi mengeong manja di kantor~ 🐾')}
              onNotify={(msg) => showToast(msg)}
            />

            {/* Floating Bottom-Left Hero Spotlight Overlay (ArtStation "MAXIMILIAN DEGEN" style) */}
            {featuredProfile && (
              <HeroSpotlightBadge
                profile={featuredProfile}
                onOpenChat={() => setChatTarget(featuredProfile.username)}
                onOpenDesk={() => setDeskUsername(featuredProfile.username)}
              />
            )}
          </div>

          {/* Signature ArtStation Bottom Roster Shelf ("TIM KANTOR AKTIF" — Chamfered Spotlight + Circular Arc Rings) */}
          <div className="hidden lg:block">
            <FeaturedTeamRoster
              profiles={state.profiles}
              featuredUsername={featuredAgent}
              onSelectFeatured={(who) => {
                setFeaturedAgent(who);
                setCameraPreset(who);
              }}
              onOpenChat={(who) => setChatTarget(who)}
              onOpenDesk={(who) => setDeskUsername(who)}
              onResetOverview={() => setCameraPreset('overview')}
            />
          </div>
        </div>

        {/* MAIN STAGE 2: PAPAN TUGAS (Full-Space Kanban Board + Live Activity Feed) */}
        <main
          className={`${
            mobileTab === 'tasks' ? 'flex' : 'hidden'
          } ${
            desktopView === 'tasks' ? 'lg:grid' : 'lg:hidden'
          } min-h-0 flex-1 flex-col gap-3 p-3 lg:grid-cols-12 lg:p-4`}
        >
          <div className="flex min-h-0 flex-1 flex-col lg:col-span-8 xl:col-span-9">
            <KanbanBoard
              tasks={state.tasks}
              onCreateClick={() => {
                setSelectedTaskId(null);
                setTaskModalMode('create');
              }}
              onSelectTask={(task) => {
                setSelectedTaskId(task.id);
                setTaskModalMode('edit');
              }}
              onMoveTask={handleMoveTask}
            />
          </div>
          <div className="hidden min-h-0 flex-col lg:col-span-4 lg:flex xl:col-span-3">
            <ActivityFeed
              activities={state.activities}
              currentUser={user}
              onPostActivity={handlePostActivity}
            />
          </div>
        </main>

        {/* MAIN STAGE 3: TIM & PROFIL (ArtStation Spotlight Roster + Detailed 11-AI Cards) */}
        <section
          aria-label="Profil Tim Lengkap"
          className={`${
            mobileTab === 'team' ? 'flex' : 'hidden'
          } ${
            desktopView === 'team' ? 'lg:flex' : 'lg:hidden'
          } min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 lg:p-4`}
        >
          <div className="overflow-hidden rounded-[14px] border border-white/10">
            <FeaturedTeamRoster
              profiles={state.profiles}
              featuredUsername={featuredAgent}
              onSelectFeatured={(who) => focusCameraOn(who as CameraPreset)}
              onOpenChat={(who) => setChatTarget(who)}
              onOpenDesk={(who) => setDeskUsername(who)}
              onResetOverview={() => focusCameraOn('overview')}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {state.profiles
              .filter((p) => ['priz', 'zutta', 'rpgbot'].includes(p.username))
              .map((profile) => (
                <ProfileCard
                  key={profile.username}
                  profile={profile}
                  currentUser={user}
                  isCameraFocused={cameraPreset === profile.username}
                  onFocus3D={(who) => focusCameraOn(who as CameraPreset)}
                  onOpenChat={(who) => setChatTarget(who)}
                  onOpenDesk={(p) => setDeskUsername(p.username)}
                  onQuickStatus={handleQuickStatus}
                />
              ))}
          </div>

          {state.profiles.some((p) => !['priz', 'zutta', 'rpgbot'].includes(p.username)) && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {state.profiles
                .filter((p) => !['priz', 'zutta', 'rpgbot'].includes(p.username))
                .map((profile) => {
                  const isLive = profile.isConnected;
                  return (
                    <div
                      key={profile.username}
                      className="glass-card flex items-center justify-between gap-2 px-3 py-2"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <AvatarBadge
                          username={profile.username}
                          status={isLive ? profile.status : 'offline'}
                          museConnected={profile.museConnected}
                          size="sm"
                          dimWhenOffline
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-semibold text-white">{profile.name}</span>
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                isLive ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]' : 'bg-slate-600'
                              }`}
                            />
                          </div>
                          <div className="truncate font-mono text-[9.5px] text-slate-400">{profile.title}</div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => focusCameraOn(profile.username as CameraPreset)}
                          className="btn-glass flex h-7 w-7 items-center justify-center rounded-[8px] text-slate-300 hover:text-white"
                          title={`Lihat ${profile.name} di 3D Studio`}
                          aria-label={`Fokus 3D ke ${profile.name}`}
                        >
                          <Focus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setChatTarget(profile.username)}
                          className="btn-glass flex h-7 w-7 items-center justify-center rounded-[8px] border-[#13aff0]/35 bg-[#13aff0]/10 text-sky-200 hover:border-[#13aff0]/60"
                          title={`Chat dengan ${profile.name}`}
                          aria-label={`Chat dengan ${profile.name}`}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeskUsername(profile.username)}
                          className="btn-glass flex h-7 w-7 items-center justify-center rounded-[8px] text-slate-300"
                          title={`Detail & tugas ${profile.name}`}
                          aria-label={`Detail ${profile.name}`}
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </section>

        {/* MAIN STAGE 4: OPERASIONAL (Keuangan PR.SOCIAL + Server Downloader + Live Activity Feed) */}
        <section
          aria-label="Operasional, Keuangan, dan Server"
          className={`${
            mobileTab === 'feed' ? 'flex' : 'hidden'
          } ${
            desktopView === 'ops' ? 'lg:grid' : 'lg:hidden'
          } min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3 lg:grid-cols-12 lg:overflow-hidden lg:p-4`}
        >
          <div className="flex flex-col gap-3 lg:col-span-7 xl:col-span-8">
            <IncomePanel finance={state.finance} onUpdate={handleUpdateFinance} />
            <ServerStatusCard
              server={state.serverStatus}
              onFocus3D={() => focusCameraOn('server')}
              onUpdate={handleUpdateServer}
            />
          </div>
          <div className="flex min-h-[320px] flex-1 flex-col lg:col-span-5 lg:min-h-0 xl:col-span-4">
            <ActivityFeed
              activities={state.activities}
              currentUser={user}
              onPostActivity={handlePostActivity}
            />
          </div>
        </section>

        {/* Mobile Native Bottom Tab Navigation (< 1024px) */}
        <MobileBottomNav
          activeTab={mobileTab}
          onChange={(tab) => {
            setMobileTab(tab);
            setDesktopView(tab === 'feed' ? 'ops' : tab);
          }}
          liveCount={liveOnlineCount}
          totalCount={Math.max(2, state.profiles.length)}
          taskCount={state.tasks.length}
        />

        {/* Desk & Activity Log Drawer */}
        <DeskDrawer
          profile={activeDeskProfile}
          activities={state.activities}
          currentUser={user}
          onClose={() => setDeskUsername(null)}
          onStateChange={(next) => setState(next)}
          onSave={handleSaveDesk}
        />

        {/* Task Modal */}
        <TaskModal
          mode={taskModalMode}
          task={selectedTask}
          onClose={() => {
            setTaskModalMode(null);
            setSelectedTaskId(null);
          }}
          onCreate={handleCreateTask}
          onUpdate={handleUpdateTask}
          onAddTimeline={handleAddTimeline}
          onDelete={handleDeleteTask}
        />

        {/* Muse Connect, Public Tunnel, Security & Discord Bridge Modal */}
        <MuseConnectModal
          open={museModalOpen}
          currentUser={user}
          profiles={state.profiles}
          tunnel={state.tunnel}
          discord={state.discord}
          supportsWs={syncTransport === 'ws'}
          onClose={() => setMuseModalOpen(false)}
          onStateChange={(next) => setState(next)}
        />

        {/* Agent Chat Modal */}
        <AgentChatModal
          open={chatTarget !== null}
          initialTarget={chatTarget || 'priz'}
          profiles={state.profiles}
          onClose={() => setChatTarget(null)}
        />

        {/* Custom Character Avatar Upload Modal */}
        <CustomAvatarModal
          open={avatarModalOpen}
          currentUser={user}
          onClose={() => setAvatarModalOpen(false)}
          onStateChange={(next) => {
            setState(next);
            showToast('Foto karakter diperbarui secara real-time');
          }}
        />

        {/* Live Toast (ArtStation Cyan Obsidian Style) */}
        {toast && (
          <div className="pointer-events-none fixed bottom-20 right-4 z-50 flex items-center gap-2 rounded-lg border border-[#13aff0]/45 bg-[#121723]/95 px-4 py-2.5 text-xs font-medium text-sky-100 shadow-[0_12px_36px_rgba(19,175,240,0.32)] backdrop-blur-xl lg:bottom-5 lg:right-5">
            <Radio className="h-3.5 w-3.5 text-[#13aff0]" />
            <span>{toast}</span>
          </div>
        )}
      </div>
    </AvatarProvider>
  );
}

export default App;
