import { useCallback, useEffect, useRef, useState } from 'react';
import { BroadcastState } from '../types';
import {
  getPresentationRequestConstructor,
  NavigatorWithPresentation,
  PresentationConnectionLike,
} from '../utils/presentationTypes';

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
  const [presentationConnected, setPresentationConnected] = useState(false);
  const [castError, setCastError] = useState<string | null>(null);
  const [canDirectCast] = useState<boolean>(() =>
    Boolean(getPresentationRequestConstructor())
  );

  const wsRef = useRef<WebSocket | null>(null);
  const bcRef = useRef<BroadcastChannel | null>(null);
  const presentationConnsRef = useRef<Set<PresentationConnectionLike>>(new Set());
  const reconnectTimerRef = useRef<number | null>(null);
  const isUnmountedRef = useRef(false);
  const latestStateRef = useRef<BroadcastState | null>(null);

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
      return;
    }
    if (type === 'state:request' && latestStateRef.current) {
      const serialized = JSON.stringify({
        type: 'state:sync',
        roomId: msg.roomId,
        state: latestStateRef.current,
      });
      for (const conn of presentationConnsRef.current) {
        if (conn.state === 'connected') {
          try {
            conn.send(serialized);
          } catch {
            // ignore
          }
        }
      }
    }
  }, []);

  const registerPresentationConnection = useCallback(
    (conn: PresentationConnectionLike) => {
      presentationConnsRef.current.add(conn);

      const syncFlag = () => {
        let anyOpen = false;
        for (const c of presentationConnsRef.current) {
          if (c.state === 'connected') anyOpen = true;
        }
        setPresentationConnected(anyOpen);
      };

      conn.onmessage = (event: MessageEvent) => {
        try {
          const parsed = JSON.parse(String(event.data)) as Record<string, unknown>;
          handleIncoming(parsed);
        } catch {
          // ignore malformed messages
        }
      };

      conn.onconnect = () => {
        syncFlag();
        setCastError(null);
        if (role === 'controller' && latestStateRef.current) {
          try {
            conn.send(
              JSON.stringify({
                type: 'state:sync',
                roomId,
                state: latestStateRef.current,
              })
            );
          } catch {
            // ignore
          }
        } else if (role === 'tv') {
          try {
            conn.send(JSON.stringify({ type: 'state:request', roomId }));
          } catch {
            // ignore
          }
        }
      };

      const handleDisconnect = () => {
        presentationConnsRef.current.delete(conn);
        syncFlag();
      };

      conn.onclose = handleDisconnect;
      conn.onterminate = handleDisconnect;

      if (conn.state === 'connected') {
        conn.onconnect();
      }
    },
    [handleIncoming, role, roomId]
  );

  // TV receiver: listen for incoming Chrome/Edge direct Presentation API connections
  useEffect(() => {
    if (role !== 'tv') return;
    const nav = navigator as NavigatorWithPresentation;
    const receiver = nav.presentation?.receiver;
    if (!receiver) return;

    let active = true;
    receiver.connectionList
      .then((list) => {
        if (!active) return;
        list.connections.forEach((conn) => registerPresentationConnection(conn));
        list.onconnectionavailable = (event) => {
          registerPresentationConnection(event.connection);
        };
      })
      .catch(() => {
        // Ignore if not launched as a presentation receiver
      });

    return () => {
      active = false;
    };
  }, [role, registerPresentationConnection]);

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
      const fullPayload = { ...payload, roomId };
      const serialized = JSON.stringify(fullPayload);

      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(serialized);
      }

      const bc = bcRef.current;
      if (bc) {
        try {
          bc.postMessage({ ...fullPayload, sourceRole: role });
        } catch {
          // ignore
        }
      }

      for (const conn of presentationConnsRef.current) {
        if (conn.state === 'connected') {
          try {
            conn.send(serialized);
          } catch {
            // ignore
          }
        }
      }
    },
    [roomId, role]
  );

  const sendState = useCallback(
    (state: BroadcastState) => {
      latestStateRef.current = state;
      emit({ type: 'state:sync', state });
    },
    [emit]
  );

  const sendPatch = useCallback(
    (patch: Partial<BroadcastState>) => emit({ type: 'state:patch', patch }),
    [emit]
  );

  const sendScroll = useCallback(
    (scrollProgress: number, activeLineIndex?: number) => {
      if (latestStateRef.current) {
        latestStateRef.current = {
          ...latestStateRef.current,
          scrollProgress,
          activeLineIndex:
            typeof activeLineIndex === 'number'
              ? activeLineIndex
              : latestStateRef.current.activeLineIndex,
        };
      }
      emit({ type: 'scroll:sync', scrollProgress, activeLineIndex });
    },
    [emit]
  );

  const sendCommand = useCallback(
    (command: string, payload?: unknown) => emit({ type: 'command', command, payload }),
    [emit]
  );

  const requestState = useCallback(() => emit({ type: 'state:request' }), [emit]);

  const startDirectCast = useCallback(
    async (tvUrl?: string) => {
      setCastError(null);
      const PresentationRequestCtor = getPresentationRequestConstructor();
      if (!PresentationRequestCtor) {
        setCastError(
          'Votre navigateur ne prend pas en charge le cast direct. Utilisez Google Chrome ou Microsoft Edge (menu ⋮ → Caster…).'
        );
        return false;
      }

      const targetUrl =
        tvUrl || `${window.location.origin}/tv?room=${encodeURIComponent(roomId)}`;

      try {
        const request = new PresentationRequestCtor([targetUrl]);
        const connection = await request.start();
        registerPresentationConnection(connection);
        return true;
      } catch (err) {
        const errorName = err instanceof Error ? err.name : '';
        if (errorName === 'AbortError') {
          // User closed the picker without picking a screen
          return false;
        }
        if (errorName === 'NotFoundError') {
          setCastError(
            'Aucun téléviseur compatible détecté sur ce réseau. Vérifiez que la TV est allumée sur le même Wi-Fi, ou ouvrez le lien ci-dessous dans le navigateur de la TV.'
          );
        } else {
          setCastError(
            'Impossible de lancer la diffusion directe depuis cet onglet. Essayez le menu ⋮ → Caster… de Chrome/Edge ou le lien TV ci-dessous.'
          );
        }
        return false;
      }
    },
    [roomId, registerPresentationConnection]
  );

  const stopDirectCast = useCallback(() => {
    for (const conn of presentationConnsRef.current) {
      try {
        conn.terminate();
      } catch {
        try {
          conn.close();
        } catch {
          // ignore
        }
      }
    }
    presentationConnsRef.current.clear();
    setPresentationConnected(false);
  }, []);

  return {
    wsConnected,
    tvCount,
    controllerCount,
    presentationConnected,
    canDirectCast,
    castError,
    sendState,
    sendPatch,
    sendScroll,
    sendCommand,
    requestState,
    startDirectCast,
    stopDirectCast,
  };
}
