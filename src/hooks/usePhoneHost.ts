import { useCallback, useEffect, useRef, useState } from 'react';
import type { VarietyId } from '../data/products';
import {
  generateClientRoomCode,
  normalizeDeviceTilt,
  type RemoteServerMessage,
  type SwipeDirection,
} from '../utils/remoteProtocol';

export interface PhoneHostCallbacks {
  onTilt: (pitchRad: number, rollRad: number, normX: number, normY: number) => void;
  onDrag: (dx: number, dy: number) => void;
  onSwipe: (direction: SwipeDirection) => void;
  onVariety: (varietyId: VarietyId) => void;
  onRecenter: () => void;
}

export interface PhoneHostState {
  roomId: string;
  sessionActive: boolean;
  socketStatus: 'idle' | 'connecting' | 'ready' | 'error';
  controllerConnected: boolean;
  lastGestureLabel: string;
  tiltPreview: { normX: number; normY: number };
  startSession: () => Promise<void>;
  disconnectSession: () => void;
}

export function usePhoneHost(
  activeVariety: VarietyId,
  callbacks: PhoneHostCallbacks,
): PhoneHostState {
  const [roomId, setRoomId] = useState('');
  const [sessionActive, setSessionActive] = useState(false);
  const [socketStatus, setSocketStatus] = useState<
    'idle' | 'connecting' | 'ready' | 'error'
  >('idle');
  const [controllerConnected, setControllerConnected] = useState(false);
  const [lastGestureLabel, setLastGestureLabel] = useState('');
  const [tiltPreview, setTiltPreview] = useState({ normX: 0, normY: 0 });

  const wsRef = useRef<WebSocket | null>(null);
  const roomIdRef = useRef('');
  const activeVarietyRef = useRef<VarietyId>(activeVariety);
  const callbacksRef = useRef(callbacks);
  const lastRemoteVarietyRef = useRef<VarietyId | null>(null);
  const tiltPreviewThrottleRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const intentionalCloseRef = useRef(false);

  callbacksRef.current = callbacks;
  activeVarietyRef.current = activeVariety;

  const closeSocket = useCallback(() => {
    intentionalCloseRef.current = true;
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      try {
        wsRef.current.close(1000, 'Host closed pairing');
      } catch {
        // Ignore close errors
      }
      wsRef.current = null;
    }
  }, []);

  const connectWithRoom = useCallback((code: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      return;
    }
    intentionalCloseRef.current = false;
    setSocketStatus('connecting');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'host:join',
          roomId: code,
          activeVariety: activeVarietyRef.current,
        }),
      );
    };

    ws.onmessage = (event) => {
      let msg: RemoteServerMessage;
      try {
        msg = JSON.parse(String(event.data)) as RemoteServerMessage;
      } catch {
        return;
      }

      switch (msg.type) {
        case 'room:ready':
          setSocketStatus('ready');
          setControllerConnected(msg.controllerConnected);
          break;
        case 'presence:update':
          setControllerConnected(msg.controllerConnected);
          if (!msg.controllerConnected) {
            setTiltPreview({ normX: 0, normY: 0 });
            callbacksRef.current.onRecenter();
          }
          break;
        case 'stage:tilt': {
          const { pitchRad, rollRad, normX, normY } = normalizeDeviceTilt(
            msg.beta,
            msg.gamma,
            0,
            0,
          );
          callbacksRef.current.onTilt(pitchRad, rollRad, normX, normY);
          const now = performance.now();
          if (now - tiltPreviewThrottleRef.current > 80) {
            tiltPreviewThrottleRef.current = now;
            setTiltPreview({ normX, normY });
          }
          break;
        }
        case 'stage:drag':
          callbacksRef.current.onDrag(msg.dx, msg.dy);
          break;
        case 'stage:swipe':
          callbacksRef.current.onSwipe(msg.direction);
          setLastGestureLabel(
            msg.direction === 'left'
              ? 'Next variety'
              : msg.direction === 'right'
                ? 'Previous variety'
                : msg.direction === 'up'
                  ? 'Opened pack'
                  : 'Closed pack',
          );
          break;
        case 'stage:variety':
          lastRemoteVarietyRef.current = msg.varietyId;
          callbacksRef.current.onVariety(msg.varietyId);
          setLastGestureLabel('Switched variety');
          break;
        case 'stage:recenter':
          setTiltPreview({ normX: 0, normY: 0 });
          callbacksRef.current.onRecenter();
          setLastGestureLabel('Recentered view');
          break;
        case 'error':
          setSocketStatus('error');
          break;
      }
    };

    ws.onerror = () => {
      setSocketStatus('error');
    };

    ws.onclose = () => {
      wsRef.current = null;
      if (!intentionalCloseRef.current && roomIdRef.current) {
        reconnectTimerRef.current = window.setTimeout(() => {
          connectWithRoom(roomIdRef.current);
        }, 1800);
      }
    };
  }, []);

  const startSession = useCallback(async () => {
    setSessionActive(true);
    if (roomIdRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    let code = roomIdRef.current;
    if (!code) {
      try {
        const res = await fetch('/api/remote/new-room');
        if (res.ok) {
          const data = (await res.json()) as { roomId?: string };
          if (data.roomId) code = data.roomId;
        }
      } catch {
        // Fallback to local cryptographic code
      }
      if (!code) {
        code = generateClientRoomCode();
      }
      roomIdRef.current = code;
      setRoomId(code);
    }

    connectWithRoom(code);
  }, [connectWithRoom]);

  const disconnectSession = useCallback(() => {
    closeSocket();
    roomIdRef.current = '';
    setRoomId('');
    setSessionActive(false);
    setControllerConnected(false);
    setSocketStatus('idle');
    setTiltPreview({ normX: 0, normY: 0 });
    setLastGestureLabel('');
    callbacksRef.current.onRecenter();
  }, [closeSocket]);

  // Sync desktop variety changes back to the paired phone screen (without echo loop)
  useEffect(() => {
    if (lastRemoteVarietyRef.current === activeVariety) {
      lastRemoteVarietyRef.current = null;
      return;
    }
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN || !roomIdRef.current) return;
    ws.send(
      JSON.stringify({
        type: 'host:variety',
        roomId: roomIdRef.current,
        varietyId: activeVariety,
      }),
    );
  }, [activeVariety]);

  useEffect(() => {
    return () => {
      closeSocket();
    };
  }, [closeSocket]);

  return {
    roomId,
    sessionActive,
    socketStatus,
    controllerConnected,
    lastGestureLabel,
    tiltPreview,
    startSession,
    disconnectSession,
  };
}
