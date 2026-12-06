import { useEffect, useRef, useState } from 'react';
import type { OfficeState, PreviewProfile } from '../types';

export type SocketStatus = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

function buildWsUrl(query: string): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws?${query}`;
}

export function useOfficeSocket(
  sessionToken: string | null,
  onStateSync: (state: OfficeState, eventMeta?: { kind?: string; username?: string; name?: string }) => void,
  onSessionInvalid: () => void
) {
  const [status, setStatus] = useState<SocketStatus>('disconnected');
  const onStateSyncRef = useRef(onStateSync);
  const onSessionInvalidRef = useRef(onSessionInvalid);

  onStateSyncRef.current = onStateSync;
  onSessionInvalidRef.current = onSessionInvalid;

  useEffect(() => {
    if (!sessionToken) {
      setStatus('disconnected');
      return;
    }

    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let pingTimer: number | null = null;
    let closedByCleanup = false;
    let attempt = 0;

    const connect = () => {
      if (closedByCleanup) return;
      setStatus(attempt === 0 ? 'connecting' : 'reconnecting');
      ws = new WebSocket(buildWsUrl(`token=${encodeURIComponent(sessionToken)}`));

      ws.onopen = () => {
        attempt = 0;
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
        reconnectTimer = window.setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      closedByCleanup = true;
      if (pingTimer) clearInterval(pingTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, [sessionToken]);

  return status;
}

export function usePreviewSocket(enabled: boolean) {
  const [profiles, setProfiles] = useState<PreviewProfile[]>([]);
  const [avatars, setAvatars] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!enabled) return;
    let ws: WebSocket | null = null;
    let timer: number | null = null;
    let stopped = false;

    const connect = () => {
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
        if (!stopped) timer = window.setTimeout(connect, 2500);
      };
    };

    connect();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      if (ws) ws.close();
    };
  }, [enabled]);

  return { profiles, avatars };
}
