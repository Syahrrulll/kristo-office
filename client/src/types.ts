export type UserRole = 'owner' | 'bos' | 'karyawan' | 'rpg';
export type Core3DAgentUsername = 'priz' | 'zutta' | 'rpgbot';
export type AgentUsername =
  | Core3DAgentUsername
  | 'sinsuke'
  | 'kachina'
  | 'astrez'
  | 'morry'
  | 'kenzaki'
  | 'admin_sosmed'
  | 'pencari_desain'
  | 'teknisi_kantor';
export type AgentStatus = 'active' | 'waiting' | 'offline';
export type AgentActivity =
  | 'auto'
  | 'working'
  | 'sofa_tv'
  | 'lying'
  | 'gaming'
  | 'coffee'
  | 'balcony'
  | 'meeting'
  | 'server'
  | 'cat'
  | 'tease'
  | 'roaming';
export type TaskCategory = 'jasa-web' | 'pr-social' | 'proyek-baru';
export type TaskPriority = 'tinggi' | 'sedang' | 'rendah';
export type TaskColumn = 'antrean' | 'dikerjakan' | 'selesai';
export type ConnectionMode = 'ws' | 'heartbeat' | 'none';

export interface AuthUser {
  username: string;
  name: string;
  role: UserRole;
  title: string;
  avatarUrl?: string;
}

export interface ActiveClientInfo {
  type: 'web' | 'muse';
  label: string;
  connectedAt: string;
  lastSeenAt: string;
}

export interface AgentProfile {
  username: AgentUsername;
  name: string;
  role: UserRole;
  title: string;
  avatarUrl?: string;
  status: AgentStatus;
  activity?: AgentActivity;
  thought?: string;
  actionSource?: 'auto' | 'ai' | 'manual';
  actionUntil?: string | null;
  currentTask: string;
  lastCompleted: string;
  deskNote: string;
  lastActiveAt: string;
  museConnected: boolean;
  webConnected: boolean;
  isConnected: boolean;
  connectionMode?: ConnectionMode;
  activeConnectionCount: number;
  activeClients: ActiveClientInfo[];
}

export interface PreviewProfile {
  username: AgentUsername;
  name: string;
  role: UserRole;
  title: string;
  avatarUrl?: string;
  status: AgentStatus;
  activity?: AgentActivity;
  thought?: string;
  actionSource?: 'auto' | 'ai' | 'manual';
  actionUntil?: string | null;
  currentTask: string;
  lastActiveAt: string;
  museConnected: boolean;
  webConnected: boolean;
  isConnected: boolean;
  connectionMode?: ConnectionMode;
}

export interface TaskTimelineEntry {
  id: number;
  taskId: number;
  actor: string;
  action: string;
  createdAt: string;
}

export interface OfficeTask {
  id: number;
  title: string;
  description: string;
  owner: AgentUsername;
  category: TaskCategory;
  priority: TaskPriority;
  columnStatus: TaskColumn;
  dueDate: string;
  resultSummary: string;
  position: number;
  createdAt: string;
  updatedAt: string;
  timeline: TaskTimelineEntry[];
}

export interface ActivityEntry {
  id: number;
  actor: string;
  actorRole: string;
  message: string;
  eventType: string;
  createdAt: string;
}

export interface FinanceData {
  balance: number;
  currency: 'IDR' | 'USD';
  completedToday: number;
  pendingReview: number;
  totalPaid: number;
  updatedAt: string;
}

export interface AgentMessage {
  id: number;
  to_agent: string;
  sender: string;
  body: string;
  created_at: string;
  read_at: string | null;
  read_by: string[];
  replied_to: number | null;
}

export interface AiBrainConfig {
  enabled: boolean;
  baseUrl: string;
  hasApiKey: boolean;
  apiKeyMasked: string;
  model: string;
  intervalSec: number;
  lastTickAt: string | null;
  lastActor: string;
  lastModelUsed: string;
  lastError: string;
}

export interface ServerStatusData {
  name: string;
  isOnline: boolean;
  pid: number;
  lastHeartbeat: string;
  note: string;
}

export interface TunnelStatus {
  status: 'stopped' | 'starting' | 'running' | 'error';
  publicUrl: string;
  wsUrl: string;
  startedAt: string | null;
  lastError: string;
  binaryReady: boolean;
}

export interface DiscordBridgeStatus {
  status: 'stopped' | 'connecting' | 'connected' | 'error';
  botTag: string;
  lastError: string;
  enabled: boolean;
  hasBotToken: boolean;
  channelId: string;
  prizDiscordId: string;
  zuttaDiscordId: string;
}

export interface AccountSecurityInfo {
  username: string;
  name: string;
  role: UserRole;
  title: string;
  passwordChanged: boolean;
}

export interface OfficeState {
  profiles: AgentProfile[];
  avatars?: Record<string, string>;
  tasks: OfficeTask[];
  activities: ActivityEntry[];
  finance: FinanceData;
  serverStatus: ServerStatusData;
  tunnel?: TunnelStatus | null;
  discord?: DiscordBridgeStatus | null;
  serverTime: string;
}

export interface MuseTokenInfo {
  username: string;
  name: string;
  role: UserRole;
  title: string;
  museToken: string;
  activeSessions: {
    clientType: 'web' | 'muse';
    clientLabel: string;
    connectedAt: string;
    lastSeenAt: string;
  }[];
}
