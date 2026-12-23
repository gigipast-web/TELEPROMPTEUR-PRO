export interface PresentationConnectionLike extends EventTarget {
  id: string;
  state: 'connecting' | 'connected' | 'closed' | 'terminated';
  send: (data: string) => void;
  close: () => void;
  terminate: () => void;
  onmessage: ((event: MessageEvent) => void) | null;
  onconnect: (() => void) | null;
  onclose: (() => void) | null;
  onterminate: (() => void) | null;
}

export interface PresentationRequestLike {
  start: () => Promise<PresentationConnectionLike>;
  getAvailability?: () => Promise<{ value: boolean; onchange: (() => void) | null }>;
}

export interface PresentationConnectionListLike {
  connections: PresentationConnectionLike[];
  onconnectionavailable: ((event: { connection: PresentationConnectionLike }) => void) | null;
}

export interface NavigatorWithPresentation extends Navigator {
  presentation?: {
    defaultRequest?: PresentationRequestLike | null;
    receiver?: {
      connectionList: Promise<PresentationConnectionListLike>;
    };
  };
}

export function getPresentationRequestConstructor():
  | (new (urls: string[]) => PresentationRequestLike)
  | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    PresentationRequest?: new (urls: string[]) => PresentationRequestLike;
  };
  return win.PresentationRequest ?? null;
}
