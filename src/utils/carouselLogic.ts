import { PRODUCTS, type VarietyId } from '../data/products';

export type StageLayoutMode = 'carousel' | 'fan';
export type PackSize = '3-pack' | '12-pack';

export interface DualPackTransform {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
  lidOpenAngle: number;
  isPrimary: boolean;
}

export interface DualPackLayout {
  pack3: DualPackTransform;
  pack12: DualPackTransform;
}

export interface SlotTransform {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  scale: number;
  lidOpenAngle: number;
  foilSpread: number;
  isHero: boolean;
}

export interface CameraTarget {
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  fov: number;
}

export interface CartItem {
  varietyId: VarietyId;
  packSize: '3-pack' | '12-pack';
  quantity: number;
}

export type GiftRibbonStyle =
  | 'crimson-velvet'
  | 'champagne-silk'
  | 'midnight-satin';

export interface GiftWrapOptions {
  enabled: boolean;
  ribbonStyle: GiftRibbonStyle;
  recipient: string;
  note: string;
}

export const LUXURY_GIFT_WRAP_FEE = 3.0;
export const MAX_GIFT_RECIPIENT_LEN = 40;
export const MAX_GIFT_NOTE_LEN = 120;

export const DEFAULT_GIFT_WRAP: GiftWrapOptions = {
  enabled: false,
  ribbonStyle: 'crimson-velvet',
  recipient: '',
  note: '',
};

export const GIFT_RIBBON_OPTIONS: {
  id: GiftRibbonStyle;
  label: string;
  ribbonHex: string;
  cardBgHex: string;
  detail: string;
}[] = [
  {
    id: 'crimson-velvet',
    label: 'Crimson Velvet',
    ribbonHex: '#9E1322',
    cardBgHex: '#2A0710',
    detail: 'Deep ruby velvet ribbon with warm gold foil',
  },
  {
    id: 'champagne-silk',
    label: 'Champagne Silk',
    ribbonHex: '#D8B774',
    cardBgHex: '#251910',
    detail: 'Ivory silk tie with brushed champagne debossing',
  },
  {
    id: 'midnight-satin',
    label: 'Midnight Satin',
    ribbonHex: '#2B366B',
    cardBgHex: '#121526',
    detail: 'Indigo satin wrap with pale gold calligraphy',
  },
];

export interface CheckoutFormInput {
  fullName: string;
  email: string;
  address: string;
  city: string;
  discreetPackaging: boolean;
}

export interface CheckoutValidationResult {
  valid: boolean;
  errors: Partial<Record<'fullName' | 'email' | 'address' | 'city', string>>;
}

export function getVarietyIndex(id: VarietyId): number {
  const idx = PRODUCTS.findIndex((p) => p.id === id);
  return idx >= 0 ? idx : 0;
}

export function stepVariety(currentId: VarietyId, delta: number): VarietyId {
  const count = PRODUCTS.length;
  const currentIdx = getVarietyIndex(currentId);
  const nextIdx = ((currentIdx + delta) % count + count) % count;
  return PRODUCTS[nextIdx].id;
}

/**
 * Computes deterministic 3D stage slot transforms for all 4 KISS varieties.
 * On desktop, all 4 real-world cartons float simultaneously in the sweeping staggered
 * editorial cascade matching the campaign reference, with the selected variety gliding
 * forward subtly as the interactive spotlight. On compact mobile viewports, the active
 * carton sits centered while the remaining varieties rest cleanly out of the way.
 */
