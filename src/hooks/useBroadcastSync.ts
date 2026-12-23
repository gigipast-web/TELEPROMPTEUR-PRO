import { useCallback, useEffect, useRef, useState } from 'react';
import { BroadcastState } from '../types';

export type SyncRole = 'controller' | 'tv';

interface UseBroadcastSyncOptions {
  roomId: string;
  role: SyncRole;
  onRemoteState?: (state: BroadcastState) => void;
  onRemotePatch?: (patch: Partial<BroadcastState>) => void;
  onRemoteScroll?: (scrollProgress: number, activeLineIndex?: number) => void;
  onRemoteCommand?: (command: string, payload?: unknown) => void;
}

export function useBroadcastSync({
  roomId,
  role,
  onRemoteState,
  onRemotePatch,
  onRemoteScroll,
  onRemoteCommand,
}: UseBroadcastSyncOptions) {
  const [wsConnected, setWsConnected] = useState(false);
  const [tvCount, setTvCount] = useState(0);
  const [controllerCount, setControllerCount] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const bcRef = useRef<BroadcastChannel | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const isUnmountedRef = useRef(false);

  const callbacksRef = useRef({
    onRemoteState,
    onRemotePatch,
    onRemoteScroll,
    onRemoteCommand,
  });
  callbacksRef.current = {
    onRemoteState,
    onRemotePatch,
    onRemoteScroll,
    onRemoteCommand,
  };

  const handleIncoming = useCallback((msg: Record<string, unknown>) => {
    const type = msg.type;
    if (type === 'presence:update') {
      if (typeof msg.tvCount === 'number') setTvCount(msg.tvCount);
      if (typeof msg.controllerCount === 'number') setControllerCount(msg.controllerCount);
      return;
    }
    if (type === 'state:sync' && msg.state) {
      callbacksRef.current.onRemoteState?.(msg.state as BroadcastState);
      return;
    }
    if (type === 'state:patch' && msg.patch) {
      callbacksRef.current.onRemotePatch?.(msg.patch as Partial<BroadcastState>);
      return;
    }
    if (type === 'scroll:sync' && typeof msg.scrollProgress === 'number') {
      callbacksRef.current.onRemoteScroll?.(
        msg.scrollProgress,
        typeof msg.activeLineIndex === 'number' ? msg.activeLineIndex : undefined
      );
      return;
    }
    if (type === 'command' && typeof msg.command === 'string') {
      callbacksRef.current.onRemoteCommand?.(msg.command, msg.payload);
    }
  }, []);

  useEffect(() => {
    if (!roomId) return;
    isUnmountedRef.current = false;

    // Local tab-to-tab BroadcastChannel fallback for offline same-computer multi-screen
    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(`teleprompteur_pro_${roomId}`);
      bcRef.current = bc;
      bc.onmessage = (event) => {
        if (event.data && typeof event.data === 'object') {
          const data = event.data as Record<string, unknown>;
          if (data.sourceRole !== role) {
            handleIncoming(data);
          }
        }
      };
    }

    const connectWebSocket = () => {
      if (isUnmountedRef.current) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws`;

      try {
        const ws = new WebSocket(url);
        wsRef.current = ws;

        ws.onopen = () => {
          if (isUnmountedRef.current) {
            ws.close();
            return;
          }
          setWsConnected(true);
          ws.send(JSON.stringify({ type: 'join', roomId, role }));
        };

        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(String(event.data)) as Record<string, unknown>;
            handleIncoming(parsed);
          } catch {
            // ignore malformed frames
          }
        };

        ws.onclose = () => {
          setWsConnected(false);
          wsRef.current = null;
          if (!isUnmountedRef.current) {
            reconnectTimerRef.current = window.setTimeout(connectWebSocket, 2000);
          }
        };

        ws.onerror = () => {
          ws.close();
        };
      } catch {
        setWsConnected(false);
        if (!isUnmountedRef.current) {
          reconnectTimerRef.current = window.setTimeout(connectWebSocket, 3000);
        }
      }
    };

    connectWebSocket();

    return () => {
      isUnmountedRef.current = true;
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
      }
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
      if (bc) {
        bc.close();
        bcRef.current = null;
      }
    };
  }, [roomId, role, handleIncoming]);

  const emit = useCallback(
    (payload: Record<string, unknown>) => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ ...payload, roomId }));
      }
      const bc = bcRef.current;
      if (bc) {
        try {
          bc.postMessage({ ...payload, roomId, sourceRole: role });
        } catch {
          // ignore
        }
      }
    },
    [roomId, role]
  );

  const sendState = useCallback(
    (state: BroadcastState) => emit({ type: 'state:sync', state }),
    [emit]
  );

  const sendPatch = useCallback(
    (patch: Partial<BroadcastState>) => emit({ type: 'state:patch', patch }),
    [emit]
  );

  const sendScroll = useCallback(
    (scrollProgress: number, activeLineIndex?: number) =>
      emit({ type: 'scroll:sync', scrollProgress, activeLineIndex }),
    [emit]
  );

  const sendCommand = useCallback(
    (command: string, payload?: unknown) => emit({ type: 'command', command, payload }),
    [emit]
  );

  const requestState = useCallback(() => emit({ type: 'state:request' }), [emit]);

  return {
    wsConnected,
    tvCount,
    controllerCount,
    sendState,
    sendPatch,
    sendScroll,
    sendCommand,
    requestState,
  };
}
