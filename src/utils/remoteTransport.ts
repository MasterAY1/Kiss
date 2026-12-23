import type {
  RemotePackSize,
  RemoteServerMessage,
  RemoteVarietyId,
} from './remoteProtocol';

export type RemoteRole = 'host' | 'controller';

export interface RemoteTransportOptions {
  roomId: string;
  role: RemoteRole;
  activeVariety?: RemoteVarietyId;
  activePackSize?: RemotePackSize;
  onMessage: (msg: RemoteServerMessage) => void;
  onError: (reason: string) => void;
  onTransportChange?: (mode: 'ws' | 'sse') => void;
}

export interface RemoteTransportHandle {
  send: (payload: Record<string, unknown>) => void;
  close: () => void;
}

/**
 * Dual-transport real-time channel for phone-to-desktop pairing.
 * Connects via WebSocket (/ws) first, and seamlessly fails over to Server-Sent Events
 * (/api/remote/stream) + HTTP POST (/api/remote/signal) whenever WebSockets are blocked
 * or dropped by mobile networks, reverse proxies, or sandboxed iframes.
 */
export function createRemoteTransport(
  options: RemoteTransportOptions,
): RemoteTransportHandle {
  const {
    roomId,
    role,
    activeVariety,
    activePackSize,
    onMessage,
    onError,
    onTransportChange,
  } = options;

  let closed = false;
  let terminalError = false;
  let mode: 'ws' | 'sse' = 'ws';
  let ws: WebSocket | null = null;
  let es: EventSource | null = null;
  let wsHandshakeDone = false;
  let wsConnectTimer: number | null = null;
  let sseErrorCount = 0;

  // Coalesce high-frequency tilt/drag HTTP POSTs so they never pile up on slow mobile links
  let signalInFlight = false;
  let pendingContinuous: Record<string, unknown> | null = null;
  const discreteQueue: Record<string, unknown>[] = [];

  const clearTimers = () => {
    if (wsConnectTimer !== null) {
      window.clearTimeout(wsConnectTimer);
      wsConnectTimer = null;
    }
  };

  const cleanupWs = () => {
    clearTimers();
    if (ws) {
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      try {
        ws.close(1000, 'Switching transport');
      } catch {
        // Ignore close errors
      }
      ws = null;
    }
  };

  const cleanupSse = () => {
    if (es) {
      es.onmessage = null;
      es.onerror = null;
      try {
        es.close();
      } catch {
        // Ignore close errors
      }
      es = null;
    }
  };

  const flushHttpSignals = () => {
    if (closed || signalInFlight) return;
    const nextPayload = discreteQueue.shift() ?? pendingContinuous;
    if (!nextPayload) return;
    if (nextPayload === pendingContinuous) {
      pendingContinuous = null;
    }

    signalInFlight = true;
    fetch('/api/remote/signal', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(nextPayload),
      keepalive: true,
    })
      .catch(() => {
        // Transient mobile signal drops are ignored; next motion sample follows immediately
      })
      .finally(() => {
        signalInFlight = false;
        if (!closed && (discreteQueue.length > 0 || pendingContinuous)) {
          flushHttpSignals();
        }
      });
  };

  const startSse = () => {
    if (closed || terminalError) return;
    cleanupWs();
    cleanupSse();
    mode = 'sse';
    sseErrorCount = 0;
    onTransportChange?.('sse');

    const params = new URLSearchParams({
      roomId,
      role,
    });
    if (role === 'host' && activeVariety) {
      params.set('activeVariety', activeVariety);
    }
    if (role === 'host' && activePackSize) {
      params.set('activePackSize', activePackSize);
    }

    const source = new EventSource(`/api/remote/stream?${params.toString()}`);
    es = source;

    source.onmessage = (event) => {
      if (closed) return;
      sseErrorCount = 0;
      let msg: RemoteServerMessage;
      try {
        msg = JSON.parse(String(event.data)) as RemoteServerMessage;
      } catch {
        return;
      }
      if (msg.type === 'error') {
        terminalError = true;
        cleanupSse();
      }
      onMessage(msg);
    };

    source.onerror = () => {
      if (closed || terminalError) return;
      sseErrorCount += 1;
      // Report error if the stream closed or repeatedly failed to connect
      if (source.readyState === EventSource.CLOSED || sseErrorCount >= 3) {
        cleanupSse();
        onError('Could not reach the main screen. Check your connection and try again.');
      }
    };
  };

  const startWs = () => {
    if (closed || terminalError) return;
    if (typeof WebSocket === 'undefined') {
      startSse();
      return;
    }

    mode = 'ws';
    wsHandshakeDone = false;
    onTransportChange?.('ws');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    let socket: WebSocket;
    try {
      socket = new WebSocket(wsUrl);
    } catch {
      startSse();
      return;
    }
    ws = socket;

    // If WebSocket upgrade stalls behind a proxy, seamlessly switch to SSE within 1.5s
    wsConnectTimer = window.setTimeout(() => {
      if (!closed && !terminalError && !wsHandshakeDone) {
        startSse();
      }
    }, 1500);

    socket.onopen = () => {
      if (closed || terminalError) return;
      const joinPayload =
        role === 'host'
          ? { type: 'host:join', roomId, activeVariety, activePackSize }
          : { type: 'controller:join', roomId };
      try {
        socket.send(JSON.stringify(joinPayload));
      } catch {
        startSse();
      }
    };

    socket.onmessage = (event) => {
      if (closed) return;
      let msg: RemoteServerMessage;
      try {
        msg = JSON.parse(String(event.data)) as RemoteServerMessage;
      } catch {
        return;
      }
      if (msg.type === 'room:ready' || msg.type === 'controller:joined') {
        wsHandshakeDone = true;
        clearTimers();
      } else if (msg.type === 'error') {
        wsHandshakeDone = true;
        terminalError = true;
        cleanupWs();
      }
      onMessage(msg);
    };

    socket.onerror = () => {
      if (closed || terminalError) return;
      // Seamless automatic failover to HTTPS SSE transport
      startSse();
    };

    socket.onclose = () => {
      if (closed || terminalError) return;
      if (mode === 'ws') {
        startSse();
      }
    };
  };

  startWs();

  return {
    send: (payload: Record<string, unknown>) => {
      if (closed) return;
      if (mode === 'ws' && ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify(payload));
          return;
        } catch {
          startSse();
        }
      }

      const type = String(payload.type ?? '');
      if (type === 'controller:tilt' || type === 'controller:drag') {
        pendingContinuous = payload;
      } else {
        discreteQueue.push(payload);
      }
      flushHttpSignals();
    },
    close: () => {
      closed = true;
      cleanupWs();
      cleanupSse();
      discreteQueue.length = 0;
      pendingContinuous = null;
    },
  };
}
