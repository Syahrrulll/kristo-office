import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, ChevronDown, Focus, Maximize2, MessageSquare, Radio, SlidersHorizontal } from 'lucide-react';
import { ActivityFeed } from './components/ActivityFeed';
import { AgentChatModal, type ChatTarget } from './components/AgentChatModal';
import { AvatarBadge } from './components/AvatarBadge';
import { CustomAvatarModal } from './components/CustomAvatarModal';
import { DeskDrawer } from './components/DeskDrawer';
import { IncomePanel } from './components/IncomePanel';
import { KanbanBoard } from './components/KanbanBoard';
import { LoginScreen } from './components/LoginScreen';
import { MobileBottomNav, type MobileTab } from './components/MobileBottomNav';
import { MuseConnectModal } from './components/MuseConnectModal';
import { Office3DScene, type CameraPreset } from './components/Office3DScene';
import { ProfileCard } from './components/ProfileCard';
import { ServerStatusCard } from './components/ServerStatusCard';
import { TaskModal } from './components/TaskModal';
import { TopBar, type OfficeTheme, type Studio3DMode } from './components/TopBar';
import { useOfficeSocket } from './hooks/useOfficeSocket';
import { usePwaInstall } from './hooks/usePwaInstall';
import { getSavedToken, officeApi, saveToken } from './lib/api';
import { AvatarProvider } from './lib/avatars';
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

const STUDIO_MODE_KEY = 'kristo_office_3d_mode';
const THEME_KEY = 'kristo_office_theme';
const THEMES: OfficeTheme[] = ['amber', 'emerald', 'sky'];

function loadInitialTheme(): OfficeTheme {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'amber' || saved === 'emerald' || saved === 'sky') return saved;
  } catch {
    // ignore
  }
  return 'amber';
}

function loadInitial3DMode(): Studio3DMode {
  try {
    const saved = localStorage.getItem(STUDIO_MODE_KEY);
    if (saved === 'collapsed' || saved === 'compact' || saved === 'expanded') return saved;
  } catch {
    // ignore
  }
  return 'compact';
}

