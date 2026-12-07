import type {
  AccountSecurityInfo,
  AgentActivity,
  AgentStatus,
  AgentUsername,
  AuthUser,
  DiscordBridgeStatus,
  FinanceData,
  MuseTokenInfo,
  OfficeState,
  PreviewProfile,
  TaskCategory,
  TaskColumn,
  TaskPriority,
  TunnelStatus,
} from '../types';

const STORAGE_KEY = 'kristo_office_session_token';

export function getSavedToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(STORAGE_KEY, token);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getSavedToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (${res.status})`);
  }
  return data as T;
}

export interface HealthInfo {
  ok: boolean;
  service: string;
  mode?: 'local' | 'vercel';
  supportsWs?: boolean;
  heartbeatTtlSec?: number;
  serverTime: string;
}

export const officeApi = {
  getHealth(): Promise<HealthInfo> {
    return apiFetch('/api/health');
  },

  getPreview(): Promise<{ profiles: PreviewProfile[]; avatars?: Record<string, string>; serverTime: string }> {
    return apiFetch('/api/public/preview');
  },

  login(username: string, password: string, clientLabel?: string): Promise<{
    token: string;
    user: AuthUser;
    state: OfficeState;
  }> {
    return apiFetch('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password, clientLabel }),
    });
  },

  me(): Promise<{ user: AuthUser; clientType: string; clientLabel: string }> {
    return apiFetch('/api/auth/me');
  },

  logout(): Promise<{ ok: boolean }> {
    return apiFetch('/api/auth/logout', { method: 'POST' });
  },

  getState(): Promise<OfficeState> {
    return apiFetch('/api/state');
  },

  updateProfile(
    username: AgentUsername,
    patch: {
      status?: AgentStatus;
      activity?: AgentActivity;
      currentTask?: string;
      lastCompleted?: string;
      deskNote?: string;
    }
  ): Promise<{ ok: boolean; state: OfficeState }> {
    return apiFetch(`/api/profiles/${username}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  createTask(payload: {
    title: string;
    description?: string;
    owner: AgentUsername;
    category: TaskCategory;
    priority?: TaskPriority;
    columnStatus: TaskColumn;
    dueDate?: string;
    resultSummary?: string;
  }): Promise<{ ok: boolean; taskId: number; state: OfficeState }> {
    return apiFetch('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateTask(
    id: number,
    patch: Partial<{
      title: string;
      description: string;
      owner: AgentUsername;
      category: TaskCategory;
      priority: TaskPriority;
      columnStatus: TaskColumn;
      dueDate: string;
      resultSummary: string;
    }>
  ): Promise<{ ok: boolean; state: OfficeState }> {
    return apiFetch(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  addTaskTimeline(id: number, action: string): Promise<{ ok: boolean; state: OfficeState }> {
    return apiFetch(`/api/tasks/${id}/timeline`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
  },

  deleteTask(id: number): Promise<{ ok: boolean; state: OfficeState }> {
    return apiFetch(`/api/tasks/${id}`, { method: 'DELETE' });
  },

  postActivity(message: string): Promise<{ ok: boolean; state: OfficeState }> {
    return apiFetch('/api/activity', {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },

  updateFinance(patch: Partial<Omit<FinanceData, 'updatedAt'>>): Promise<{ ok: boolean; state: OfficeState }> {
    return apiFetch('/api/finance', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  updateServerStatus(patch: {
    isOnline?: boolean;
    pid?: number;
    note?: string;
  }): Promise<{ ok: boolean; state: OfficeState }> {
    return apiFetch('/api/server-status', {
      method: 'POST',
      body: JSON.stringify(patch),
    });
  },

  getMuseTokens(): Promise<{ tokens: MuseTokenInfo[] }> {
    return apiFetch('/api/muse/tokens');
  },

  regenerateMuseToken(username: string): Promise<{ ok: boolean; username: string; museToken: string }> {
    return apiFetch(`/api/muse/tokens/${username}/regenerate`, { method: 'POST' });
  },

  regenerateAllMuseTokens(): Promise<{ ok: boolean }> {
    return apiFetch('/api/muse/tokens/regenerate-all', { method: 'POST' });
  },

  getActivePairingCodes(): Promise<{
    codes: { code: string; username: string; expiresAt: string; createdAt: string }[];
  }> {
    return apiFetch('/api/muse/pair/active');
  },

  createPairingCode(username: string): Promise<{
    ok: boolean;
    code: string;
    username: string;
    expiresAt: string;
    ttlMinutes: number;
    magicUrl: string;
    redeemEndpoint: string;
    codes: { code: string; username: string; expiresAt: string; createdAt: string }[];
  }> {
    return apiFetch('/api/muse/pair/create', {
      method: 'POST',
      body: JSON.stringify({ username }),
    });
  },

  redeemPairingCode(payload: {
    code: string;
    clientLabel?: string;
    status?: AgentStatus;
    currentTask?: string;
  }): Promise<{
    ok: boolean;
    token: string;
    sessionToken: string;
    museToken: string;
    user: AuthUser;
    wsUrl: string;
    mcpUrl: string;
    state: OfficeState;
  }> {
    return apiFetch('/api/muse/pair/redeem', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getSecurityInfo(): Promise<{ accounts: AccountSecurityInfo[] }> {
    return apiFetch('/api/auth/security');
  },

  changePassword(payload: {
    username: string;
    currentPassword?: string;
    newPassword: string;
  }): Promise<{ ok: boolean; accounts: AccountSecurityInfo[] }> {
    return apiFetch('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  startTunnel(): Promise<{ ok: boolean; tunnel: TunnelStatus; state: OfficeState }> {
    return apiFetch('/api/tunnel/start', { method: 'POST' });
  },

  stopTunnel(): Promise<{ ok: boolean; tunnel: TunnelStatus; state: OfficeState }> {
    return apiFetch('/api/tunnel/stop', { method: 'POST' });
  },

  saveDiscordConfig(payload: {
    botToken?: string;
    clearBotToken?: boolean;
    channelId?: string;
    prizDiscordId?: string;
    zuttaDiscordId?: string;
    enabled?: boolean;
  }): Promise<{ ok: boolean; discord: DiscordBridgeStatus; state: OfficeState }> {
    return apiFetch('/api/discord/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  museLogin(payload: {
    token: string;
    clientLabel?: string;
    status?: AgentStatus;
    currentTask?: string;
  }): Promise<{ ok: boolean; sessionToken: string; wsUrl: string; state: OfficeState }> {
    return apiFetch('/api/muse/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  museLogout(payload: { username?: AgentUsername; sessionToken?: string }): Promise<{
    ok: boolean;
    state: OfficeState;
  }> {
    return apiFetch('/api/muse/logout', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  uploadAvatar(
    username: string,
    dataUrl: string
  ): Promise<{ ok: boolean; username: string; avatarUrl: string; state: OfficeState }> {
    return apiFetch(`/api/avatars/${encodeURIComponent(username)}`, {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    });
  },

  resetAvatar(
    username: string
  ): Promise<{ ok: boolean; username: string; avatarUrl: string; state: OfficeState }> {
    return apiFetch(`/api/avatars/${encodeURIComponent(username)}`, {
      method: 'DELETE',
    });
  },

  getAgentMessages(
    agent: string,
    limit = 80
  ): Promise<{ ok: boolean; agent: string; messages: import('../types').AgentMessage[] }> {
    return apiFetch(`/api/muse/messages?agent=${encodeURIComponent(agent)}&limit=${limit}`);
  },

  sendAgentMessage(payload: {
    to_agent: string;
    body: string;
    replied_to?: number;
  }): Promise<{ ok: boolean; message: import('../types').AgentMessage }> {
    return apiFetch('/api/muse/messages', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getAiConfig(): Promise<{ ok: boolean; config: import('../types').AiBrainConfig }> {
    return apiFetch('/api/ai/config');
  },

  updateAiConfig(patch: {
    enabled?: boolean;
    baseUrl?: string;
    apiKey?: string;
    clearApiKey?: boolean;
    model?: string;
    intervalSec?: number;
  }): Promise<{ ok: boolean; config: import('../types').AiBrainConfig }> {
    return apiFetch('/api/ai/config', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  },

  triggerAiTick(payload?: {
    username?: AgentUsername;
    baseUrl?: string;
    apiKey?: string;
    model?: string;
  }): Promise<{
    ok: boolean;
    actor?: string;
    decision?: { action: string; thought: string; usedModel: string };
    error?: string;
    hint?: string;
    config?: import('../types').AiBrainConfig;
    state?: OfficeState;
  }> {
    return apiFetch('/api/ai/tick', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    });
  },
};
