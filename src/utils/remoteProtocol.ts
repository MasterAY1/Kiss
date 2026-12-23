export const VALID_VARIETY_IDS = [
  'classic-red',
  'ultra-thin',
  'ribbed',
  'scented',
] as const;

export type RemoteVarietyId = (typeof VALID_VARIETY_IDS)[number];
export type RemotePackSize = '3-pack' | '12-pack';
export type SwipeDirection = 'left' | 'right' | 'up' | 'down';

export const ROOM_CODE_REGEX = /^[A-Z0-9]{6}$/;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export type RemoteClientMessage =
  | {
      type: 'host:join';
      roomId: string;
      activeVariety?: RemoteVarietyId;
      activePackSize?: RemotePackSize;
    }
  | { type: 'host:variety'; roomId: string; varietyId: RemoteVarietyId }
  | { type: 'host:pack-size'; roomId: string; packSize: RemotePackSize }
  | { type: 'controller:join'; roomId: string }
  | { type: 'controller:tilt'; roomId: string; beta: number; gamma: number }
  | { type: 'controller:drag'; roomId: string; dx: number; dy: number }
  | { type: 'controller:swipe'; roomId: string; direction: SwipeDirection }
  | { type: 'controller:variety'; roomId: string; varietyId: RemoteVarietyId }
  | { type: 'controller:pack-size'; roomId: string; packSize: RemotePackSize }
  | {
      type: 'controller:add-to-cart';
      roomId: string;
      varietyId: RemoteVarietyId;
      packSize: RemotePackSize;
    }
  | { type: 'controller:recenter'; roomId: string };

export type RemoteServerMessage =
  | { type: 'room:ready'; roomId: string; controllerConnected: boolean }
  | {
      type: 'controller:joined';
      roomId: string;
      activeVariety: RemoteVarietyId;
      activePackSize: RemotePackSize;
    }
  | { type: 'presence:update'; controllerConnected: boolean; hostConnected: boolean }
  | { type: 'stage:tilt'; beta: number; gamma: number }
  | { type: 'stage:drag'; dx: number; dy: number }
  | { type: 'stage:swipe'; direction: SwipeDirection }
  | { type: 'stage:variety'; varietyId: RemoteVarietyId }
  | { type: 'stage:pack-size'; packSize: RemotePackSize }
  | { type: 'stage:add-to-cart'; varietyId: RemoteVarietyId; packSize: RemotePackSize }
  | { type: 'stage:recenter' }
  | { type: 'error'; code: string; message: string };

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function isValidRoomCode(code: unknown): code is string {
  return typeof code === 'string' && ROOM_CODE_REGEX.test(code);
}

export function isValidVarietyId(id: unknown): id is RemoteVarietyId {
  return (
    typeof id === 'string' &&
    (VALID_VARIETY_IDS as readonly string[]).includes(id)
  );
}

export function isValidPackSize(size: unknown): size is RemotePackSize {
  return size === '3-pack' || size === '12-pack';
}

function clampFinite(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(min, Math.min(max, value));
}

export function parseRemoteMessage(raw: string): RemoteClientMessage | null {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 2048) {
    return null;
  }
  let parsed: Record<string, unknown>;
  try {
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    parsed = obj as Record<string, unknown>;
  } catch {
    return null;
  }

  const type = parsed.type;
  const roomId = typeof parsed.roomId === 'string' ? normalizeRoomCode(parsed.roomId) : '';
  if (!isValidRoomCode(roomId)) return null;

  switch (type) {
    case 'host:join': {
      const activeVariety = isValidVarietyId(parsed.activeVariety)
        ? parsed.activeVariety
        : undefined;
      const activePackSize = isValidPackSize(parsed.activePackSize)
        ? parsed.activePackSize
        : undefined;
      return { type: 'host:join', roomId, activeVariety, activePackSize };
    }
    case 'host:variety': {
      if (!isValidVarietyId(parsed.varietyId)) return null;
      return { type: 'host:variety', roomId, varietyId: parsed.varietyId };
    }
    case 'host:pack-size': {
      if (!isValidPackSize(parsed.packSize)) return null;
      return { type: 'host:pack-size', roomId, packSize: parsed.packSize };
    }
    case 'controller:join':
      return { type: 'controller:join', roomId };
    case 'controller:tilt': {
      const beta = clampFinite(parsed.beta, -90, 90);
      const gamma = clampFinite(parsed.gamma, -90, 90);
      if (beta === null || gamma === null) return null;
      return { type: 'controller:tilt', roomId, beta, gamma };
    }
    case 'controller:drag': {
      const dx = clampFinite(parsed.dx, -220, 220);
      const dy = clampFinite(parsed.dy, -220, 220);
      if (dx === null || dy === null) return null;
      return { type: 'controller:drag', roomId, dx, dy };
    }
    case 'controller:swipe': {
      const dir = parsed.direction;
      if (dir !== 'left' && dir !== 'right' && dir !== 'up' && dir !== 'down') {
        return null;
      }
      return { type: 'controller:swipe', roomId, direction: dir };
    }
    case 'controller:variety': {
      if (!isValidVarietyId(parsed.varietyId)) return null;
      return { type: 'controller:variety', roomId, varietyId: parsed.varietyId };
    }
    case 'controller:pack-size': {
      if (!isValidPackSize(parsed.packSize)) return null;
      return { type: 'controller:pack-size', roomId, packSize: parsed.packSize };
    }
    case 'controller:add-to-cart': {
      if (!isValidVarietyId(parsed.varietyId)) return null;
      const packSize: RemotePackSize = isValidPackSize(parsed.packSize)
        ? parsed.packSize
        : '3-pack';
      return {
        type: 'controller:add-to-cart',
        roomId,
        varietyId: parsed.varietyId,
        packSize,
      };
    }
    case 'controller:recenter':
      return { type: 'controller:recenter', roomId };
    default:
      return null;
  }
}