export function computeSlotTransforms(
  activeIndex: number,
  layoutMode: StageLayoutMode,
  exploded: boolean,
  isCompactViewport = false,
): SlotTransform[] {
  const count = PRODUCTS.length;
  const transforms: SlotTransform[] = [];

  // Staggered 4-box editorial cascade coordinates (Classic Red, Ultra Thin, Ribbed, Scented)
  const cascadeBase: {
    x: number;
    y: number;
    z: number;
    rotX: number;
    rotY: number;
    rotZ: number;
    scale: number;
  }[] = [
    { x: -0.22, y: -0.18, z: 0.72, rotX: 0.04, rotY: 0.3, rotZ: 0.22, scale: 1.02 },
    { x: 1.24, y: 0.58, z: -0.08, rotX: 0.03, rotY: -0.26, rotZ: -0.14, scale: 0.92 },
    { x: 2.24, y: -0.44, z: 0.34, rotX: 0.04, rotY: -0.32, rotZ: -0.19, scale: 0.87 },
    { x: 3.52, y: 0.16, z: 0.02, rotX: 0.03, rotY: -0.34, rotZ: -0.21, scale: 0.83 },
  ];

  for (let i = 0; i < count; i++) {
    const rel = ((i - activeIndex) % count + count) % count;
    const isHero = rel === 0;

    if (isCompactViewport) {
      if (layoutMode === 'fan') {
        const centered = i - (count - 1) / 2;
        transforms.push({
          x: centered * 1.15,
          y: i % 2 === 0 ? -0.16 : 0.22,
          z: -Math.abs(centered) * 0.55 + (isHero ? 0.45 : 0),
          rotX: 0.04,
          rotY: -0.18 + centered * 0.14,
          rotZ: i % 2 === 0 ? 0.1 : -0.08,
          scale: isHero ? 0.8 : 0.62,
          lidOpenAngle: isHero && exploded ? 1.48 : 0,
          foilSpread: isHero ? (exploded ? 1.05 : 0.72) : 0,
          isHero,
        });
      } else if (isHero) {
        transforms.push({
          x: 0.0,
          y: exploded ? -0.08 : 0.06,
          z: exploded ? 0.42 : 0.64,
          rotX: exploded ? 0.08 : 0.04,
          rotY: 0.18,
          rotZ: 0.08,
          scale: exploded ? 0.82 : 0.88,
          lidOpenAngle: exploded ? 1.48 : 0,
          foilSpread: exploded ? 1.08 : 0.76,
          isHero: true,
        });
      } else {
        const flankSide = rel === 1 ? 1 : rel === 3 ? -1 : 1;
        const depthStep = rel === 2 ? 2 : 1;
        transforms.push({
          x: flankSide * (3.4 + depthStep * 0.85),
          y: 0.06,
          z: -1.95 - depthStep * 0.6,
          rotX: 0.02,
          rotY: -flankSide * 0.24,
          rotZ: flankSide * -0.1,
          scale: 0.52,
          lidOpenAngle: 0,
          foilSpread: 0,
          isHero: false,
        });
      }
      continue;
    }

    const base = cascadeBase[i];
    const fanSpreadBoost = layoutMode === 'fan' ? (i - 1.5) * 0.22 : 0;

    if (exploded) {
      if (isHero) {
        transforms.push({
          x: 0.48,
          y: -0.32,
          z: 1.52,
          rotX: 0.09,
          rotY: 0.14,
          rotZ: 0.03,
          scale: 1.04,
          lidOpenAngle: 1.84,
          foilSpread: 1.15,
          isHero: true,
        });
      } else {
        const isLeftFlank = base.x < 0.48;
        const awayOffset = isLeftFlank ? -0.68 : base.x < 1.6 ? 0.96 : 0.56;
        transforms.push({
          x: base.x + awayOffset + fanSpreadBoost,
          y: isLeftFlank ? 0.34 : base.y * 0.72,
          z: isLeftFlank ? base.z - 1.78 : base.z - 1.28,
          rotX: base.rotX,
          rotY: base.rotY,
          rotZ: base.rotZ,
          scale: base.scale * (isLeftFlank ? 0.7 : 0.78),
          lidOpenAngle: 0,
          foilSpread: 0.72,
          isHero: false,
        });
      }
      continue;
    }

    const nonHeroStepBack = !isHero ? -0.26 : 0;
    const activeZ = isHero
      ? Math.max(base.z + 0.38, 1.08)
      : base.z + nonHeroStepBack;
    const activeScale = isHero
      ? Math.max(base.scale + 0.07, 1.07)
      : base.scale * 0.96;

    transforms.push({
      x: base.x + fanSpreadBoost,
      y: base.y + (isHero ? 0.06 : 0),
      z: activeZ,
      rotX: base.rotX,
      rotY: base.rotY,
      rotZ: base.rotZ,
      scale: activeScale,
      lidOpenAngle: 0,
      foilSpread: 0.78,
      isHero,
    });
  }

  return transforms;
}

/**
 * Computes relative transforms for switching between the sleek 3-Pack carton
 * and the taller, deeper retail 12-Pack carton inside each pack rig.
 */
