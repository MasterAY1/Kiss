import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampRotationX,
  computeCameraTarget,
  computeCartSummary,
  computeDualPackOffsets,
  computeSlotTransforms,
  dampValue,
  stepVariety,
  validateCheckoutForm,
} from './carouselLogic';

test('stepVariety wraps around cleanly in both directions', () => {
  assert.equal(stepVariety('classic-red', 1), 'ultra-thin');
  assert.equal(stepVariety('scented', 1), 'classic-red');
  assert.equal(stepVariety('classic-red', -1), 'scented');
  assert.equal(stepVariety('ribbed', 2), 'classic-red');
});

test('computeSlotTransforms stages all 4 packs in a left-to-right editorial cascade with closed lids by default', () => {
  const slots = computeSlotTransforms(0, 'carousel', false);
  assert.equal(slots.length, 4);
  assert.equal(slots[0].isHero, true);
  assert.ok(slots[0].z > slots[1].z);
  assert.ok(slots[1].x > slots[0].x);
  assert.ok(slots[2].x > slots[1].x);
  assert.ok(slots[3].x > slots[2].x);
  assert.equal(slots[0].lidOpenAngle, 0);
  assert.equal(slots[1].lidOpenAngle, 0);
});

test('computeSlotTransforms exploded mode opens active carton lid and widens foil spread', () => {
  const normal = computeSlotTransforms(1, 'carousel', false);
  const exploded = computeSlotTransforms(1, 'carousel', true);
  assert.equal(exploded[1].isHero, true);
  assert.ok(exploded[1].lidOpenAngle > normal[1].lidOpenAngle);
  assert.ok(exploded[1].foilSpread > normal[1].foilSpread);
});

test('computeSlotTransforms fan mode displays all 4 packs across horizontal arc with active emphasis', () => {
  const fan = computeSlotTransforms(2, 'fan', false);
  assert.equal(fan.length, 4);
  assert.ok(fan[0].x < fan[1].x && fan[1].x < fan[2].x && fan[2].x < fan[3].x);
  assert.equal(fan[2].isHero, true);
  assert.ok(fan[2].z > fan[1].z);
});

test('computeCameraTarget moves closer on zoom and wider on fan layout', () => {
  const normal = computeCameraTarget(false, false, 'carousel');
  const zoomed = computeCameraTarget(true, false, 'carousel');
  const fan = computeCameraTarget(false, false, 'fan');
  const mobile = computeCameraTarget(false, false, 'carousel', true);
  assert.ok(zoomed.z < normal.z);
  assert.ok(fan.z > normal.z);
  assert.equal(mobile.lookX, 0);
});

test('computeSlotTransforms frames active hero carton cleanly on compact mobile viewports', () => {
  const mobileSlots = computeSlotTransforms(0, 'carousel', false, true);
  assert.equal(mobileSlots[0].isHero, true);
  assert.equal(mobileSlots[0].x, 0);
  assert.ok(mobileSlots[0].scale < 0.95);
  assert.ok(mobileSlots[1].z < mobileSlots[0].z);
});

test('computeDualPackOffsets morphs cleanly between sleek 3-pack and tall retail 12-pack cartons', () => {
  const layout3 = computeDualPackOffsets('3-pack', false, false);
  assert.equal(layout3.pack3.isPrimary, true);
  assert.equal(layout3.pack12.isPrimary, false);
  assert.equal(layout3.pack3.scale, 1.0);
  assert.ok(layout3.pack12.scale < 0.01);
  assert.equal(layout3.pack3.lidOpenAngle, 0);

  const layout12 = computeDualPackOffsets('12-pack', true, false);
  assert.equal(layout12.pack12.isPrimary, true);
  assert.equal(layout12.pack3.isPrimary, false);
  assert.ok(layout12.pack12.scale > 0.85);
  assert.ok(layout12.pack3.scale < 0.01);
  assert.ok(layout12.pack12.lidOpenAngle > 1.2);
});

test('clampRotationX and dampValue keep transforms bounded and smooth', () => {
  assert.equal(clampRotationX(2.5), 0.65);
  assert.equal(clampRotationX(-2.5), -0.65);
  const mid = dampValue(0, 10, 6, 0.016);
  assert.ok(mid > 0 && mid < 10);
});

test('computeCartSummary calculates totals and free shipping threshold accurately', () => {
  const underThreshold = computeCartSummary([
    { varietyId: 'classic-red', packSize: '3-pack', quantity: 2 },
  ]);
  assert.equal(underThreshold.totalItems, 2);
  assert.equal(underThreshold.subtotal, 2.0);
  assert.equal(underThreshold.shipping, 2.5);
  assert.equal(underThreshold.total, 4.5);
  assert.equal(underThreshold.qualifiesFreeShipping, false);

  const overThreshold = computeCartSummary([
    { varietyId: 'ultra-thin', packSize: '12-pack', quantity: 4 },
  ]);
  assert.equal(overThreshold.subtotal, 18.0);
  assert.equal(overThreshold.shipping, 0);
  assert.equal(overThreshold.total, 18.0);
  assert.equal(overThreshold.qualifiesFreeShipping, true);
});

test('validateCheckoutForm rejects empty fields and accepts valid input', () => {
  const invalid = validateCheckoutForm({
    fullName: '',
    email: 'not-an-email',
    address: '12',
    city: '',
    discreetPackaging: true,
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.address);
  assert.ok(invalid.errors.city);

  const valid = validateCheckoutForm({
    fullName: 'Amara Okafor',
    email: 'amara@example.com',
    address: '42 Victoria Island Crescent',
    city: 'Lagos',
    discreetPackaging: true,
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('computeCartSummary applies luxury gift wrap fee only when bag has items', () => {
  const emptyWithGift = computeCartSummary([], true);
  assert.equal(emptyWithGift.giftWrapFee, 0);
  assert.equal(emptyWithGift.total, 0);

  const singleWithGift = computeCartSummary(
    [{ varietyId: 'classic-red', packSize: '3-pack', quantity: 1 }],
    true,
  );
  assert.equal(singleWithGift.subtotal, 1.0);
  assert.equal(singleWithGift.giftWrapFee, 3.0);
  assert.equal(singleWithGift.shipping, 2.5);
  assert.equal(singleWithGift.total, 6.5);
});