/**
 * Computes normalized [0, 1] slider progress and completion state for the mobile Swipe-to-Cart track.
 */
export function computeSwipeToCartProgress(
  deltaX: number,
  maxTravelPx: number,
  commitThreshold = 0.72,
): { progress: number; committed: boolean } {
  if (!Number.isFinite(deltaX) || !Number.isFinite(maxTravelPx) || maxTravelPx <= 0) {
    return { progress: 0, committed: false };
  }
  const progress = Math.max(0, Math.min(1, deltaX / maxTravelPx));
  return {
    progress,
    committed: progress >= commitThreshold,
  };
}

/**
 * Converts calibrated phone orientation angles (degrees) into smooth 3D stage tilt radians
 * and normalized [-1, 1] offsets for lighting/particle parallax.
 */
export function normalizeDeviceTilt(
  betaDeg: number,
  gammaDeg: number,
  baselineBetaDeg = 42,
  baselineGammaDeg = 0,
): {
  pitchRad: number;
  rollRad: number;
  normX: number;
  normY: number;
} {
  const safeBeta = Number.isFinite(betaDeg) ? betaDeg : baselineBetaDeg;
  const safeGamma = Number.isFinite(gammaDeg) ? gammaDeg : baselineGammaDeg;

  const relBeta = Math.max(-45, Math.min(45, safeBeta - baselineBetaDeg));
  const relGamma = Math.max(-45, Math.min(45, safeGamma - baselineGammaDeg));

  // Small 2-degree deadzone eliminates hand tremor jitter while keeping motion silk-smooth
  const deadBeta = Math.abs(relBeta) < 2 ? 0 : relBeta;
  const deadGamma = Math.abs(relGamma) < 2 ? 0 : relGamma;

  const normY = Math.max(-1, Math.min(1, deadBeta / 35));
  const normX = Math.max(-1, Math.min(1, deadGamma / 35));

  return {
    pitchRad: normY * 0.42,
    rollRad: normX * 0.78,
    normX,
    normY,
  };
}

/**
 * Classifies a completed touch gesture on the mobile controller surface as a crisp directional
 * swipe, continuous rotation drag, or quick tap.
 */
export function classifyTouchGesture(
  dx: number,
  dy: number,
  durationMs: number,
):
  | { kind: 'swipe'; direction: SwipeDirection }
  | { kind: 'drag' }
  | { kind: 'tap' } {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  const dist = Math.hypot(dx, dy);

  if (dist < 10) {
    return { kind: 'tap' };
  }

  // Fast directional flick becomes a variety or lid swipe
  if (durationMs <= 420 && dist >= 48) {
    if (absX >= absY * 1.25) {
      return { kind: 'swipe', direction: dx < 0 ? 'left' : 'right' };
    }
    if (absY >= absX * 1.25) {
      return { kind: 'swipe', direction: dy < 0 ? 'up' : 'down' };
    }
  }

  return { kind: 'drag' };
}

export function generateClientRoomCode(): string {
  let code = '';
  const alphabet = ROOM_CODE_ALPHABET;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 6; i++) {
      code += alphabet[bytes[i] % alphabet.length];
    }
    return code;
  }
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}
