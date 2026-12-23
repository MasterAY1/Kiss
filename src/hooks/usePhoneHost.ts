import { useCallback, useEffect, useRef, useState } from 'react';
import { PRODUCTS, type VarietyId } from '../data/products';
import type { PackSize } from '../utils/carouselLogic';
import {
  generateClientRoomCode,
  normalizeDeviceTilt,
  type RemoteServerMessage,
  type SwipeDirection,
} from '../utils/remoteProtocol';
import {
  createRemoteTransport,
  type RemoteTransportHandle,
} from '../utils/remoteTransport';

export interface PhoneHostCallbacks {
  onTilt: (pitchRad: number, rollRad: number, normX: number, normY: number) => void;
  onDrag: (dx: number, dy: number) => void;
  onSwipe: (direction: SwipeDirection) => void;
  onVariety: (varietyId: VarietyId) => void;
  onPackSize: (packSize: PackSize) => void;
  onAddToCart: (varietyId: VarietyId, packSize: PackSize) => void;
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
  activePackSize: PackSize,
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

  const transportRef = useRef<RemoteTransportHandle | null>(null);
  const roomIdRef = useRef('');
  const activeVarietyRef = useRef<VarietyId>(activeVariety);
  const activePackSizeRef = useRef<PackSize>(activePackSize);
  const callbacksRef = useRef(callbacks);
  const lastRemoteVarietyRef = useRef<VarietyId | null>(null);
  const lastRemotePackSizeRef = useRef<PackSize | null>(null);
  const tiltPreviewThrottleRef = useRef(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const startingRef = useRef(false);

  callbacksRef.current = callbacks;
  activeVarietyRef.current = activeVariety;
  activePackSizeRef.current = activePackSize;

  const closeTransport = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (transportRef.current) {
      transportRef.current.close();
      transportRef.current = null;
    }
  }, []);

  const connectWithRoom = useCallback(
    (code: string) => {
      if (transportRef.current) {
        return;
      }
      setSocketStatus('connecting');

      const handle = createRemoteTransport({
        roomId: code,
        role: 'host',
        activeVariety: activeVarietyRef.current,
        activePackSize: activePackSizeRef.current,
        onMessage: (msg: RemoteServerMessage) => {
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
            case 'stage:pack-size':
              lastRemotePackSizeRef.current = msg.packSize;
              callbacksRef.current.onPackSize(msg.packSize);
              setLastGestureLabel(
                msg.packSize === '12-pack' ? 'Switched to 12-Pack' : 'Switched to 3-Pack',
              );
              break;
            case 'stage:add-to-cart': {
              callbacksRef.current.onAddToCart(msg.varietyId, msg.packSize);
              const product = PRODUCTS.find((p) => p.id === msg.varietyId);
              const label = product ? product.name : 'Pack';
              setLastGestureLabel(
                `Added ${label} ${msg.packSize === '12-pack' ? '12-Pack' : '3-Pack'} to cart`,
              );
              break;
            }
            case 'stage:recenter':
              setTiltPreview({ normX: 0, normY: 0 });
              callbacksRef.current.onRecenter();
              setLastGestureLabel('Recentered view');
              break;
            case 'error':
              setSocketStatus('error');
              break;
          }
        },
        onError: () => {
          setSocketStatus('error');
          closeTransport();
          if (roomIdRef.current) {
            reconnectTimerRef.current = window.setTimeout(() => {
              if (roomIdRef.current) {
                connectWithRoom(roomIdRef.current);
              }
            }, 2200);
          }
        },
      });

      transportRef.current = handle;
    },
    [closeTransport],
  );

  const startSession = useCallback(async () => {
    setSessionActive(true);
    if (roomIdRef.current && transportRef.current) {
      return;
    }
    if (startingRef.current) return;
    startingRef.current = true;

    try {
      let code = roomIdRef.current;
      if (!code) {
        try {
          const res = await fetch('/api/remote/new-room', { cache: 'no-store' });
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
    } finally {
      startingRef.current = false;
    }
  }, [connectWithRoom]);

  const disconnectSession = useCallback(() => {
    closeTransport();
    roomIdRef.current = '';
    setRoomId('');
    setSessionActive(false);
    setControllerConnected(false);
    setSocketStatus('idle');
    setTiltPreview({ normX: 0, normY: 0 });
    setLastGestureLabel('');
    callbacksRef.current.onRecenter();
  }, [closeTransport]);

  // Sync desktop variety changes back to the paired phone screen (without echo loop)
  useEffect(() => {
    if (lastRemoteVarietyRef.current === activeVariety) {
      lastRemoteVarietyRef.current = null;
      return;
    }
    const transport = transportRef.current;
    if (!transport || !roomIdRef.current) return;
    transport.send({
      type: 'host:variety',
      roomId: roomIdRef.current,
      varietyId: activeVariety,
    });
  }, [activeVariety]);

  // Sync desktop pack size changes back to the paired phone screen (without echo loop)
  useEffect(() => {
    if (lastRemotePackSizeRef.current === activePackSize) {
      lastRemotePackSizeRef.current = null;
      return;
    }
    const transport = transportRef.current;
    if (!transport || !roomIdRef.current) return;
    transport.send({
      type: 'host:pack-size',
      roomId: roomIdRef.current,
      packSize: activePackSize,
    });
  }, [activePackSize]);

  useEffect(() => {
    return () => {
      closeTransport();
    };
  }, [closeTransport]);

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
