import { useEffect, useRef, useState } from 'react';
import { officeApi, type HealthInfo } from '../lib/api';
import type { OfficeState, PreviewProfile } from '../types';

export type SocketStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
export type SyncTransport = 'ws' | 'poll';

let cachedHealthPromise: Promise<HealthInfo> | null = null;

export function getServerHealthOnce(): Promise<HealthInfo> {
  if (!cachedHealthPromise) {
    cachedHealthPromise = officeApi.getHealth().catch(() => ({
      ok: true,
      service: 'kristo-office',
      mode: 'local',
      supportsWs: ['localhost', '127.0.0.1'].includes(window.location.hostname),
      heartbeatTtlSec: 65,
      serverTime: new Date().toISOString(),
    }));
  }
  return cachedHealthPromise;
}

function buildWsUrl(query: string): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws?${query}`;
}

export function useOfficeSocket(
  sessionToken: string | null,
  username: string | null,
  onStateSync: (state: OfficeState, eventMeta?: { kind?: string; username?: string; name?: string }) => void,
  onSessionInvalid: () => void
) {
  // Start as 'connected' when sessionToken is present because dashboard state is already hydrated over HTTPS;
  // prevents brief "MENYAMBUNG" flicker on initial load while WS finishes handshake.
  const [status, setStatus] = useState<SocketStatus>(() => (sessionToken ? 'connected' : 'disconnected'));
  const [transport, setTransport] = useState<SyncTransport>('ws');
  const onStateSyncRef = useRef(onStateSync);
  const onSessionInvalidRef = useRef(onSessionInvalid);

  onStateSyncRef.current = onStateSync;
  onSessionInvalidRef.current = onSessionInvalid;

  useEffect(() => {
    if (!sessionToken) {
      setStatus('disconnected');
      return;
    }

    let closedByCleanup = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let pollTimer: number | null = null;
    let heartbeatTimer: number | null = null;
    let graceTimer: number | null = null;
    let attempt = 0;

    const isAgent = username === 'priz' || username === 'zutta';

    const handlePageHide = () => {
      if (!isAgent || !sessionToken) return;
      try {
        const payload = JSON.stringify({ token: sessionToken });
        navigator.sendBeacon('/api/auth/offline', new Blob([payload], { type: 'text/plain' }));
      } catch {
        // ignore beacon failure
      }
    };

    const startPollingMode = () => {
      setTransport('poll');
      setStatus('connected');

      let consecutiveErrors = 0;

      const syncOnce = async () => {
        if (closedByCleanup) return;
        try {
          const res = await fetch('/api/state', {
            headers: { Authorization: `Bearer ${sessionToken}` },
            cache: 'no-store',
          });
          if (res.status === 401) {
            onSessionInvalidRef.current();
            return;
          }
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const data = (await res.json()) as OfficeState;
          if (!closedByCleanup) {
            consecutiveErrors = 0;
            setStatus('connected');
            onStateSyncRef.current(data);
          }
        } catch {
          consecutiveErrors += 1;
          if (!closedByCleanup && consecutiveErrors >= 3) {
            setStatus('reconnecting');
          }
        }
      };

      const sendAgentHeartbeat = async () => {
        if (closedByCleanup || !isAgent) return;
        try {
          await fetch('/api/muse/heartbeat', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${sessionToken}`,
            },
            body: JSON.stringify({}),
          });
        } catch {
          // retry on next interval
        }
      };

      const onVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
          void syncOnce();
          if (isAgent) void sendAgentHeartbeat();
        }
      };

      pollTimer = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void syncOnce();
        }
      }, 3000);

      if (isAgent) {
        heartbeatTimer = window.setInterval(() => {
          void sendAgentHeartbeat();
        }, 20_000);
        window.addEventListener('pagehide', handlePageHide);
        window.addEventListener('beforeunload', handlePageHide);
      }
      document.addEventListener('visibilitychange', onVisibilityChange);

      return () => {
        if (pollTimer) clearInterval(pollTimer);
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('pagehide', handlePageHide);
        window.removeEventListener('beforeunload', handlePageHide);
      };
    };

    let stopPollCleanup: (() => void) | null = null;

    const connectWs = () => {
      if (closedByCleanup) return;
      setTransport('ws');
      if (attempt > 0) {
        setStatus('reconnecting');
      } else {
        // Silent 1.5s handshake grace so dashboard never flickers "MENYAMBUNG" on initial load
        graceTimer = window.setTimeout(() => {
          if (!closedByCleanup && (!ws || ws.readyState !== WebSocket.OPEN)) {
            setStatus('connecting');
          }
        }, 1500);
      }

      ws = new WebSocket(buildWsUrl(`token=${encodeURIComponent(sessionToken)}`));

      ws.onopen = () => {
        attempt = 0;
        if (graceTimer) {
          clearTimeout(graceTimer);
          graceTimer = null;
        }
        setStatus('connected');
        pingTimer = window.setInterval(() => {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, 25_000);
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'welcome' && msg.state) {
            onStateSyncRef.current(msg.state);
          } else if (msg.type === 'state:sync' && msg.payload) {
            onStateSyncRef.current(msg.payload, msg.event);
          } else if (msg.type === 'auth:error') {
            onSessionInvalidRef.current();
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = (ev) => {
        if (graceTimer) {
          clearTimeout(graceTimer);
          graceTimer = null;
        }
        if (pingTimer) {
          clearInterval(pingTimer);
          pingTimer = null;
        }
        if (closedByCleanup) return;
        if (ev.code === 4001) {
          onSessionInvalidRef.current();
          return;
        }
        attempt += 1;
        setStatus('reconnecting');
        const delay = Math.min(6000, 1000 * attempt);
        reconnectTimer = window.setTimeout(connectWs, delay);
      };
    };

    getServerHealthOnce().then((health) => {
      if (closedByCleanup) return;
      if (health.supportsWs === false) {
        stopPollCleanup = startPollingMode();
      } else {
        connectWs();
      }
    });

    return () => {
      closedByCleanup = true;
      if (graceTimer) clearTimeout(graceTimer);
      if (pingTimer) clearInterval(pingTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (stopPollCleanup) stopPollCleanup();
      if (ws) ws.close();
    };
  }, [sessionToken, username]);

  return { status, transport };
}

