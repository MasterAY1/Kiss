import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyTouchGesture,
  computeSwipeToCartProgress,
  isValidRoomCode,
  normalizeDeviceTilt,
  normalizeRoomCode,
  parseRemoteMessage,
} from './remoteProtocol';

test('room code normalization and validation enforce 6 alphanumeric characters', () => {
  assert.equal(normalizeRoomCode(' ab-12 cd '), 'AB12CD');
  assert.equal(isValidRoomCode('AB12CD'), true);
  assert.equal(isValidRoomCode('abc123'), false);
  assert.equal(isValidRoomCode('AB12'), false);
  assert.equal(isValidRoomCode('AB12CD9'), false);
});

test('parseRemoteMessage validates payloads and clamps bounds safely', () => {
  const validTilt = parseRemoteMessage(
    JSON.stringify({ type: 'controller:tilt', roomId: 'k7m9p2', beta: 140, gamma: -15 }),
  );
  assert.deepEqual(validTilt, {
    type: 'controller:tilt',
    roomId: 'K7M9P2',
    beta: 90,
    gamma: -15,
  });

  const validSwipe = parseRemoteMessage(
    JSON.stringify({ type: 'controller:swipe', roomId: 'K7M9P2', direction: 'left' }),
  );
  assert.deepEqual(validSwipe, {
    type: 'controller:swipe',
    roomId: 'K7M9P2',
    direction: 'left',
  });

  const validCart = parseRemoteMessage(
    JSON.stringify({
      type: 'controller:add-to-cart',
      roomId: 'k7m9p2',
      varietyId: 'ribbed',
      packSize: '12-pack',
    }),
  );
  assert.deepEqual(validCart, {
    type: 'controller:add-to-cart',
    roomId: 'K7M9P2',
    varietyId: 'ribbed',
    packSize: '12-pack',
  });

  const validPackSize = parseRemoteMessage(
    JSON.stringify({
      type: 'controller:pack-size',
      roomId: 'K7M9P2',
      packSize: '12-pack',
    }),
  );
  assert.deepEqual(validPackSize, {
    type: 'controller:pack-size',
    roomId: 'K7M9P2',
    packSize: '12-pack',
  });

  // Invalid inputs rejected cleanly
  assert.equal(parseRemoteMessage('not-json'), null);
  assert.equal(
    parseRemoteMessage(JSON.stringify({ type: 'controller:tilt', roomId: 'BAD', beta: 10, gamma: 10 })),
    null,
  );
  assert.equal(
    parseRemoteMessage(JSON.stringify({ type: 'controller:variety', roomId: 'K7M9P2', varietyId: 'unknown' })),
    null,
  );
  assert.equal(
    parseRemoteMessage(JSON.stringify({ type: 'controller:swipe', roomId: 'K7M9P2', direction: 'diagonal' })),
    null,
  );
  assert.equal(
    parseRemoteMessage(JSON.stringify({ type: 'controller:add-to-cart', roomId: 'K7M9P2', varietyId: 'bogus' })),
    null,
  );
});

test('computeSwipeToCartProgress bounds drag progress and detects commit threshold', () => {
  assert.deepEqual(computeSwipeToCartProgress(-20, 200), { progress: 0, committed: false });
  assert.deepEqual(computeSwipeToCartProgress(100, 200), { progress: 0.5, committed: false });
  assert.deepEqual(computeSwipeToCartProgress(150, 200), { progress: 0.75, committed: true });
  assert.deepEqual(computeSwipeToCartProgress(300, 200), { progress: 1, committed: true });
});

test('normalizeDeviceTilt applies deadzone, calibration baseline, and smooth bounds', () => {
  const centered = normalizeDeviceTilt(43, 1, 42, 0);
  assert.equal(centered.pitchRad, 0);
  assert.equal(centered.rollRad, 0);

  const tiltedRight = normalizeDeviceTilt(42, 35, 42, 0);
  assert.equal(tiltedRight.normX, 1);
  assert.ok(tiltedRight.rollRad > 0.7 && tiltedRight.rollRad <= 0.8);

  const extreme = normalizeDeviceTilt(180, -180, 42, 0);
  assert.equal(extreme.normX, -1);
  assert.equal(extreme.normY, 1);
});

test('classifyTouchGesture distinguishes directional swipes, drags, and taps', () => {
  assert.deepEqual(classifyTouchGesture(-95, 8, 210), { kind: 'swipe', direction: 'left' });
  assert.deepEqual(classifyTouchGesture(110, -12, 180), { kind: 'swipe', direction: 'right' });
  assert.deepEqual(classifyTouchGesture(6, -85, 220), { kind: 'swipe', direction: 'up' });
  assert.deepEqual(classifyTouchGesture(4, 92, 260), { kind: 'swipe', direction: 'down' });
  assert.deepEqual(classifyTouchGesture(85, 10, 750), { kind: 'drag' });
  assert.deepEqual(classifyTouchGesture(3, -4, 90), { kind: 'tap' });
});