export function App() {
  const [sessionToken, setSessionToken] = useState<string | null>(() => getSavedToken());
  const [user, setUser] = useState<AuthUser | null>(null);
  const [state, setState] = useState<OfficeState | null>(null);
  const [booting, setBooting] = useState<boolean>(() => Boolean(getSavedToken()));

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [studio3DMode, setStudio3DMode] = useState<Studio3DMode>(() => loadInitial3DMode());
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
    const label = next === 'amber' ? 'Warm Gold' : next === 'emerald' ? 'Emerald' : 'Obsidian Sky';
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

  const update3DMode = useCallback((next: Studio3DMode) => {
    setStudio3DMode(next);
    try {
      localStorage.setItem(STUDIO_MODE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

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
    const agentLabel = prof?.name || (username === 'priz' ? 'Priz' : username === 'zutta' ? 'Zutta' : username === 'rpgbot' ? 'XIlotlle' : username);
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
    if (studio3DMode === 'collapsed') {
      update3DMode('compact');
    }
    setMobileTab('studio');
    setCameraPreset(preset);
  };

  if (booting) {
    return (
      <div className="office-backdrop flex min-h-screen items-center justify-center">
        <div className="glass-card flex items-center gap-3 px-5 py-4 text-sm text-zinc-300">
          <span className="h-2.5 w-2.5 animate-ping rounded-full bg-violet-400" />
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

  const liveOnlineCount = state.profiles.filter((p) => p.isConnected).length;

  return (
    <AvatarProvider avatars={state.avatars}>
      <div
        className={`office-backdrop flex w-full max-w-[100vw] flex-col gap-1.5 overflow-x-hidden px-1.5 pt-[max(0.45rem,env(safe-area-inset-top))] sm:gap-2.5 sm:p-3.5 lg:static lg:h-screen lg:overflow-hidden lg:p-3.5 ${
          mobileTab === 'studio'
            ? 'fixed inset-0 h-[100dvh] overflow-hidden pb-[calc(4.05rem+env(safe-area-inset-bottom))]'
            : 'min-h-[100dvh] pb-[calc(5rem+env(safe-area-inset-bottom))]'
        }`}
      >
        {/* Bar Atas */}
        <div className="shrink-0">
          <TopBar
            user={user}
            profiles={state.profiles}
            socketStatus={socketStatus}
            syncTransport={syncTransport}
            tunnel={state.tunnel}
            studio3DMode={studio3DMode}
            theme={theme}
            onCycleTheme={handleCycleTheme}
            canInstallApp={canNativeInstall}
            onInstallApp={handleInstallApp}
            onToggle3DMode={() =>
              update3DMode(studio3DMode === 'collapsed' ? 'compact' : 'collapsed')
            }
            onOpenMuseConnect={() => setMuseModalOpen(true)}
            onOpenCustomAvatars={() => setAvatarModalOpen(true)}
            onLogout={handleLogout}
          />
        </div>

        {/* Baris 1: KARTU PROFIL TIM UTAMA (Priz, Zutta, XIlotlle) + Strip 8 Agen Baru */}
        <section
          className={`${
            mobileTab === 'team' ? 'flex flex-col' : 'hidden lg:flex lg:flex-col'
          } shrink-0 gap-2`}
          aria-label="Profil Tim"
        >
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {state.profiles
              .filter((p) => ['priz', 'zutta', 'rpgbot'].includes(p.username))
              .map((profile) => (
                <ProfileCard
                  key={profile.username}
                  profile={profile}
                  currentUser={user}
                  isCameraFocused={studio3DMode !== 'collapsed' && cameraPreset === profile.username}
                  onFocus3D={(who) => focusCameraOn(who as CameraPreset)}
                  onOpenChat={(who) => setChatTarget(who)}
                  onOpenDesk={(p) => setDeskUsername(p.username)}
                  onQuickStatus={handleQuickStatus}
                />
              ))}
          </div>

          {state.profiles.some((p) => !['priz', 'zutta', 'rpgbot'].includes(p.username)) && (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
              {state.profiles
                .filter((p) => !['priz', 'zutta', 'rpgbot'].includes(p.username))
                .map((profile) => {
                  const isLive = profile.isConnected;
                  return (
                    <div
                      key={profile.username}
                      className="glass-card flex items-center justify-between gap-2 px-2.5 py-1.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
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
                                isLive ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]' : 'bg-zinc-600'
                              }`}
                            />
                          </div>
                          <div className="truncate font-mono text-[9.5px] text-zinc-400">{profile.title}</div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => focusCameraOn(profile.username as CameraPreset)}
                          className="btn-glass flex h-6 w-6 items-center justify-center rounded-[8px] text-zinc-300 hover:text-white"
                          title={`Lihat ${profile.name} di 3D Studio`}
                          aria-label={`Fokus 3D ke ${profile.name}`}
                        >
                          <Focus className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setChatTarget(profile.username)}
                          className="btn-glass flex h-6 w-6 items-center justify-center rounded-[8px] border-amber-400/30 bg-amber-500/10 text-amber-200 hover:border-amber-400/60"
                          title={`Chat dengan ${profile.name}`}
                          aria-label={`Chat dengan ${profile.name}`}
                        >
                          <MessageSquare className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeskUsername(profile.username)}
                          className="btn-glass flex h-6 w-6 items-center justify-center rounded-[8px] text-zinc-300"
                          title={`Detail & tugas ${profile.name}`}
                          aria-label={`Detail ${profile.name}`}
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </section>

        {/* Baris 2 (Tengah, Area Terbesar): Collapsible 3D Studio + Papan Tugas 3 Kolom + Feed Aktivitas */}
        <main className="flex min-h-0 flex-1 flex-col gap-2.5 lg:grid lg:grid-cols-12">
          <div
            className={`${
              mobileTab === 'studio' || mobileTab === 'tasks' ? 'flex flex-1' : 'hidden lg:flex'
            } min-h-0 flex-col gap-2.5 lg:col-span-8 xl:col-span-9`}
          >
            {/* Collapsible 3D Studio Panel (Mobile: TRUE 100% remaining fullscreen height!) */}
            <div
              className={`${
                mobileTab === 'studio' ? 'flex flex-1' : 'hidden lg:flex'
              } min-h-0 flex-col ${
                studio3DMode === 'collapsed'
                  ? 'lg:flex-none lg:shrink-0'
                  : studio3DMode === 'expanded'
                  ? 'lg:h-auto lg:flex-1'
                  : 'lg:h-[225px] lg:flex-none lg:shrink-0'
              }`}
            >
              {studio3DMode === 'collapsed' && (
                <div className="glass-card hidden shrink-0 items-center justify-between gap-2 px-3.5 py-2 lg:flex">
                  <div className="flex items-center gap-2.5">
                    <Box className="h-3.5 w-3.5 text-violet-400" />
                    <span className="label-caps">3D Studio Kantor</span>
                    <span className="hidden font-mono text-[10px] text-zinc-500 sm:inline">
                      · Diciutkan ({liveOnlineCount}/2 karakter terhubung)
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => update3DMode('compact')}
                      className="btn-glass flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium"
                    >
                      <ChevronDown className="h-3.5 w-3.5 text-violet-300" />
                      Buka 3D
                    </button>
                    <button
                      type="button"
                      onClick={() => update3DMode('expanded')}
                      className="btn-purple flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium"
                    >
                      <Maximize2 className="h-3 w-3" />
                      Fokus 3D
                    </button>
                  </div>
                </div>
              )}

              {(studio3DMode !== 'collapsed' || mobileTab === 'studio') && (
                <div
                  className={`${
                    studio3DMode === 'collapsed' ? 'flex lg:hidden' : 'flex'
                  } min-h-0 flex-1 flex-col`}
                >
                  <Office3DScene
                    profiles={state.profiles}
                    tasks={state.tasks}
                    finance={state.finance}
                    serverStatus={state.serverStatus}
                    cameraPreset={cameraPreset}
                    onCameraPresetChange={setCameraPreset}
                    expanded={studio3DMode === 'expanded'}
                    onToggleExpand={() =>
                      update3DMode(studio3DMode === 'expanded' ? 'compact' : 'expanded')
                    }
                    onCollapse={() => update3DMode('collapsed')}
                    onSelectAgent={(who) => {
                      setCameraPreset(who);
                      setDeskUsername(who);
                    }}
                    onChangeActivity={handleChangeActivity}
                    onPetCat={() => showToast('Mochi mengeong manja di kantor~ 🐾')}
                    onNotify={(msg) => showToast(msg)}
                  />
                </div>
              )}
            </div>

            {/* Papan Tugas 3 Kolom */}
            {studio3DMode !== 'expanded' && (
              <div
                className={`${
                  mobileTab === 'tasks' ? 'flex' : 'hidden lg:flex'
                } min-h-0 flex-1 flex-col`}
              >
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
            )}
          </div>

          {/* Right Column: Full-height Real-Time Activity Feed */}
          <div
            className={`${
              mobileTab === 'feed' ? 'flex' : 'hidden lg:flex'
            } min-h-0 flex-col lg:col-span-4 xl:col-span-3`}
          >
            <ActivityFeed
              activities={state.activities}
              currentUser={user}
              onPostActivity={handlePostActivity}
            />
          </div>
        </main>

        {/* Baris 3 (Bawah): Panel Pemasukan PR.SOCIAL + Status Server Downloader */}
        <footer
          className={`${
            mobileTab === 'feed' ? 'grid' : 'hidden lg:grid'
          } shrink-0 grid-cols-1 gap-2.5 lg:grid-cols-12`}
        >
          <div className="lg:col-span-8 xl:col-span-9">
            <IncomePanel finance={state.finance} onUpdate={handleUpdateFinance} />
          </div>
          <div className="lg:col-span-4 xl:col-span-3">
            <ServerStatusCard
              server={state.serverStatus}
              onFocus3D={() => focusCameraOn('server')}
              onUpdate={handleUpdateServer}
            />
          </div>
        </footer>

        {/* Mobile Native Bottom Tab Navigation (< 1024px) */}
        <MobileBottomNav
          activeTab={mobileTab}
          onChange={setMobileTab}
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

        {/* Agent Chat Modal (Kristo <-> Priz / Zutta / XIlotlle / Broadcast) */}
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

        {/* Live Toast */}
        {toast && (
          <div className="pointer-events-none fixed bottom-20 right-4 z-50 flex items-center gap-2 rounded-[14px] border border-violet-400/45 bg-[#14111d]/95 px-4 py-2.5 text-xs font-medium text-violet-100 shadow-[0_12px_36px_rgba(124,58,237,0.4)] backdrop-blur-xl lg:bottom-5 lg:right-5">
            <Radio className="h-3.5 w-3.5 text-violet-400" />
            <span>{toast}</span>
          </div>
        )}
      </div>
    </AvatarProvider>
  );
}

export default App;
