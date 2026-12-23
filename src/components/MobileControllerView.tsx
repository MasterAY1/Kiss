import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  ChevronsRight,
  Compass,
  PackageOpen,
  RotateCcw,
  ShoppingBag,
  Smartphone,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PRODUCTS, type VarietyId } from '../data/products';
import {
  classifyTouchGesture,
  computeSwipeToCartProgress,
  isValidRoomCode,
  normalizeRoomCode,
  type RemotePackSize,
  type RemoteServerMessage,
  type SwipeDirection,
} from '../utils/remoteProtocol';
import {
  createRemoteTransport,
  type RemoteTransportHandle,
} from '../utils/remoteTransport';

interface MobileControllerViewProps {
  initialCode: string;
}

interface DeviceOrientationEventWithPermission extends DeviceOrientationEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

const SLIDER_HANDLE_PX = 48;
const SLIDER_PADDING_PX = 4;

export function MobileControllerView({ initialCode }: MobileControllerViewProps) {
  const initialNormalized = normalizeRoomCode(initialCode);
  const [codeInput, setCodeInput] = useState(initialNormalized);
  const [roomId, setRoomId] = useState(
    isValidRoomCode(initialNormalized) ? initialNormalized : '',
  );
  const [status, setStatus] = useState<
    'entering' | 'connecting' | 'connected' | 'error'
  >(isValidRoomCode(initialNormalized) ? 'connecting' : 'entering');
  const [connectAttempt, setConnectAttempt] = useState(0);
  const [errorText, setErrorText] = useState('');
  const [activeVariety, setActiveVariety] = useState<VarietyId>('classic-red');
  const [activePackSize, setActivePackSize] = useState<RemotePackSize>('3-pack');
  const [packOpened, setPackOpened] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(false);
  const [motionMessage, setMotionMessage] = useState('');
  const [reticle, setReticle] = useState({ x: 0, y: 0 });
  const [gestureHint, setGestureHint] = useState('Swipe or glide to turn the pack');
  const [swipeProgress, setSwipeProgress] = useState(0);
  const [isSwipingCart, setIsSwipingCart] = useState(false);
  const [swipeAdded, setSwipeAdded] = useState(false);
  const [bagAddedCount, setBagAddedCount] = useState(0);

  const transportRef = useRef<RemoteTransportHandle | null>(null);
  const baseTiltRef = useRef<{ beta: number; gamma: number } | null>(null);
  const lastTiltSentRef = useRef(0);
  const lastDragSentRef = useRef(0);
  const pendingDragRef = useRef({ dx: 0, dy: 0 });
  const swipeTrackRef = useRef<HTMLDivElement | null>(null);
  const swipeResetTimerRef = useRef<number | null>(null);
  const swipeDragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    maxTravel: number;
    committed: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    maxTravel: 220,
    committed: false,
  });
  const pointerStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    startTime: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    startTime: 0,
  });

  const activeProduct =
    PRODUCTS.find((p) => p.id === activeVariety) ?? PRODUCTS[0];
  const activePrice =
    activePackSize === '12-pack'
      ? activeProduct.price12Pack
      : activeProduct.price3Pack;
  const activePackLabel = activePackSize === '12-pack' ? '12-Pack' : '3-Pack';

  const sendPayload = useCallback((payload: Record<string, unknown>) => {
    transportRef.current?.send(payload);
  }, []);

  useEffect(() => {
    return () => {
      if (swipeResetTimerRef.current !== null) {
        window.clearTimeout(swipeResetTimerRef.current);
      }
    };
  }, []);

  // Connect via WebSocket with automatic HTTPS SSE failover whenever roomId or retry changes
  useEffect(() => {
    if (!isValidRoomCode(roomId)) return;
    setStatus('connecting');
    setErrorText('');

    let hostDisconnectTimer: number | null = null;
    const clearDisconnectTimer = () => {
      if (hostDisconnectTimer !== null) {
        window.clearTimeout(hostDisconnectTimer);
        hostDisconnectTimer = null;
      }
    };

    const transport = createRemoteTransport({
      roomId,
      role: 'controller',
      onMessage: (msg: RemoteServerMessage) => {
        if (msg.type === 'controller:joined') {
          clearDisconnectTimer();
          setStatus('connected');
          setErrorText('');
          setActiveVariety(msg.activeVariety);
          setActivePackSize(msg.activePackSize);
        } else if (msg.type === 'stage:variety') {
          setActiveVariety(msg.varietyId);
        } else if (msg.type === 'stage:pack-size') {
          setActivePackSize(msg.packSize);
        } else if (msg.type === 'presence:update') {
          if (msg.hostConnected) {
            clearDisconnectTimer();
            setStatus('connected');
            setErrorText('');
          } else {
            clearDisconnectTimer();
            hostDisconnectTimer = window.setTimeout(() => {
              setStatus('error');
              setErrorText(
                'Main screen disconnected. Refresh pairing code on desktop.',
              );
            }, 3000);
          }
        } else if (msg.type === 'error') {
          clearDisconnectTimer();
          setStatus('error');
          setErrorText(msg.message);
        }
      },
      onError: (reason) => {
        clearDisconnectTimer();
        setStatus('error');
        setErrorText(reason);
      },
    });
    transportRef.current = transport;

    return () => {
      clearDisconnectTimer();
      transport.close();
      transportRef.current = null;
    };
  }, [roomId, connectAttempt]);

  // Real gyroscope / device orientation streaming when enabled
  useEffect(() => {
    if (!motionEnabled || status !== 'connected') return;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      if (!baseTiltRef.current) {
        baseTiltRef.current = { beta: e.beta, gamma: e.gamma };
      }

      const relBeta = Math.max(-45, Math.min(45, e.beta - baseTiltRef.current.beta));
      const relGamma = Math.max(-45, Math.min(45, e.gamma - baseTiltRef.current.gamma));

      const now = performance.now();
      if (now - lastTiltSentRef.current < 32) return;
      lastTiltSentRef.current = now;

      setReticle({
        x: Math.max(-1, Math.min(1, relGamma / 35)),
        y: Math.max(-1, Math.min(1, relBeta / 35)),
      });

      sendPayload({
        type: 'controller:tilt',
        roomId,
        beta: relBeta,
        gamma: relGamma,
      });
    };

    window.addEventListener('deviceorientation', handleOrientation);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [motionEnabled, status, roomId, sendPayload]);

  const handleEnableMotion = async () => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setMotionMessage('Tilt sensors unavailable on this browser. Use the touchpad below.');
      return;
    }

    const DevOrient = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission;
    if (typeof DevOrient.requestPermission === 'function') {
      try {
        const result = await DevOrient.requestPermission();
        if (result === 'granted') {
          baseTiltRef.current = null;
          setMotionEnabled(true);
          setMotionMessage('Tilt active. Move your phone gently.');
        } else {
          setMotionMessage('Motion access declined. Touch and swipe controls remain active.');
        }
      } catch {
        setMotionMessage('Could not activate tilt sensor. Touchpad remains active.');
      }
    } else {
      baseTiltRef.current = null;
      setMotionEnabled((prev) => !prev);
      setMotionMessage((prev) =>
        prev ? '' : 'Tilt active. Move your phone gently.',
      );
    }
  };

  const triggerSwipe = (direction: SwipeDirection) => {
    sendPayload({ type: 'controller:swipe', roomId, direction });
    if (direction === 'up') {
      setPackOpened(true);
      setGestureHint('Opened 3D pack layers');
    } else if (direction === 'down') {
      setPackOpened(false);
      setGestureHint('Closed 3D pack');
    } else if (direction === 'left') {
      setGestureHint('Swiped to next variety');
    } else {
      setGestureHint('Swiped to previous variety');
    }
  };

  const handleRecenter = () => {
    baseTiltRef.current = null;
    setReticle({ x: 0, y: 0 });
    sendPayload({ type: 'controller:recenter', roomId });
    setGestureHint('Centered 3D packaging');
  };

  const handleSelectVariety = (varietyId: VarietyId) => {
    setActiveVariety(varietyId);
    sendPayload({ type: 'controller:variety', roomId, varietyId });
    const chosen = PRODUCTS.find((p) => p.id === varietyId);
    if (chosen) setGestureHint(`Viewing ${chosen.name}`);
  };

  const handleSelectPackSize = (packSize: RemotePackSize) => {
    setActivePackSize(packSize);
    sendPayload({ type: 'controller:pack-size', roomId, packSize });
    setGestureHint(packSize === '12-pack' ? 'Switched to 12-Pack' : 'Switched to 3-Pack');
  };

  const commitSwipeToCart = useCallback(() => {
    sendPayload({
      type: 'controller:add-to-cart',
      roomId,
      varietyId: activeVariety,
      packSize: activePackSize,
    });
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(18);
    }
    setSwipeProgress(1);
    setIsSwipingCart(false);
    setSwipeAdded(true);
    setBagAddedCount((prev) => prev + 1);
    setGestureHint(`Added ${activeProduct.name} (${activePackLabel}) to bag`);

    if (swipeResetTimerRef.current !== null) {
      window.clearTimeout(swipeResetTimerRef.current);
    }
    swipeResetTimerRef.current = window.setTimeout(() => {
      setSwipeAdded(false);
      setSwipeProgress(0);
      swipeResetTimerRef.current = null;
    }, 1600);
  }, [activePackLabel, activePackSize, activeProduct.name, activeVariety, roomId, sendPayload]);

  const handleSwipeCartPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (swipeAdded || status !== 'connected') return;
    const track = swipeTrackRef.current;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const maxTravel = Math.max(
      40,
      rect.width - SLIDER_HANDLE_PX - SLIDER_PADDING_PX * 2,
    );
    e.currentTarget.setPointerCapture(e.pointerId);
    swipeDragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      maxTravel,
      committed: false,
    };
    setIsSwipingCart(true);
    setSwipeProgress(0);
  };

  const handleSwipeCartPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = swipeDragRef.current;
    if (!drag.active || drag.committed) return;
    const dx = e.clientX - drag.startX;
    const { progress, committed } = computeSwipeToCartProgress(dx, drag.maxTravel);
    setSwipeProgress(progress);
    if (committed) {
      drag.committed = true;
      drag.active = false;
      commitSwipeToCart();
    }
  };

  const handleSwipeCartPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = swipeDragRef.current;
    if (!drag.active) return;
    drag.active = false;
    setIsSwipingCart(false);
    if (drag.committed) return;
    const dx = e.clientX - drag.startX;
    const { committed } = computeSwipeToCartProgress(dx, drag.maxTravel);
    if (committed) {
      drag.committed = true;
      commitSwipeToCart();
    } else {
      setSwipeProgress(0);
    }
  };

  const handlePadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      startTime: performance.now(),
    };
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ps = pointerStateRef.current;
    if (!ps.active) return;

    const dx = e.clientX - ps.lastX;
    const dy = e.clientY - ps.lastY;
    ps.lastX = e.clientX;
    ps.lastY = e.clientY;

    const rect = e.currentTarget.getBoundingClientRect();
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    setReticle({ x: nx, y: ny });

    pendingDragRef.current.dx += dx;
    pendingDragRef.current.dy += dy;

    const now = performance.now();
    if (now - lastDragSentRef.current >= 28) {
      lastDragSentRef.current = now;
      sendPayload({
        type: 'controller:drag',
        roomId,
        dx: pendingDragRef.current.dx,
        dy: pendingDragRef.current.dy,
      });
      pendingDragRef.current = { dx: 0, dy: 0 };
    }
  };

  const handlePadPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const ps = pointerStateRef.current;
    if (!ps.active) return;
    ps.active = false;

    const totalDx = e.clientX - ps.startX;
    const totalDy = e.clientY - ps.startY;
    const duration = performance.now() - ps.startTime;

    const gesture = classifyTouchGesture(totalDx, totalDy, duration);
    if (gesture.kind === 'swipe') {
      triggerSwipe(gesture.direction);
    } else if (
      Math.abs(pendingDragRef.current.dx) > 0.5 ||
      Math.abs(pendingDragRef.current.dy) > 0.5
    ) {
      sendPayload({
        type: 'controller:drag',
        roomId,
        dx: pendingDragRef.current.dx,
        dy: pendingDragRef.current.dy,
      });
      pendingDragRef.current = { dx: 0, dy: 0 };
    }

    if (!motionEnabled) {
      setReticle({ x: 0, y: 0 });
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeRoomCode(codeInput);
    if (!isValidRoomCode(clean)) {
      setErrorText('Enter the 6-character code displayed on your main screen.');
      return;
    }
    setErrorText('');
    setRoomId(clean);
    setConnectAttempt((prev) => prev + 1);
  };

  if (status === 'entering' || status === 'error') {
    return (
      <div className="flex min-h-[100svh] flex-col items-center justify-between bg-[#140307] px-6 py-8 text-[#F5EFE6]">
        <div className="flex w-full max-w-sm items-center justify-between">
          <span className="font-sans text-xl font-extrabold tracking-tight text-white">
            dkt <span className="font-serif font-normal italic text-[#E0C38A]">kiss</span>
          </span>
          <a
            href="/"
            className="text-xs tracking-[0.14em] uppercase text-[#F5EFE6]/65 hover:text-[#F6E4BE]"
          >
            Main Site
          </a>
        </div>

        <form
          onSubmit={handleJoinSubmit}
          className="w-full max-w-sm rounded-2xl border border-[#E0C38A]/25 bg-[#1D050B] p-6 text-center shadow-2xl"
        >
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#E0C38A]/35 bg-[#E0C38A]/10 text-[#E0C38A]">
            <Smartphone className="h-5 w-5" />
          </span>
          <h1 className="mt-4 font-serif text-3xl text-[#FBF6F0]">
            Mobile Pack Controller
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-[#F5EFE6]/70">
            Enter the 6-character code shown on your main screen to tilt, swipe, and
            add packs to your bag in real time.
          </p>

          <label htmlFor="pair-code-input" className="sr-only">
            Pairing code
          </label>
          <input
            id="pair-code-input"
            type="text"
            value={codeInput}
            onChange={(e) => setCodeInput(normalizeRoomCode(e.target.value))}
            placeholder="K7M9P2"
            maxLength={6}
            className="mt-5 w-full rounded-xl border border-white/15 bg-[#140307] px-4 py-3.5 text-center font-mono text-2xl tracking-[0.34em] uppercase text-[#F6E4BE] placeholder:text-white/25 focus:border-[#E0C38A] focus:outline-none"
          />

          {errorText && (
            <p role="alert" className="mt-3 text-xs text-[#FF8C94]">
              {errorText}
            </p>
          )}

          <button
            type="submit"
            className="gold-cta-glow mt-5 w-full rounded-full py-3.5 text-xs font-semibold tracking-[0.16em] uppercase text-[#201007] cursor-pointer"
          >
            Connect to Main Screen
          </button>
        </form>

        <p className="text-[11px] text-[#F5EFE6]/45">
          KISS by dKT International · Live Motion Remote
        </p>
      </div>
    );
  }

  return (
    <div
      data-testid="mobile-controller-screen"
      data-connection-status={status}
      className="flex min-h-[100svh] w-full flex-col justify-between overflow-x-hidden px-4 py-4 text-[#F5EFE6] select-none"
      style={{
        background: `radial-gradient(ellipse 90% 70% at 50% 42%, ${activeProduct.palette.bgRadialHex} 0%, ${activeProduct.palette.bgTopHex} 82%)`,
        transition: 'background 650ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Top Status & Motion Sensor Toggle */}
      <header className="mx-auto flex w-full max-w-md items-center justify-between gap-2.5">
        <div>
          <p className="font-sans text-lg font-extrabold leading-none text-white">
            dkt <span className="font-serif font-normal italic text-[#E0C38A]">kiss</span>
          </p>
          <p className="mt-1 flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] uppercase text-[#E0C38A]">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                status === 'connected' ? 'bg-[#E0C38A]' : 'bg-white/40'
              }`}
              aria-hidden="true"
            />
            <span>
              {status === 'connected' ? `Paired · ${roomId}` : 'Connecting...'}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          {bagAddedCount > 0 && (
            <span
              data-testid="controller-bag-count"
              className="inline-flex items-center gap-1 rounded-full border border-[#E0C38A]/40 bg-[#19040A]/80 px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-[0.1em] text-[#F6E4BE]"
            >
              <ShoppingBag className="h-3 w-3 text-[#E0C38A]" />
              <span>{bagAddedCount}</span>
            </span>
          )}

          <button
            type="button"
            onClick={handleEnableMotion}
            className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[10.5px] font-semibold tracking-[0.12em] uppercase transition-colors cursor-pointer ${
              motionEnabled
                ? 'border-[#E0C38A] bg-[#E0C38A] text-[#1E0C05]'
                : 'border-[#E0C38A]/45 bg-[#19040A]/75 text-[#F6E4BE]'
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            <span>{motionEnabled ? 'Tilt On' : 'Enable Tilt'}</span>
          </button>
        </div>
      </header>

      {/* Active Pack Readout + Interactive Touch & Tilt Surface */}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-3">
        <div className="text-center">
          <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#E0C38A]/85">
            Controlling Live
          </p>
          <h1 className="mt-0.5 font-serif text-[28px] leading-tight text-[#FBF6F0]">
            {activeProduct.name}
          </h1>
          <p className="mt-1 text-xs text-[#F5EFE6]/72">
            {motionMessage || gestureHint}
          </p>
        </div>

        {/* Velvet Tactile Motion Pad */}
        <div
          data-testid="remote-touchpad"
          onPointerDown={handlePadPointerDown}
          onPointerMove={handlePadPointerMove}
          onPointerUp={handlePadPointerUp}
          onPointerCancel={handlePadPointerUp}
          className="relative mt-3.5 flex aspect-[16/10] w-full items-center justify-center rounded-3xl border border-[#E0C38A]/35 bg-[#120307]/65 shadow-2xl touch-none"
        >
          {/* Subtle concentric rings */}
          <div className="pointer-events-none h-36 w-36 rounded-full border border-white/[0.08]" />
          <div className="pointer-events-none absolute h-20 w-20 rounded-full border border-[#E0C38A]/20" />

          {/* Directional cues */}
          <button
            type="button"
            onClick={() => triggerSwipe('up')}
            aria-label="Swipe up to open pack"
            className="absolute top-2.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] tracking-[0.14em] uppercase text-[#F5EFE6]/60 hover:text-[#F6E4BE] cursor-pointer"
          >
            <ArrowUp className="h-3 w-3" />
            <span>Open</span>
          </button>

          <button
            type="button"
            onClick={() => triggerSwipe('down')}
            aria-label="Swipe down to close pack"
            className="absolute bottom-2.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] tracking-[0.14em] uppercase text-[#F5EFE6]/60 hover:text-[#F6E4BE] cursor-pointer"
          >
            <ArrowDown className="h-3 w-3" />
            <span>Close</span>
          </button>

          <button
            type="button"
            onClick={() => triggerSwipe('right')}
            aria-label="Previous KISS variety"
            className="absolute left-2 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full text-[#F5EFE6]/60 hover:text-[#F6E4BE] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => triggerSwipe('left')}
            aria-label="Next KISS variety"
            className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full text-[#F5EFE6]/60 hover:text-[#F6E4BE] cursor-pointer"
          >
            <ArrowRight className="h-4 w-4" />
          </button>

          {/* Live gold orientation/touch reticle */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-8 w-8 rounded-full border border-[#E0C38A] bg-[#E0C38A]/25 shadow-[0_0_24px_rgba(224,195,138,0.65)] transition-transform duration-75"
            style={{
              transform: `translate(${reticle.x * 74}px, ${reticle.y * 46}px)`,
            }}
          />
        </div>

        {/* Pack Size Selector + Quick Actions */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Select pack size"
            className="inline-flex rounded-full border border-white/15 bg-[#160409]/85 p-1"
          >
            {(['3-pack', '12-pack'] as const).map((size) => {
              const selected = activePackSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  data-testid={`controller-size-${size}`}
                  aria-pressed={selected}
                  onClick={() => handleSelectPackSize(size)}
                  className={`min-h-[36px] rounded-full px-3 text-[10.5px] font-semibold tracking-[0.1em] uppercase transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#E0C38A] text-[#1E0C05]'
                      : 'text-[#F5EFE6]/70 hover:text-white'
                  }`}
                >
                  {size === '12-pack' ? '12-Pack' : '3-Pack'}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => triggerSwipe(packOpened ? 'down' : 'up')}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[#1B050B]/80 px-3 text-[10.5px] font-medium tracking-[0.1em] uppercase text-[#F6E4BE] hover:border-[#E0C38A]/50 cursor-pointer"
            >
              <PackageOpen className="h-3.5 w-3.5 text-[#E0C38A]" />
              <span>{packOpened ? 'Close' : 'Open'}</span>
            </button>

            <button
              type="button"
              onClick={handleRecenter}
              aria-label="Recenter 3D packaging"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-white/15 bg-[#1B050B]/80 px-2.5 text-[#F5EFE6]/80 hover:border-[#E0C38A]/50 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#E0C38A]" />
            </button>
          </div>
        </div>

        {/* Tactile Velvet & Gold Swipe-to-Add-to-Cart Track */}
        <div
          ref={swipeTrackRef}
          data-testid="swipe-to-cart-track"
          data-swipe-added={swipeAdded ? 'true' : 'false'}
          className={`relative mt-3 flex h-[56px] w-full items-center overflow-hidden rounded-full border p-1 shadow-xl touch-none transition-colors duration-300 ${
            swipeAdded
              ? 'border-[#E6C88B] bg-[#2D1A08]/95'
              : 'border-[#E0C38A]/45 bg-[#140308]/90'
          }`}
        >
          {/* Live gold fill trail */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#A57A34]/45 via-[#D9B670]/55 to-[#F2DCA4]/65 ${
              isSwipingCart ? '' : 'transition-all duration-300 ease-out'
            }`}
            style={{
              width: swipeAdded
                ? '100%'
                : `calc(${SLIDER_HANDLE_PX + SLIDER_PADDING_PX * 2}px + (100% - ${
                    SLIDER_HANDLE_PX + SLIDER_PADDING_PX * 2
                  }px) * ${swipeProgress})`,
              opacity: swipeAdded ? 0.95 : Math.max(0.18, swipeProgress * 0.9),
            }}
          />

          {/* Centered track label */}
          <div className="pointer-events-none relative z-10 flex w-full items-center justify-center px-14 text-center">
            {swipeAdded ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.16em] uppercase text-[#FFF6DE]">
                <Check className="h-3.5 w-3.5 text-[#F6E4BE]" />
                <span>Added to Cart</span>
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1.5 truncate text-[11px] font-semibold tracking-[0.11em] uppercase text-[#F6E4BE]"
                style={{ opacity: Math.max(0.28, 1 - swipeProgress * 0.85) }}
              >
                <span className="truncate">
                  Swipe to add · {activePackLabel} · ${activePrice.toFixed(2)}
                </span>
                <ChevronsRight className="h-3.5 w-3.5 shrink-0 text-[#E0C38A]" />
              </span>
            )}
          </div>

          {/* Draggable Gold Handle */}
          <div
            role="button"
            tabIndex={0}
            data-testid="swipe-to-cart-handle"
            aria-label={`Swipe right to add ${activeProduct.name} ${activePackLabel} for $${activePrice.toFixed(2)} to cart`}
            onPointerDown={handleSwipeCartPointerDown}
            onPointerMove={handleSwipeCartPointerMove}
            onPointerUp={handleSwipeCartPointerUp}
            onPointerCancel={handleSwipeCartPointerUp}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && !swipeAdded && status === 'connected') {
                e.preventDefault();
                commitSwipeToCart();
              }
            }}
            className={`absolute top-1 left-1 z-20 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#F7E5BC] via-[#E0BF7B] to-[#AE8134] text-[#211005] shadow-[0_6px_18px_rgba(224,195,138,0.45)] cursor-grab active:cursor-grabbing ${
              isSwipingCart ? '' : 'transition-all duration-300 ease-out'
            }`}
            style={{
              left: `calc(${SLIDER_PADDING_PX}px + (100% - ${
                SLIDER_HANDLE_PX + SLIDER_PADDING_PX * 2
              }px) * ${swipeProgress})`,
            }}
          >
            {swipeAdded ? (
              <Check className="h-5 w-5 stroke-[2.5]" />
            ) : (
              <ShoppingBag className="h-4.5 w-4.5 stroke-[2.1]" />
            )}
          </div>
        </div>
      </main>

      {/* Bottom Variety Strip */}
      <footer className="mx-auto w-full max-w-md pt-2">
        <div
          role="tablist"
          aria-label="Switch variety on main screen"
          className="grid grid-cols-4 gap-1.5 rounded-2xl border border-white/10 bg-[#140307]/85 p-1.5"
        >
          {PRODUCTS.map((product) => {
            const active = product.id === activeVariety;
            return (
              <button
                key={product.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectVariety(product.id)}
                className={`min-h-[42px] rounded-xl px-1.5 text-[10px] font-semibold tracking-[0.08em] uppercase transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#E0C38A] text-[#1D0B05]'
                    : 'text-[#F5EFE6]/65 hover:text-white'
                }`}
              >
                {product.shortLabel}
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
}
