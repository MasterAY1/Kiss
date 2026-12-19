export interface ParticleSeed {
  homeX: number;
  homeY: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  phase: number;
  driftSpeed: number;
  glow: number;
  isRuby: boolean;
  colorR: number;
  colorG: number;
  colorB: number;
}

export interface PointerFieldInput {
  active: boolean;
  worldX: number;
  worldY: number;
  velX: number;
  velY: number;
}

/**
 * Deterministic PRNG (Mulberry32) so particle dust framing is repeatable & lush on every paint.
 */
function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Creates a balanced luxury 3D cloud of champagne-gold and luminous ruby dust particles.
 */
export function createGoldRubyParticles(
  count: number,
  isCompactViewport = false,
): ParticleSeed[] {
  const rand = createSeededRandom(201507);
  const particles: ParticleSeed[] = [];

  const spreadX = isCompactViewport ? 6.2 : 11.4;
  const spreadY = isCompactViewport ? 7.6 : 6.4;

  // Curated gold & ruby palette in linear-friendly RGB [0..1]
  const goldShades: [number, number, number][] = [
    [0.98, 0.86, 0.56], // Warm champagne gold
    [1.0, 0.94, 0.76],  // Soft starlight cream-gold
    [0.9, 0.72, 0.36],  // Rich burnished gold
  ];
  const rubyShades: [number, number, number][] = [
    [0.95, 0.2, 0.34],  // Luminous ruby
    [0.84, 0.1, 0.24],  // Deep velvet crimson-ruby
    [1.0, 0.42, 0.52],  // Rose-ruby glint
  ];

  for (let i = 0; i < count; i++) {
    // Cluster 65% of dust near the diagonal silk ribbon corridor for cinematic density
    const alongRibbon = rand() < 0.65;
    let homeX: number;
    let homeY: number;
    let homeZ: number;

    if (alongRibbon) {
      const u = (rand() - 0.5) * 2; // -1..1
      homeX = u * (spreadX * 0.48) + (rand() - 0.5) * 2.2;
      homeY = u * (spreadY * 0.34) + (rand() - 0.5) * 2.0;
      homeZ = -1.9 + rand() * 3.8;
    } else {
      homeX = (rand() - 0.5) * spreadX;
      homeY = (rand() - 0.5) * spreadY;
      homeZ = -2.2 + rand() * 4.2;
    }

    // 58% champagne gold, 42% luminous ruby dust
    const isRuby = rand() < 0.42;
    const palette = isRuby ? rubyShades : goldShades;
    const shade = palette[Math.floor(rand() * palette.length)];

    // Fine dust with occasional bokeh hero motes
    const sizeRoll = rand();
    const size =
      sizeRoll > 0.9
        ? 0.24 + rand() * 0.14
        : sizeRoll > 0.6
          ? 0.14 + rand() * 0.08
          : 0.075 + rand() * 0.06;

    particles.push({
      homeX,
      homeY,
      homeZ,
      x: homeX,
      y: homeY,
      z: homeZ,
      vx: 0,
      vy: 0,
      vz: 0,
      size,
      phase: rand() * Math.PI * 2,
      driftSpeed: 0.38 + rand() * 0.65,
      glow: 0,
      isRuby,
      colorR: shade[0],
      colorG: shade[1],
      colorB: shade[2],
    });
  }

  return particles;
}

/**
 * Steps the 3D gold & ruby particle dust field forward in time with organic floating drift
 * and silky magnetic swirl + wake response to mouse/touch movement.
 */
export function stepParticleField(
  particles: ParticleSeed[],
  pointer: PointerFieldInput,
  elapsed: number,
  dt: number,
  reducedMotion = false,
): void {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
  const interactRadius = 2.35;
  const interactRadiusSq = interactRadius * interactRadius;
  const springK = 2.6;
  const damping = Math.exp(-3.4 * safeDt);
  const glowDecay = Math.exp(-4.2 * safeDt);

  const speedMag = Math.min(
    8,
    Math.hypot(pointer.velX, pointer.velY),
  );

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];

    // Weightless organic floating anchor
    const driftX = reducedMotion
      ? 0
      : Math.sin(elapsed * p.driftSpeed + p.phase) * 0.22;
    const driftY = reducedMotion
      ? 0
      : Math.cos(elapsed * p.driftSpeed * 0.85 + p.phase * 1.3) * 0.26;
    const driftZ = reducedMotion
      ? 0
      : Math.sin(elapsed * p.driftSpeed * 0.6 + p.phase * 0.7) * 0.14;

    const targetX = p.homeX + driftX;
    const targetY = p.homeY + driftY;
    const targetZ = p.homeZ + driftZ;

    if (reducedMotion) {
      p.x = targetX;
      p.y = targetY;
      p.z = targetZ;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.glow = 0;
      continue;
    }

    // Gentle spring back to organic floating orbit
    p.vx += (targetX - p.x) * springK * safeDt;
    p.vy += (targetY - p.y) * springK * safeDt;
    p.vz += (targetZ - p.z) * springK * safeDt;

    // Interactive mouse / touch swirl & wake impulse
    if (pointer.active) {
      const dx = p.x - pointer.worldX;
      const dy = p.y - pointer.worldY;
      const distSq = dx * dx + dy * dy;

      if (distSq < interactRadiusSq && distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const falloff = 1 - dist / interactRadius;
        const influence = falloff * falloff;
        const invDist = 1 / dist;
        const nx = dx * invDist;
        const ny = dy * invDist;

        // Soft silk eddy: subtle radial parting + graceful tangential swirl + pointer wake
        const radialPush = (1.6 + speedMag * 0.35) * influence * safeDt;
        const swirlPush = (1.35 + speedMag * 0.25) * influence * safeDt;
        const swirlDir = p.isRuby ? -1 : 1;

        p.vx += nx * radialPush - ny * swirlPush * swirlDir + pointer.velX * 0.22 * influence * safeDt;
        p.vy += ny * radialPush + nx * swirlPush * swirlDir + pointer.velY * 0.22 * influence * safeDt;
        p.vz += influence * 0.85 * safeDt * (p.isRuby ? 0.8 : 1.1);

        // Shimmering stardust bloom as cursor glides past
        const targetGlow = Math.min(1, influence * (0.75 + speedMag * 0.18));
        if (targetGlow > p.glow) {
          p.glow = targetGlow;
        }
      }
    }

    // Smooth fluid damping and position integration
    p.vx *= damping;
    p.vy *= damping;
    p.vz *= damping;
    p.glow *= glowDecay;

    p.x += p.vx * safeDt;
    p.y += p.vy * safeDt;
    p.z += p.vz * safeDt;
  }
}