export function usePreviewSocket(enabled: boolean) {
  const [profiles, setProfiles] = useState<PreviewProfile[]>([]);
  const [avatars, setAvatars] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!enabled) return;
    let ws: WebSocket | null = null;
    let timer: number | null = null;
    let pollTimer: number | null = null;
    let stopped = false;

    const startPolling = () => {
      const fetchOnce = () => {
        if (stopped || document.visibilityState !== 'visible') return;
        officeApi
          .getPreview()
          .then((res) => {
            if (stopped) return;
            setProfiles(res.profiles);
            if (res.avatars) setAvatars(res.avatars);
          })
          .catch(() => {});
      };
      pollTimer = window.setInterval(fetchOnce, 5000);
    };

    const connectWs = () => {
      if (stopped) return;
      ws = new WebSocket(buildWsUrl('preview=1'));
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'preview:sync' && msg.payload?.profiles) {
            setProfiles(msg.payload.profiles);
            if (msg.payload.avatars) setAvatars(msg.payload.avatars);
          }
        } catch {
          // ignore
        }
      };
      ws.onclose = () => {
        if (!stopped) timer = window.setTimeout(connectWs, 2500);
      };
    };

    getServerHealthOnce().then((health) => {
      if (stopped) return;
      if (health.supportsWs === false) {
        startPolling();
      } else {
        connectWs();
      }
    });

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      if (pollTimer) clearInterval(pollTimer);
      if (ws) ws.close();
    };
  }, [enabled]);

  return { profiles, avatars };
}
