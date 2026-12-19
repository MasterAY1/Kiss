import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  PackageOpen,
  RotateCcw,
  Smartphone,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PRODUCTS, type VarietyId } from '../data/products';
import {
  classifyTouchGesture,
  isValidRoomCode,
  normalizeRoomCode,
  type RemoteServerMessage,
  type SwipeDirection,
} from '../utils/remoteProtocol';

interface MobileControllerViewProps {
  initialCode: string;
}

interface DeviceOrientationEventWithPermission extends DeviceOrientationEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function MobileControllerView({ initialCode }: MobileControllerViewProps) {
  const initialNormalized = normalizeRoomCode(initialCode);
  const [codeInput, setCodeInput] = useState(initialNormalized);
  const [roomId, setRoomId] = useState(
    isValidRoomCode(initialNormalized) ? initialNormalized : '',
  );
  const [status, setStatus] = useState<
    'entering' | 'connecting' | 'connected' | 'error'
  >(isValidRoomCode(initialNormalized) ? 'connecting' : 'entering');
  const [errorText, setErrorText] = useState('');
  const [activeVariety, setActiveVariety] = useState<VarietyId>('classic-red');
  const [packOpened, setPackOpened] = useState(false);
  const [motionEnabled, setMotionEnabled] = useState(false);
  const [motionMessage, setMotionMessage] = useState('');
  const [reticle, setReticle] = useState({ x: 0, y: 0 });
  const [gestureHint, setGestureHint] = useState('Swipe or glide to turn the pack');

  const wsRef = useRef<WebSocket | null>(null);
  const baseTiltRef = useRef<{ beta: number; gamma: number } | null>(null);
  const lastTiltSentRef = useRef(0);
  const lastDragSentRef = useRef(0);
  const pendingDragRef = useRef({ dx: 0, dy: 0 });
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

  const sendPayload = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify(payload));
  }, []);

  // Connect WebSocket when roomId is set
  useEffect(() => {
    if (!isValidRoomCode(roomId)) return;
    setStatus('connecting');
    setErrorText('');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'controller:join', roomId }));
    };

    ws.onmessage = (event) => {
      let msg: RemoteServerMessage;
      try {
        msg = JSON.parse(String(event.data)) as RemoteServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'controller:joined') {
        setStatus('connected');
        setActiveVariety(msg.activeVariety);
      } else if (msg.type === 'stage:variety') {
        setActiveVariety(msg.varietyId);
      } else if (msg.type === 'presence:update' && !msg.hostConnected) {
        setStatus('error');
        setErrorText('Main screen disconnected. Refresh pairing code on desktop.');
      } else if (msg.type === 'error') {
        setStatus('error');
        setErrorText(msg.message);
      }
    };

    ws.onerror = () => {
      setStatus('error');
      setErrorText('Could not reach the main screen. Check your connection.');
    };

    ws.onclose = () => {
      wsRef.current = null;
    };

    return () => {
      try {
        ws.close(1000, 'Controller closed');
      } catch {
        // Ignore close errors
      }
      wsRef.current = null;
    };
  }, [roomId]);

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
            Enter the 6-character code shown on your main screen to tilt and swipe the
            3D packaging in real time.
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
      className="flex min-h-[100svh] w-full flex-col justify-between overflow-hidden px-5 py-5 text-[#F5EFE6] select-none"
      style={{
        background: `radial-gradient(ellipse 90% 70% at 50% 42%, ${activeProduct.palette.bgRadialHex} 0%, ${activeProduct.palette.bgTopHex} 82%)`,
        transition: 'background 650ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Top Status & Motion Sensor Toggle */}
      <header className="mx-auto flex w-full max-w-md items-center justify-between gap-3">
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

        <button
          type="button"
          onClick={handleEnableMotion}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-[10.5px] font-semibold tracking-[0.12em] uppercase transition-colors cursor-pointer ${
            motionEnabled
              ? 'border-[#E0C38A] bg-[#E0C38A] text-[#1E0C05]'
              : 'border-[#E0C38A]/45 bg-[#19040A]/75 text-[#F6E4BE]'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span>{motionEnabled ? 'Tilt On' : 'Enable Tilt'}</span>
        </button>
      </header>

      {/* Active Pack Readout + Interactive Touch & Tilt Surface */}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-4">
        <div className="text-center">
          <p className="font-mono text-[10px] tracking-[0.22em] uppercase text-[#E0C38A]/85">
            Controlling Live
          </p>
          <h1 className="mt-1 font-serif text-3xl text-[#FBF6F0]">
            {activeProduct.name}
          </h1>
          <p className="mt-1 text-xs text-[#F5EFE6]/68">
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
          className="relative mt-5 flex aspect-[4/3] w-full items-center justify-center rounded-3xl border border-[#E0C38A]/35 bg-[#120307]/65 shadow-2xl touch-none"
        >
          {/* Subtle concentric rings */}
          <div className="pointer-events-none h-44 w-44 rounded-full border border-white/[0.08]" />
          <div className="pointer-events-none absolute h-24 w-24 rounded-full border border-[#E0C38A]/20" />

          {/* Directional cues */}
          <button
            type="button"
            onClick={() => triggerSwipe('up')}
            aria-label="Swipe up to open pack"
            className="absolute top-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] tracking-[0.14em] uppercase text-[#F5EFE6]/55 hover:text-[#F6E4BE] cursor-pointer"
          >
            <ArrowUp className="h-3 w-3" />
            <span>Open</span>
          </button>

          <button
            type="button"
            onClick={() => triggerSwipe('down')}
            aria-label="Swipe down to close pack"
            className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[10px] tracking-[0.14em] uppercase text-[#F5EFE6]/55 hover:text-[#F6E4BE] cursor-pointer"
          >
            <ArrowDown className="h-3 w-3" />
            <span>Close</span>
          </button>

          <button
            type="button"
            onClick={() => triggerSwipe('right')}
            aria-label="Previous KISS variety"
            className="absolute left-2.5 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full text-[#F5EFE6]/55 hover:text-[#F6E4BE] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => triggerSwipe('left')}
            aria-label="Next KISS variety"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-10 w-10 items-center justify-center rounded-full text-[#F5EFE6]/55 hover:text-[#F6E4BE] cursor-pointer"
          >
            <ArrowRight className="h-4 w-4" />
          </button>

          {/* Live gold orientation/touch reticle */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-9 w-9 rounded-full border border-[#E0C38A] bg-[#E0C38A]/25 shadow-[0_0_24px_rgba(224,195,138,0.65)] transition-transform duration-75"
            style={{
              transform: `translate(${reticle.x * 78}px, ${reticle.y * 56}px)`,
            }}
          />
        </div>

        {/* Quick Tactile Action Row */}
        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => triggerSwipe(packOpened ? 'down' : 'up')}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-white/15 bg-[#1B050B]/80 px-4 text-[11px] font-medium tracking-[0.12em] uppercase text-[#F6E4BE] hover:border-[#E0C38A]/50 cursor-pointer"
          >
            <PackageOpen className="h-3.5 w-3.5 text-[#E0C38A]" />
            <span>{packOpened ? 'Close Pack' : 'Open Pack'}</span>
          </button>

          <button
            type="button"
            onClick={handleRecenter}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-white/15 bg-[#1B050B]/80 px-4 text-[11px] font-medium tracking-[0.12em] uppercase text-[#F5EFE6]/80 hover:border-[#E0C38A]/50 hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#E0C38A]" />
            <span>Recenter</span>
          </button>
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
