import test from 'node:test';
import assert from 'node:assert/strict';
import { createGoldRubyParticles, stepParticleField } from './particlePhysics';

test('createGoldRubyParticles creates balanced gold and ruby dust within bounds', () => {
  const particles = createGoldRubyParticles(160, false);
  assert.equal(particles.length, 160);

  const rubyCount = particles.filter((p) => p.isRuby).length;
  const goldCount = particles.length - rubyCount;
  assert.ok(rubyCount > 40 && rubyCount < 100);
  assert.ok(goldCount > 60 && goldCount < 120);

  for (const p of particles) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z));
    assert.ok(p.size > 0.05 && p.size < 0.5);
  }
});

test('stepParticleField imparts swirl velocity and glow to particles near moving pointer', () => {
  const particles = createGoldRubyParticles(60, false);
  // Anchor particle 0 right near pointer target
  particles[0].homeX = 0.5;
  particles[0].homeY = 0.2;
  particles[0].x = 0.5;
  particles[0].y = 0.2;

  // Anchor particle 1 far away from pointer
  particles[1].homeX = 12;
  particles[1].homeY = 12;
  particles[1].x = 12;
  particles[1].y = 12;

  stepParticleField(
    particles,
    { active: true, worldX: 0.2, worldY: 0.1, velX: 3.5, velY: 1.2 },
    1.0,
    0.016,
    false,
  );

  const nearSpeed = Math.hypot(particles[0].vx, particles[0].vy);
  const farSpeed = Math.hypot(particles[1].vx, particles[1].vy);

  assert.ok(nearSpeed > farSpeed * 4);
  assert.ok(particles[0].glow > 0.35);
  assert.equal(particles[1].glow, 0);
});

test('stepParticleField settles smoothly when pointer is inactive and respects reduced motion', () => {
  const particles = createGoldRubyParticles(20, true);
  particles[0].vx = 2.0;
  particles[0].glow = 0.9;

  for (let i = 0; i < 60; i++) {
    stepParticleField(
      particles,
      { active: false, worldX: 0, worldY: 0, velX: 0, velY: 0 },
      i * 0.016,
      0.016,
      false,
    );
  }
  assert.ok(particles[0].glow < 0.05);
  assert.ok(Math.abs(particles[0].x - particles[0].homeX) < 0.6);

  stepParticleField(
    particles,
    { active: true, worldX: particles[0].homeX, worldY: particles[0].homeY, velX: 5, velY: 5 },
    2.0,
    0.016,
    true,
  );
  assert.equal(particles[0].x, particles[0].homeX);
  assert.equal(particles[0].glow, 0);
});