export function computeDualPackOffsets(
  activePackSize: PackSize,
  exploded: boolean,
  _isCompactViewport = false,
): DualPackLayout {
  const is12Primary = activePackSize === '12-pack';

  return {
    pack3: {
      x: 0,
      y: 0,
      z: is12Primary ? -0.15 : 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      scale: is12Primary ? 0.001 : 1.0,
      lidOpenAngle: !is12Primary && exploded ? 1.82 : 0,
      isPrimary: !is12Primary,
    },
    pack12: {
      x: 0,
      y: 0.04,
      z: is12Primary ? 0 : -0.15,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      scale: is12Primary ? 0.92 : 0.001,
      lidOpenAngle: is12Primary && exploded ? 1.85 : 0,
      isPrimary: is12Primary,
    },
  };
}

export function computeCameraTarget(
  zoomed: boolean,
  exploded: boolean,
  layoutMode: StageLayoutMode,
  isCompactViewport = false,
): CameraTarget {
  if (isCompactViewport) {
    if (layoutMode === 'fan') {
      return {
        x: 0,
        y: 0.04,
        z: zoomed ? 8.2 : 10.4,
        lookX: 0,
        lookY: 0,
        fov: 40,
      };
    }
    return {
      x: 0,
      y: 0.02,
      z: zoomed ? 5.9 : exploded ? 8.2 : 7.1,
      lookX: 0,
      lookY: -0.02,
      fov: zoomed ? 34 : 38,
    };
  }

  if (layoutMode === 'fan') {
    return {
      x: 0.15,
      y: 0.04,
      z: zoomed ? 7.4 : 9.1,
      lookX: 0.52,
      lookY: -0.02,
      fov: zoomed ? 34 : 38,
    };
  }
  if (zoomed) {
    return {
      x: 0.1,
      y: 0.14,
      z: 6.2,
      lookX: 0.4,
      lookY: 0.08,
      fov: 32,
    };
  }
  if (exploded) {
    return {
      x: 0.24,
      y: 0.14,
      z: 8.05,
      lookX: 0.36,
      lookY: -0.02,
      fov: 35,
    };
  }
  return {
    x: 0.12,
    y: 0.04,
    z: 8.6,
    lookX: 0.34,
    lookY: -0.04,
    fov: 36,
  };
}

export function clampRotationX(rad: number): number {
  const limit = 0.65;
  return Math.max(-limit, Math.min(limit, rad));
}

export function dampValue(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

export function getItemUnitPrice(varietyId: VarietyId, packSize: '3-pack' | '12-pack'): number {
  const product = PRODUCTS.find((p) => p.id === varietyId);
  if (!product) return 0;
  return packSize === '12-pack' ? product.price12Pack : product.price3Pack;
}

export function sanitizeGiftText(value: string, maxLength: number): string {
  return value.replace(/[\r\n]+/g, ' ').slice(0, maxLength);
}

export function computeCartSummary(
  items: CartItem[],
  giftWrapEnabled = false,
): {
  totalItems: number;
  subtotal: number;
  giftWrapFee: number;
  shipping: number;
  total: number;
  qualifiesFreeShipping: boolean;
} {
  let totalItems = 0;
  let subtotal = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    if (qty === 0) continue;
    totalItems += qty;
    subtotal += getItemUnitPrice(item.varietyId, item.packSize) * qty;
  }

  const roundedSubtotal = Math.round(subtotal * 100) / 100;
  const giftWrapFee = totalItems > 0 && giftWrapEnabled ? LUXURY_GIFT_WRAP_FEE : 0;
  const qualifiesFreeShipping = roundedSubtotal >= 15 || totalItems === 0;
  const shipping = qualifiesFreeShipping ? 0 : 2.5;
  const total = Math.round((roundedSubtotal + giftWrapFee + shipping) * 100) / 100;

  return {
    totalItems,
    subtotal: roundedSubtotal,
    giftWrapFee,
    shipping,
    total,
    qualifiesFreeShipping,
  };
}

export function validateCheckoutForm(input: CheckoutFormInput): CheckoutValidationResult {
  const errors: CheckoutValidationResult['errors'] = {};

  if (input.fullName.trim().length < 2) {
    errors.fullName = 'Please enter your full name.';
  }

  const emailTrimmed = input.email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
    errors.email = 'Please enter a valid email address.';
  }

  if (input.address.trim().length < 5) {
    errors.address = 'Please enter a delivery street address.';
  }

  if (input.city.trim().length < 2) {
    errors.city = 'Please enter your city.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
