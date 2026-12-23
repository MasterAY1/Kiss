import * as THREE from 'three';
import { type ProductVariety } from '../data/products';

export interface ProductTextureBundle {
  frontMap: THREE.CanvasTexture;
  frontMap12: THREE.CanvasTexture;
  frontRoughnessMap: THREE.CanvasTexture;
  frontRoughnessMap12: THREE.CanvasTexture;
  frontMetalnessMap: THREE.CanvasTexture;
  frontMetalnessMap12: THREE.CanvasTexture;
  frontBumpMap: THREE.CanvasTexture;
  frontBumpMap12: THREE.CanvasTexture;
  backMap: THREE.CanvasTexture;
  sideMap: THREE.CanvasTexture;
  sideMap12: THREE.CanvasTexture;
  topMap: THREE.CanvasTexture;
  topMap12: THREE.CanvasTexture;
  foilMap: THREE.CanvasTexture;
  foilBumpMap: THREE.CanvasTexture;
  foilRoughnessMap: THREE.CanvasTexture;
  latexRimColorMap: THREE.CanvasTexture;
  latexMembraneColorMap: THREE.CanvasTexture;
  latexMembraneAlphaMap: THREE.CanvasTexture;
  latexBumpMap: THREE.CanvasTexture;
  latexRoughnessMap: THREE.CanvasTexture;
  leafletMap: THREE.CanvasTexture;
  innerTrayMap: THREE.CanvasTexture;
  dispose: () => void;
}

function configureColorTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function configureDataTexture(
  canvas: HTMLCanvasElement,
  maxAniso: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Deterministic lightweight hash for realistic laminated cardstock micro-grain & foil crinkles.
 */
function seededNoise(i: number): number {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Draws subtle physical paperboard grain, folded-edge crease shadows, and top tuck-flap score line.
 */
function drawPaperboardMicroRealism(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  isLight: boolean,
): void {
  ctx.save();

  // Subtle top tuck-flap crease shadow & thin bright paper fold ridge
  const flapY = 26;
  const topCrease = ctx.createLinearGradient(0, 0, 0, flapY + 14);
  topCrease.addColorStop(0, isLight ? 'rgba(255, 250, 232, 0.28)' : 'rgba(255, 255, 255, 0.16)');
  topCrease.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
  topCrease.addColorStop(0.85, 'rgba(0, 0, 0, 0.24)');
  topCrease.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topCrease;
  ctx.fillRect(0, 0, w, flapY + 14);

  // Subtle folded vertical corner specular highlight on left and gentle shadow on right
  const leftEdge = ctx.createLinearGradient(0, 0, 32, 0);
  leftEdge.addColorStop(0, isLight ? 'rgba(255, 252, 240, 0.42)' : 'rgba(255, 244, 240, 0.22)');
  leftEdge.addColorStop(0.35, 'rgba(255, 255, 255, 0.05)');
  leftEdge.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = leftEdge;
  ctx.fillRect(0, 0, 32, h);

  const rightEdge = ctx.createLinearGradient(w - 36, 0, w, 0);
  rightEdge.addColorStop(0, 'rgba(0, 0, 0, 0)');
  rightEdge.addColorStop(0.75, 'rgba(0, 0, 0, 0.14)');
  rightEdge.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
  ctx.fillStyle = rightEdge;
  ctx.fillRect(w - 36, 0, 36, h);

  // Bottom fold shadow grounding
  const bottomEdge = ctx.createLinearGradient(0, h - 38, 0, h);
  bottomEdge.addColorStop(0, 'rgba(0, 0, 0, 0)');
  bottomEdge.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  ctx.fillStyle = bottomEdge;
  ctx.fillRect(0, h - 38, w, 38);

  // Fine satin paperboard micro-grain flecks
  ctx.globalAlpha = isLight ? 0.045 : 0.032;
  for (let i = 0; i < 1600; i++) {
    const gx = seededNoise(i * 3 + 1) * w;
    const gy = seededNoise(i * 3 + 2) * h;
    const bright = seededNoise(i * 3 + 3) > 0.5;
    ctx.fillStyle = bright ? '#FFFFFF' : '#000000';
    ctx.fillRect(gx, gy, 2.2, 2.2);
  }

  // Ultra Thin brushed metallic horizontal satin micro-sheen
  if (isLight) {
    ctx.globalAlpha = 0.045;
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? '#FFFDF2' : '#7D5B1C';
      ctx.fillRect(0, y, w, 1);
    }
  }

  ctx.restore();
}

function drawDktMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.font = '800 72px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('dkt', 0, 0);
  ctx.font = '600 15.5px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.letterSpacing = '3px';
  ctx.fillText('INTERNATIONAL', 3, 72);
  ctx.restore();
}

function drawGoldWreathSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Drop shadow under hot-foil stamped emblem
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 6;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#180E0A';
  ctx.fill();
  ctx.restore();

  // Metallic gold specular gradient
  const outerGrad = ctx.createLinearGradient(-radius, -radius, radius, radius);
  outerGrad.addColorStop(0, '#FFF2C8');
  outerGrad.addColorStop(0.28, '#E7C478');
  outerGrad.addColorStop(0.56, '#A97B2E');
  outerGrad.addColorStop(0.8, '#F4DC9F');
  outerGrad.addColorStop(1, '#845B1A');

  // Dark satin inner medal with soft radial gloss
  const innerBg = ctx.createRadialGradient(-radius * 0.25, -radius * 0.3, 8, 0, 0, radius);
  innerBg.addColorStop(0, '#2F1F16');
  innerBg.addColorStop(0.65, '#190F0B');
  innerBg.addColorStop(1, '#0F0806');

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = innerBg;
  ctx.fill();
  ctx.lineWidth = 6.5;
  ctx.strokeStyle = outerGrad;
  ctx.stroke();

  // Inner engraved hairline ring
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.87, 0, Math.PI * 2);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = 'rgba(247, 224, 166, 0.82)';
  ctx.stroke();

  // Laurel leaves left & right
  ctx.fillStyle = outerGrad;
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 0.62 - i * 0.22) * side - Math.PI / 2;
      const lx = Math.cos(angle + Math.PI / 2) * radius * 0.72 * side;
      const ly = Math.sin(angle + Math.PI / 2) * radius * 0.72;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(side * (0.45 + i * 0.14));
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.045, radius * 0.095, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Top stars
  ctx.fillStyle = '#FAE7B4';
  ctx.font = `700 ${Math.round(radius * 0.14)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★  ★  ★', 0, -radius * 0.52);

  // Center text
  ctx.fillStyle = '#FFF0C6';
  ctx.font = `600 ${Math.round(radius * 0.24)}px "Cormorant Garamond", Georgia, serif`;
  ctx.fillText('Since', 0, -radius * 0.14);
  ctx.font = `700 ${Math.round(radius * 0.38)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText('2015', 0, radius * 0.18);

  // Bottom micro caption
  ctx.fillStyle = 'rgba(248, 228, 178, 0.9)';
  ctx.font = `700 ${Math.round(radius * 0.092)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText('HIGH QUALITY CONDOMS', 0, radius * 0.56);

  ctx.restore();
}

interface PortraitCropSpec {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  counterRotateRad: number;
}

// Authentic couple portrait crops sampled directly from the user's reference showcase image
const VARIETY_PORTRAIT_CROPS: Record<ProductVariety['id'], PortraitCropSpec> = {
  'classic-red': { sx: 0.436, sy: 0.33, sw: 0.064, sh: 0.194, counterRotateRad: 0.24 },
  'ultra-thin': { sx: 0.593, sy: 0.222, sw: 0.058, sh: 0.182, counterRotateRad: -0.14 },
  ribbed: { sx: 0.72, sy: 0.418, sw: 0.058, sh: 0.162, counterRotateRad: -0.2 },
  scented: { sx: 0.856, sy: 0.336, sw: 0.057, sh: 0.162, counterRotateRad: -0.2 },
};

function drawEditorialCoupleOval(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  tintHex: string,
  varietyId: ProductVariety['id'],
  portraitImg?: HTMLImageElement | null,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Crisp printed glossy photo window oval
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.save();
  ctx.clip();

  if (portraitImg && portraitImg.naturalWidth > 0) {
    const crop = VARIETY_PORTRAIT_CROPS[varietyId];
    const iw = portraitImg.naturalWidth;
    const ih = portraitImg.naturalHeight;
    ctx.rotate(crop.counterRotateRad);
    ctx.filter = 'contrast(1.09) saturate(1.12) brightness(1.03)';
    ctx.drawImage(
      portraitImg,
      iw * crop.sx,
      ih * crop.sy,
      iw * crop.sw,
      ih * crop.sh,
      -rx * 1.24,
      -ry * 1.16,
      rx * 2.48,
      ry * 2.32,
    );
    ctx.filter = 'none';
  } else {
    const bg = ctx.createRadialGradient(-rx * 0.25, -ry * 0.25, 10, 0, 0, ry * 1.15);
    bg.addColorStop(0, '#E8B67A');
    bg.addColorStop(0.5, '#8B4930');
    bg.addColorStop(1, '#260C0C');
    ctx.fillStyle = bg;
    ctx.fillRect(-rx - 20, -ry - 20, rx * 2 + 40, ry * 2 + 40);
  }

  // Soft studio highlight gloss across the photo print
  const photoGloss = ctx.createLinearGradient(-rx, -ry, rx * 0.6, ry * 0.4);
  photoGloss.addColorStop(0, 'rgba(255, 250, 240, 0.16)');
  photoGloss.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  photoGloss.addColorStop(1, 'rgba(18, 4, 6, 0.24)');
  ctx.fillStyle = photoGloss;
  ctx.fillRect(-rx - 20, -ry - 20, rx * 2 + 40, ry * 2 + 40);

  ctx.restore();

  // Subtle recessed hairline edge matching real offset print registration
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = tintHex;
  ctx.stroke();

  ctx.restore();
}

function drawRibbedMotif(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Crisp sculpted 3D raised dot grid across lower two-thirds of the sapphire box
  ctx.save();
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 12; col++) {
      const dx = 46 + col * 84 + (row % 2 === 0 ? 0 : 18);
      const dy = h * 0.42 + row * 56;
      if (dy > h - 54 || dx > w - 36) continue;
      // Top-left bright specular catch on each raised blind-embossed dot
      const dotGrad = ctx.createRadialGradient(dx - 3, dy - 3, 1, dx, dy, 12);
      dotGrad.addColorStop(0, 'rgba(164, 198, 255, 0.48)');
      dotGrad.addColorStop(0.45, 'rgba(54, 96, 184, 0.16)');
      dotGrad.addColorStop(0.82, 'rgba(6, 14, 42, 0.36)');
      dotGrad.addColorStop(1, 'rgba(6, 14, 42, 0)');
      ctx.fillStyle = dotGrad;
      ctx.beginPath();
      ctx.arc(dx, dy, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBerrySilkMotif(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  const sheen = ctx.createRadialGradient(w * 0.24, h * 0.22, 32, w * 0.46, h * 0.48, w * 0.94);
  sheen.addColorStop(0, 'rgba(255, 196, 232, 0.22)');
  sheen.addColorStop(0.55, 'rgba(148, 28, 108, 0.08)');
  sheen.addColorStop(1, 'rgba(24, 2, 18, 0.28)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function paintFrontCanvas(
  canvas: HTMLCanvasElement,
  product: ProductVariety,
  portraitImg?: HTMLImageElement | null,
  packCount: 3 | 12 = 3,
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d')!;
  const isPocket3 = packCount === 3;
  const isLight = product.id === 'ultra-thin';

  const textColor = isLight ? '#452E0D' : '#FCF7F2';
  const subTextColor = isLight ? 'rgba(69, 46, 13, 0.88)' : 'rgba(252, 247, 242, 0.92)';

  // Rich commercial studio print gradient
  const bg = ctx.createLinearGradient(0, 0, w, h);
  if (isLight) {
    bg.addColorStop(0, '#EAD59F');
    bg.addColorStop(0.32, '#DFC383');
    bg.addColorStop(0.72, '#C7A259');
    bg.addColorStop(1, '#A47D39');
  } else {
    bg.addColorStop(0, product.palette.primaryHex);
    bg.addColorStop(0.52, product.palette.primaryHex);
    bg.addColorStop(1, product.palette.secondaryHex);
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Diagonal studio softbox reflection falloff across laminated paperboard
  const sheen = ctx.createRadialGradient(
    w * 0.24,
    h * 0.18,
    40,
    w * 0.36,
    h * 0.32,
    w * 0.98,
  );
  sheen.addColorStop(
    0,
    isLight ? 'rgba(255, 252, 238, 0.42)' : 'rgba(255, 238, 232, 0.16)',
  );
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Motif & authentic couple photography per variety
  if (product.motif === 'classic-seal') {
    drawGoldWreathSeal(
      ctx,
      w * 0.27,
      isPocket3 ? h * 0.43 : h * 0.38,
      isPocket3 ? 128 : 136,
    );
    drawEditorialCoupleOval(
      ctx,
      w * 0.77,
      isPocket3 ? h * 0.34 : h * 0.32,
      isPocket3 ? 152 : 152,
      isPocket3 ? 224 : 224,
      'rgba(244, 212, 152, 0.48)',
      product.id,
      portraitImg,
    );
  } else if (product.motif === 'feather') {
    drawEditorialCoupleOval(
      ctx,
      w * 0.76,
      isPocket3 ? h * 0.33 : h * 0.31,
      isPocket3 ? 148 : 148,
      isPocket3 ? 216 : 216,
      'rgba(255, 250, 234, 0.62)',
      product.id,
      portraitImg,
    );
  } else if (product.motif === 'ribbed-wave') {
    drawRibbedMotif(ctx, w, h);
    drawEditorialCoupleOval(
      ctx,
      w * 0.77,
      isPocket3 ? h * 0.34 : h * 0.32,
      isPocket3 ? 146 : 146,
      isPocket3 ? 208 : 208,
      'rgba(170, 200, 255, 0.46)',
      product.id,
      portraitImg,
    );
  } else {
    drawBerrySilkMotif(ctx, w, h);
    drawEditorialCoupleOval(
      ctx,
      w * 0.77,
      isPocket3 ? h * 0.34 : h * 0.32,
      isPocket3 ? 146 : 146,
      isPocket3 ? 208 : 208,
      'rgba(250, 198, 236, 0.46)',
      product.id,
      portraitImg,
    );
  }

  // Brand lockup top-left
  drawDktMark(ctx, 66, isPocket3 ? 62 : 68, textColor, isPocket3 ? 0.98 : 1.02);

  // Headline & subtitle below dkt mark
  ctx.fillStyle = subTextColor;
  ctx.textBaseline = 'top';
  ctx.font = '600 37px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(product.boxHeadline, 66, isPocket3 ? 196 : 204);

  // Word-wrap subtitle neatly on left column clear of portrait oval
  ctx.font = '400 29px "Plus Jakarta Sans", sans-serif';
  const subWords = product.boxSubtitle.split(' ');
  const maxSubW = w * 0.49;
  let line = '';
  let subY = isPocket3 ? 248 : 256;
  for (const word of subWords) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxSubW && line) {
      ctx.fillText(line, 66, subY);
      line = word;
      subY += 37;
    } else {
      line = testLine;
    }
  }
  if (line) ctx.fillText(line, 66, subY);

  // Hero italic serif 'kiss' wordmark
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = isPocket3
    ? 'italic 600 318px "Cormorant Garamond", Georgia, serif'
    : 'italic 600 312px "Cormorant Garamond", Georgia, serif';

  const kissY = isPocket3 ? h * 0.705 : h * 0.62;
  if (isLight) {
    // Deeply stamped 3D metallic brass/gold foil 'kiss' matching Ultra Thin reference box
    ctx.shadowColor = 'rgba(54, 30, 4, 0.65)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetX = 6;
    ctx.shadowOffsetY = 9;
    const goldGrad = ctx.createLinearGradient(w * 0.16, kissY - 120, w * 0.84, kissY + 125);
    goldGrad.addColorStop(0, '#FFF8DC');
    goldGrad.addColorStop(0.28, '#D7AD58');
    goldGrad.addColorStop(0.54, '#8A5E18');
    goldGrad.addColorStop(0.8, '#EBC97C');
    goldGrad.addColorStop(1, '#9E7328');
    ctx.fillStyle = goldGrad;
    ctx.fillText('kiss', w * 0.5, kissY);

    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = 'rgba(255, 250, 232, 0.82)';
    ctx.strokeText('kiss', w * 0.5, kissY);
  } else {
    // Crisp high-gloss spot-UV white wordmark with micro drop shadow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#FFFDFB';
    ctx.fillText('kiss', w * 0.5, kissY);
  }
  ctx.restore();

  if (isPocket3) {
    // Authentic 3-Pack bottom count strip matching reference packaging
    ctx.save();
    ctx.fillStyle = textColor;
    ctx.font = '500 102px "Cormorant Garamond", Georgia, serif';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('3', 66, h - 72);

    ctx.fillStyle = subTextColor;
    ctx.font = '500 31px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('condoms to increase pleasure and', 140, h - 112);
    ctx.fillText('protection', 140, h - 74);
    ctx.restore();
  } else {
    // Tall 12-Pack retail upright pack: gold 12-PACK seal + attribute strip underneath 'kiss'
    ctx.save();
    const badgeW = 236;
    const badgeH = 66;
    const bx = w - badgeW - 58;
    const by = 68;
    const badgeGrad = ctx.createLinearGradient(bx, by, bx + badgeW, by + badgeH);
    badgeGrad.addColorStop(0, '#FAF0CE');
    badgeGrad.addColorStop(0.5, '#D7B26B');
    badgeGrad.addColorStop(1, '#9E7631');
    ctx.fillStyle = isLight ? '#3B260A' : badgeGrad;
    ctx.beginPath();
    ctx.roundRect(bx, by, badgeW, badgeH, 33);
    ctx.fill();

    ctx.fillStyle = isLight ? '#F8E7C0' : '#1E0D06';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('12 PACK', bx + badgeW * 0.5, by + badgeH * 0.52);
    ctx.restore();

    // Retail attribute strip underneath 'kiss'
    ctx.save();
    const stripY = h * 0.775;
    const dividerColor = isLight ? 'rgba(69, 46, 13, 0.28)' : 'rgba(252, 247, 242, 0.24)';
    ctx.strokeStyle = dividerColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(68, stripY - 52);
    ctx.lineTo(w - 68, stripY - 52);
    ctx.moveTo(68, stripY + 60);
    ctx.lineTo(w - 68, stripY + 60);
    ctx.stroke();

    const attrs = [
      { top: product.specs.thicknessMm, bottom: 'WALL PROFILE' },
      { top: '100% TESTED', bottom: product.specs.isoStandard },
      { top: product.specs.nominalWidthMm, bottom: 'EASY-ON FIT' },
    ];
    const colW = (w - 136) / 3;
    attrs.forEach((attr, idx) => {
      const cx = 68 + colW * (idx + 0.5);
      ctx.textAlign = 'center';
      ctx.fillStyle = textColor;
      ctx.font = '700 29px "Plus Jakarta Sans", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(attr.top, cx, stripY - 10);
      ctx.fillStyle = subTextColor;
      ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(attr.bottom, cx, stripY + 28);
      if (idx < 2) {
        ctx.strokeStyle = dividerColor;
        ctx.beginPath();
        ctx.moveTo(68 + colW * (idx + 1), stripY - 34);
        ctx.lineTo(68 + colW * (idx + 1), stripY + 42);
        ctx.stroke();
      }
    });
    ctx.restore();

    // Bottom 12-pack count strip
    ctx.save();
    ctx.fillStyle = textColor;
    ctx.font = '600 124px "Cormorant Garamond", Georgia, serif';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('12', 68, h - 88);

    ctx.fillStyle = subTextColor;
    ctx.font = '500 31px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('condoms to increase pleasure and', 202, h - 136);
    ctx.fillText('protection · multi-strip retail box', 202, h - 94);
    ctx.restore();
  }

  // Real physical cardstock micro-grain, fold creases & top tuck-flap score line
  drawPaperboardMicroRealism(ctx, w, h, isLight);
}

/**
 * Generates matching physical PBR data maps (roughness, metalness, bump) for every front carton face
 * so spot-UV gloss, embossed lettering, hot-foil seals, and blind-embossed dots react realistically to light.
 */
function buildFrontPbrDataCanvases(
  product: ProductVariety,
  packCount: 3 | 12,
): {
  roughnessCanvas: HTMLCanvasElement;
  metalnessCanvas: HTMLCanvasElement;
  bumpCanvas: HTMLCanvasElement;
} {
  const isPocket3 = packCount === 3;
  const w = 512;
  const h = isPocket3 ? 650 : 740;
  const isLight = product.id === 'ultra-thin';

  const roughnessCanvas = document.createElement('canvas');
  roughnessCanvas.width = w;
  roughnessCanvas.height = h;
  const rCtx = roughnessCanvas.getContext('2d')!;

  const metalnessCanvas = document.createElement('canvas');
  metalnessCanvas.width = w;
  metalnessCanvas.height = h;
  const mCtx = metalnessCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Base laminated cardstock values:
  // Roughness: dark = glossy, light = matte. Satin paperboard ~0.36 (#5C), brushed champagne ~0.27 (#45)
  rCtx.fillStyle = isLight ? '#464646' : '#5E5E5E';
  rCtx.fillRect(0, 0, w, h);

  // Metalness: Ultra Thin has brushed champagne metallic board (#8C ~ 0.55); others satin cardstock (#14 ~ 0.08)
  mCtx.fillStyle = isLight ? '#8C8C8C' : '#141414';
  mCtx.fillRect(0, 0, w, h);

  // Bump neutral mid-gray
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Subtle paperboard micro-grain in roughness & bump so surface feels tactile, never plastic
  for (let i = 0; i < 1200; i++) {
    const gx = seededNoise(i * 5 + 11) * w;
    const gy = seededNoise(i * 5 + 12) * h;
    const v = seededNoise(i * 5 + 13) > 0.5 ? '#888888' : '#787878';
    bCtx.fillStyle = v;
    bCtx.fillRect(gx, gy, 2, 2);
  }

  // Top tuck-flap score crease line in bump map
  bCtx.fillStyle = '#525252';
  bCtx.fillRect(0, 12, w, 3);
  bCtx.fillStyle = '#9E9E9E';
  bCtx.fillRect(0, 15, w, 2);

  // Glossy photo-print sheen over couple portrait oval
  const ovalX = w * (product.motif === 'feather' ? 0.76 : 0.77);
  const ovalY = h * (isPocket3 ? 0.34 : 0.32);
  const ovalRx = 74;
  const ovalRy = 108;
  rCtx.save();
  rCtx.beginPath();
  rCtx.ellipse(ovalX, ovalY, ovalRx, ovalRy, 0, 0, Math.PI * 2);
  rCtx.fillStyle = '#2E2E2E';
  rCtx.fill();
  rCtx.restore();

  // Hot-foil stamped metallic gold wreath seal on Classic Red
  if (product.motif === 'classic-seal') {
    const sx = w * 0.27;
    const sy = h * (isPocket3 ? 0.43 : 0.38);
    const sr = isPocket3 ? 64 : 68;

    // Gold foil rim = low roughness + high metalness + raised bump
    rCtx.save();
    rCtx.beginPath();
    rCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    rCtx.fillStyle = '#2C2C2C';
    rCtx.fill();
    rCtx.lineWidth = 6;
    rCtx.strokeStyle = '#1E1E1E';
    rCtx.stroke();
    rCtx.restore();

    mCtx.save();
    mCtx.beginPath();
    mCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    mCtx.fillStyle = '#383838';
    mCtx.fill();
    mCtx.lineWidth = 8;
    mCtx.strokeStyle = '#EDEDED';
    mCtx.stroke();
    mCtx.beginPath();
    mCtx.arc(sx, sy, sr * 0.72, 0, Math.PI * 2);
    mCtx.lineWidth = 6;
    mCtx.strokeStyle = '#D8D8D8';
    mCtx.stroke();
    mCtx.restore();

    bCtx.save();
    bCtx.beginPath();
    bCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    bCtx.lineWidth = 5;
    bCtx.strokeStyle = '#D6D6D6';
    bCtx.stroke();
    bCtx.restore();
  }

  // Blind-embossed glossy tactile dots on Ribbed & Dotted
  if (product.hasTactileDots) {
    for (let row = 0; row < 16; row++) {
      for (let col = 0; col < 12; col++) {
        const dx = 23 + col * 42 + (row % 2 === 0 ? 0 : 9);
        const dy = h * 0.42 + row * 28;
        if (dy > h - 28 || dx > w - 18) continue;

        // Raised hemispherical bump per dot
        const g = bCtx.createRadialGradient(dx, dy, 0, dx, dy, 6.2);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.65, '#C0C0C0');
        g.addColorStop(1, '#808080');
        bCtx.fillStyle = g;
        bCtx.beginPath();
        bCtx.arc(dx, dy, 6.2, 0, Math.PI * 2);
        bCtx.fill();

        // Spot-UV gloss on each dot peak so studio light catches crisp highlights
        rCtx.fillStyle = '#242424';
        rCtx.beginPath();
        rCtx.arc(dx, dy, 4.8, 0, Math.PI * 2);
        rCtx.fill();
      }
    }
  }

  // Raised spot-UV / hot-foil stamped 'kiss' wordmark relief across ALL 4 packs
  const kissY = isPocket3 ? h * 0.705 : h * 0.62;
  const kissFont = isPocket3
    ? 'italic 600 159px "Cormorant Garamond", Georgia, serif'
    : 'italic 600 156px "Cormorant Garamond", Georgia, serif';

  // Spot-UV mirror gloss over 'kiss'
  rCtx.save();
  rCtx.textAlign = 'center';
  rCtx.textBaseline = 'middle';
  rCtx.font = kissFont;
  rCtx.fillStyle = isLight ? '#1C1C1C' : '#242424';
  rCtx.fillText('kiss', w * 0.5, kissY);
  rCtx.restore();

  // Metallic gold foil stamping on Ultra Thin 'kiss'
  if (isLight) {
    mCtx.save();
    mCtx.textAlign = 'center';
    mCtx.textBaseline = 'middle';
    mCtx.font = kissFont;
    mCtx.fillStyle = '#F6F6F6';
    mCtx.fillText('kiss', w * 0.5, kissY);
    mCtx.restore();
  }

  // Tactile embossed bump relief on 'kiss'
  bCtx.save();
  bCtx.textAlign = 'center';
  bCtx.textBaseline = 'middle';
  bCtx.font = kissFont;
  bCtx.fillStyle = isLight ? '#EBEBEB' : '#B8B8B8';
  bCtx.fillText('kiss', w * 0.5, kissY);
  bCtx.restore();

  // 12-Pack metallic gold pill badge
  if (!isPocket3 && !isLight) {
    mCtx.fillStyle = '#E6E6E6';
    mCtx.beginPath();
    mCtx.roundRect(w - 118 - 29, 34, 118, 33, 16);
    mCtx.fill();
    rCtx.fillStyle = '#262626';
    rCtx.beginPath();
    rCtx.roundRect(w - 118 - 29, 34, 118, 33, 16);
    rCtx.fill();
  }

  return { roughnessCanvas, metalnessCanvas, bumpCanvas };
}

function buildFrontCanvas(
  product: ProductVariety,
  packCount: 3 | 12 = 3,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  // High-resolution commercial packaging print (1024 x 1300 for 3-pack, 1024 x 1480 for 12-pack)
  canvas.width = 1024;
  canvas.height = packCount === 12 ? 1480 : 1300;
  paintFrontCanvas(canvas, product, null, packCount);
  return canvas;
}

function buildBackCanvas(product: ProductVariety): HTMLCanvasElement {
  const w = 768;
  const h = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const isLight = product.id === 'ultra-thin';
  const textColor = isLight ? '#452E0D' : '#FAF4EE';
  const mutedColor = isLight ? 'rgba(69, 46, 13, 0.78)' : 'rgba(250, 244, 238, 0.78)';

  const bg = ctx.createLinearGradient(0, 0, w, h);
  if (isLight) {
    bg.addColorStop(0, '#CFAF6B');
    bg.addColorStop(1, '#E6CE96');
  } else {
    bg.addColorStop(0, product.palette.secondaryHex);
    bg.addColorStop(1, product.palette.primaryHex);
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  drawDktMark(ctx, 56, 56, textColor, 0.76);

  ctx.fillStyle = textColor;
  ctx.font = 'italic 600 112px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('kiss', 56, 210);

  ctx.fillStyle = product.palette.accentHex;
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${product.name.toUpperCase()}  ·  ${product.specs.isoStandard}`, 56, 280);

  ctx.strokeStyle = isLight ? 'rgba(69, 46, 13, 0.25)' : 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(56, 326);
  ctx.lineTo(w - 56, 326);
  ctx.stroke();

  const rows: [string, string][] = [
    ['PROFILE THICKNESS', product.specs.thicknessMm],
    ['NOMINAL WIDTH', product.specs.nominalWidthMm],
    ['LENGTH', product.specs.lengthMm],
    ['TEXTURE', product.specs.texture],
    ['LUBRICATION', product.specs.lubrication],
    ['AROMA', product.specs.aroma],
  ];

  rows.forEach(([label, value], idx) => {
    const ry = 372 + idx * 72;
    ctx.fillStyle = mutedColor;
    ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(label, 56, ry);
    ctx.fillStyle = textColor;
    ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(value, 56, ry + 28);
  });

  ctx.fillStyle = mutedColor;
  ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('100% electronically tested natural rubber latex condoms.', 56, h - 140);
  ctx.fillText('Store in a cool, dry place away from direct sunlight.', 56, h - 110);
  ctx.fillStyle = textColor;
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('CE 0120   ·   ISO 4074   ·   LOT K2026-08', 56, h - 64);

  drawPaperboardMicroRealism(ctx, w, h, isLight);
  return canvas;
}

function buildSideCanvas(
  product: ProductVariety,
  packCount: 3 | 12 = 3,
): HTMLCanvasElement {
  const is12 = packCount === 12;
  const w = is12 ? 400 : 220;
  const h = is12 ? 1170 : 920;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const isLight = product.id === 'ultra-thin';
  const textColor = isLight ? '#452E0D' : '#FAF4EE';
  const mutedColor = isLight ? 'rgba(69, 46, 13, 0.76)' : 'rgba(250, 244, 238, 0.78)';

  const bg = ctx.createLinearGradient(0, 0, w, h);
  if (isLight) {
    bg.addColorStop(0, '#C7A257');
    bg.addColorStop(0.5, '#E2C687');
    bg.addColorStop(1, '#A9823C');
  } else {
    bg.addColorStop(0, product.palette.secondaryHex);
    bg.addColorStop(0.45, product.palette.primaryHex);
    bg.addColorStop(1, product.palette.secondaryHex);
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  if (is12) {
    // Wide retail 12-pack side panel with bold count badge, care pictograms, and retail barcode
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = textColor;
    ctx.font = '600 92px "Cormorant Garamond", Georgia, serif';
    ctx.textBaseline = 'top';
    ctx.fillText('12', w * 0.5, 58);
    ctx.fillStyle = mutedColor;
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('CONDOMS', w * 0.5, 152);

    ctx.strokeStyle = isLight ? 'rgba(69, 46, 13, 0.24)' : 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(44, 200);
    ctx.lineTo(w - 44, 200);
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.font = 'italic 600 84px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('kiss', w * 0.5, 230);
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = mutedColor;
    ctx.fillText('dKT INTERNATIONAL', w * 0.5, 326);
    ctx.fillText(product.name.toUpperCase(), w * 0.5, 354);

    // Three circular compliance & care icons
    const icons = ['②', 'ISO', '100%'];
    const iconLabels = ['Single Use', '4074', 'Tested'];
    icons.forEach((glyph, idx) => {
      const ix = 76 + idx * 124;
      const iy = 472;
      ctx.beginPath();
      ctx.arc(ix, iy, 36, 0, Math.PI * 2);
      ctx.strokeStyle = mutedColor;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(glyph, ix, iy);
      ctx.fillStyle = mutedColor;
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(iconLabels[idx], ix, iy + 54);
    });

    ctx.fillStyle = mutedColor;
    ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Store in a cool, dry place.', w * 0.5, 606);
    ctx.fillText('Natural rubber latex · 53 mm', w * 0.5, 634);
    ctx.fillText('Multi-strip box · Leaflet inside', w * 0.5, 662);
    ctx.restore();

    // Retail horizontal barcode block near bottom
    const bx = 56;
    const by = h - 320;
    const bw = w - 112;
    const bh = 236;
    ctx.fillStyle = '#F7F5F2';
    ctx.fillRect(bx, by, bw, bh);

    ctx.fillStyle = '#141212';
    let curX = bx + 22;
    for (let i = 0; i < 46; i++) {
      const barW = ((i * 7 + 3) % 4) + 1.8;
      const gap = ((i * 5 + 2) % 3) + 2.2;
      if (curX + barW < bx + bw - 22) {
        ctx.fillRect(curX, by + 22, barW, bh - 68);
      }
      curX += barW + gap;
    }
    ctx.textAlign = 'center';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText('6  154000  201512', w * 0.5, by + bh - 20);
  } else {
    // Authentic slim 3-pack spine matching the reference campaign boxes (mini seal + micro-copy + crisp barcode)
    drawGoldWreathSeal(ctx, w * 0.5, 116, 46);

    ctx.save();
    ctx.translate(w * 0.5, h * 0.43);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textColor;
    ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('dkt', -116, -12);
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('INTERNATIONAL', -116, 14);
    ctx.fillStyle = mutedColor;
    ctx.font = '500 14px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('100% ELECTRONICALLY TESTED · ISO 4074', 58, -8);
    ctx.fillText(`NATURAL RUBBER LATEX · ${product.shortLabel.toUpperCase()}`, 58, 12);
    ctx.restore();

    // Crisp white barcode block near lower spine (just like Ultra Thin & Ribbed in reference)
    const bx = 34;
    const by = h - 252;
    const bw = w - 68;
    const bh = 198;
    ctx.fillStyle = '#F7F5F2';
    ctx.fillRect(bx, by, bw, bh);

    ctx.fillStyle = '#141212';
    let curY = by + 16;
    for (let i = 0; i < 36; i++) {
      const barH = ((i * 7 + 3) % 4) + 1.4;
      const gap = ((i * 5 + 2) % 3) + 1.8;
      if (curY + barH < by + bh - 18) {
        ctx.fillRect(bx + 18, curY, bw - 36, barH);
      }
      curY += barH + gap;
    }
  }

  drawPaperboardMicroRealism(ctx, w, h, isLight);
  return canvas;
}

function buildTopCanvas(
  product: ProductVariety,
  packCount: 3 | 12 = 3,
): HTMLCanvasElement {
  const is12 = packCount === 12;
  const w = is12 ? 768 : 720;
  const h = is12 ? 412 : 196;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const isLight = product.id === 'ultra-thin';
  ctx.fillStyle = isLight ? '#DEC180' : product.palette.primaryHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle folded top flap seam
  ctx.strokeStyle = isLight ? 'rgba(69, 46, 13, 0.22)' : 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  ctx.fillStyle = isLight ? '#452E0D' : '#FAF4EE';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = is12
    ? 'italic 600 116px "Cormorant Garamond", Georgia, serif'
    : 'italic 600 84px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(is12 ? 'kiss  ·  12' : 'kiss  ·  3', w * 0.5, h * 0.52);

  return canvas;
}

/**
 * Generates high-detail 768x768 photorealistic flat laminated aluminum foil wrapper maps:
 * color + bump (sharp metallic crinkle facets, waffle heat-seal crimping, subtle rolled-condom
 * contour) + roughness map (mirror-anodized foil center vs matte-embossed crimped borders).
 */
function buildFoilCanvases(product: ProductVariety): {
  colorCanvas: HTMLCanvasElement;
  bumpCanvas: HTMLCanvasElement;
  roughnessCanvas: HTMLCanvasElement;
} {
  const size = 768;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughnessCanvas = document.createElement('canvas');
  roughnessCanvas.width = size;
  roughnessCanvas.height = size;
  const rCtx = roughnessCanvas.getContext('2d')!;

  const isGold = product.id === 'ultra-thin';

  // Crisp anodized metallic aluminum laminate base with realistic diagonal specular roll-off
  const grad = ctx.createLinearGradient(0, 0, size, size);
  if (isGold) {
    grad.addColorStop(0.0, '#E9D092');
    grad.addColorStop(0.26, '#F7E7B8');
    grad.addColorStop(0.52, '#CCA559');
    grad.addColorStop(0.78, '#EAD296');
    grad.addColorStop(1.0, '#B58D42');
  } else {
    grad.addColorStop(0.0, product.palette.secondaryHex);
    grad.addColorStop(0.28, product.palette.foilHex);
    grad.addColorStop(0.54, product.palette.primaryHex);
    grad.addColorStop(0.8, product.palette.foilHex);
    grad.addColorStop(1.0, product.palette.secondaryHex);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Crisp metallic aluminum foil roughness (~0.19 -> #30) in center, matte crimped border (#84)
  rCtx.fillStyle = '#303030';
  rCtx.fillRect(0, 0, size, size);

  const margin = 74;

  // Fine horizontal rolled-aluminum micro-brush texture across the laminate
  ctx.save();
  ctx.globalAlpha = isGold ? 0.06 : 0.045;
  for (let y = 0; y < size; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? '#FFFFFF' : '#000000';
    ctx.fillRect(0, y, size, 1);
  }
  ctx.restore();

  // Inside the sealed pocket: subtle flat-foil tension creases & crisp circular rolled-condom rim
  ctx.save();
  ctx.beginPath();
  ctx.rect(margin, margin, size - margin * 2, size - margin * 2);
  ctx.clip();

  // Sharp, angular metallic foil reflection bands (thin flat metal foil, NOT inflated balloon!)
  const foilBands = ctx.createLinearGradient(margin, margin, size - margin, size - margin * 0.7);
  foilBands.addColorStop(0.0, 'rgba(255, 255, 255, 0.12)');
  foilBands.addColorStop(0.22, 'rgba(0, 0, 0, 0.1)');
  foilBands.addColorStop(0.39, 'rgba(255, 255, 255, 0.22)');
  foilBands.addColorStop(0.45, 'rgba(255, 255, 255, 0.04)');
  foilBands.addColorStop(0.68, 'rgba(0, 0, 0, 0.14)');
  foilBands.addColorStop(0.86, 'rgba(255, 255, 255, 0.14)');
  foilBands.addColorStop(1.0, 'rgba(0, 0, 0, 0.12)');
  ctx.fillStyle = foilBands;
  ctx.fillRect(margin, margin, size - margin * 2, size - margin * 2);

  // Subtle realistic rolled-condom circular impression under thin taut aluminum foil (restrained, never glowing)
  const ringR = size * 0.265;
  const ringGrad = ctx.createRadialGradient(
    size * 0.495,
    size * 0.495,
    ringR - 20,
    size * 0.5,
    size * 0.5,
    ringR + 22,
  );
  ringGrad.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
  ringGrad.addColorStop(0.38, 'rgba(255, 255, 255, 0.055)');
  ringGrad.addColorStop(0.64, 'rgba(0, 0, 0, 0.095)');
  ringGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, ringR + 22, 0, Math.PI * 2);
  ctx.fill();

  // Matching understated physical bump ridge for the enclosed rolled condom bead
  const ringBump = bCtx.createRadialGradient(
    size * 0.5,
    size * 0.5,
    ringR - 16,
    size * 0.5,
    size * 0.5,
    ringR + 16,
  );
  ringBump.addColorStop(0.0, '#808080');
  ringBump.addColorStop(0.44, '#A4A4A4');
  ringBump.addColorStop(0.76, '#6A6A6A');
  ringBump.addColorStop(1.0, '#808080');
  bCtx.strokeStyle = ringBump;
  bCtx.lineWidth = 18;
  bCtx.beginPath();
  bCtx.arc(size * 0.5, size * 0.5, ringR, 0, Math.PI * 2);
  bCtx.stroke();

  // Sharp fine metallic tension crinkles radiating from the four sealed corners toward the ring
  const corners: [number, number][] = [
    [margin + 8, margin + 8],
    [size - margin - 8, margin + 8],
    [margin + 8, size - margin - 8],
    [size - margin - 8, size - margin - 8],
  ];
  corners.forEach(([cx, cy], cIdx) => {
    const dirX = cx < size * 0.5 ? 1 : -1;
    const dirY = cy < size * 0.5 ? 1 : -1;
    for (let k = 0; k < 5; k++) {
      const angle = 0.52 + k * 0.14;
      const len = 95 + seededNoise(cIdx * 13 + k * 7) * 75;
      const ex = cx + dirX * len * Math.cos(angle);
      const ey = cy + dirY * len * Math.sin(angle);
      const bright = (k + cIdx) % 2 === 0;
      ctx.strokeStyle = bright ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.14)';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      bCtx.strokeStyle = bright ? 'rgba(232,232,232,0.55)' : 'rgba(42,42,42,0.55)';
      bCtx.lineWidth = 4;
      bCtx.lineCap = 'round';
      bCtx.beginPath();
      bCtx.moveTo(cx, cy);
      bCtx.lineTo(ex, ey);
      bCtx.stroke();
    }
  });

  ctx.restore();

  // Matte-metallic heat-sealed waffle borders on all 4 margins
  rCtx.fillStyle = '#848484';
  rCtx.fillRect(0, 0, size, margin);
  rCtx.fillRect(0, size - margin, size, margin);
  rCtx.fillRect(0, 0, margin, size);
  rCtx.fillRect(size - margin, 0, margin, size);

  // Crisp heat-seal inner pocket groove
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.lineWidth = 3;
  ctx.strokeRect(margin, margin, size - margin * 2, size - margin * 2);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(margin + 3, margin + 3, size - margin * 2 - 6, size - margin * 2 - 6);
  bCtx.strokeStyle = '#323232';
  bCtx.lineWidth = 4.5;
  bCtx.strokeRect(margin, margin, size - margin * 2, size - margin * 2);

  // Fine pharmaceutical micro-waffle / diamond heat-seal crimp pattern on all 4 margins
  for (let i = 0; i < size; i += 7) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, margin);
    ctx.moveTo(i, size - margin);
    ctx.lineTo(i, size);
    ctx.moveTo(0, i);
    ctx.lineTo(margin, i);
    ctx.moveTo(size - margin, i);
    ctx.lineTo(size, i);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.moveTo(i + 3.5, 0);
    ctx.lineTo(i + 3.5, margin);
    ctx.moveTo(i + 3.5, size - margin);
    ctx.lineTo(i + 3.5, size);
    ctx.moveTo(0, i + 3.5);
    ctx.lineTo(margin, i + 3.5);
    ctx.moveTo(size - margin, i + 3.5);
    ctx.lineTo(size, i + 3.5);
    ctx.stroke();

    bCtx.strokeStyle = '#F2F2F2';
    bCtx.lineWidth = 2;
    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i, margin);
    bCtx.moveTo(i, size - margin);
    bCtx.lineTo(i, size);
    bCtx.moveTo(0, i);
    bCtx.lineTo(margin, i);
    bCtx.moveTo(size - margin, i);
    bCtx.lineTo(size, i);
    bCtx.stroke();
  }
  for (let j = 7; j < margin; j += 7) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, j);
    ctx.lineTo(size, j);
    ctx.moveTo(0, size - j);
    ctx.lineTo(size, size - j);
    ctx.moveTo(j, 0);
    ctx.lineTo(j, size);
    ctx.moveTo(size - j, 0);
    ctx.lineTo(size - j, size);
    ctx.stroke();

    bCtx.strokeStyle = '#606060';
    bCtx.lineWidth = 1.4;
    bCtx.beginPath();
    bCtx.moveTo(0, j);
    bCtx.lineTo(size, j);
    bCtx.moveTo(0, size - j);
    bCtx.lineTo(size, size - j);
    bCtx.moveTo(j, 0);
    bCtx.lineTo(j, size);
    bCtx.moveTo(size - j, 0);
    bCtx.lineTo(size - j, size);
    bCtx.stroke();
  }

  // Razor-thin metallic silver aluminum core glint right along the pinked top & bottom tear edges
  ctx.fillStyle = 'rgba(244, 240, 234, 0.52)';
  ctx.fillRect(0, 0, size, 4);
  ctx.fillRect(0, size - 4, size, 4);

  // Subtle side easy-tear notch shadow markers on left & right crimped margins
  const notchY = Math.round(size * 0.24);
  ctx.fillStyle = 'rgba(10, 6, 8, 0.65)';
  ctx.beginPath();
  ctx.moveTo(0, notchY - 8);
  ctx.lineTo(18, notchY);
  ctx.lineTo(0, notchY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(size, notchY - 8);
  ctx.lineTo(size - 18, notchY);
  ctx.lineTo(size, notchY + 8);
  ctx.closePath();
  ctx.fill();

  // Authentic dKT International micro mark + KISS italic wordmark + variety caption on foil pillow
  const inkColor = product.palette.foilTextHex;
  const subtleInk = isGold ? 'rgba(63, 42, 12, 0.82)' : 'rgba(255, 248, 242, 0.86)';

  ctx.save();
  drawDktMark(ctx, margin + 26, margin + 20, subtleInk, 0.42);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = inkColor;
  ctx.shadowColor = isGold ? 'rgba(65, 42, 8, 0.22)' : 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = 6;
  ctx.font = 'italic 600 180px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('kiss', size * 0.5, size * 0.5);

  ctx.shadowBlur = 0;
  ctx.fillStyle = subtleInk;
  ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(product.shortLabel.toUpperCase(), size * 0.5, size * 0.665);

  // Debossed metallic pharmaceutical LOT & EXP stamping in lower crimped margin
  ctx.fillStyle = isGold ? 'rgba(54, 34, 8, 0.62)' : 'rgba(255, 255, 255, 0.56)';
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText('LOT 2608K   EXP 12/2030   ISO 4074', size * 0.5, size - margin * 0.46);
  ctx.restore();

  // Bump embossing for the debossed LOT/EXP digits in the foil crimp
  bCtx.save();
  bCtx.textAlign = 'center';
  bCtx.textBaseline = 'middle';
  bCtx.fillStyle = '#EAEAEA';
  bCtx.font = '700 17px "JetBrains Mono", monospace';
  bCtx.fillText('LOT 2608K   EXP 12/2030   ISO 4074', size * 0.5, size - margin * 0.46);
  bCtx.restore();

  // Slightly satin ink over printed 'kiss' lettering
  rCtx.save();
  rCtx.textAlign = 'center';
  rCtx.textBaseline = 'middle';
  rCtx.fillStyle = '#626262';
  rCtx.font = 'italic 600 180px "Cormorant Garamond", Georgia, serif';
  rCtx.fillText('kiss', size * 0.5, size * 0.5);
  rCtx.restore();

  return { colorCanvas, bumpCanvas, roughnessCanvas };
}

/**
 * Generates delicate, sheer pearlescent natural rubber latex albedo, opacity, bump, and wet
 * silicone lubricant roughness maps (paired with our custom Fresnel translucent shader so the
 * membrane looks crystal-sheer and wet rather than opaque tan plastic).
 */
function buildLatexCanvases(product: ProductVariety): {
  rimColorCanvas: HTMLCanvasElement;
  membraneColorCanvas: HTMLCanvasElement;
  membraneAlphaCanvas: HTMLCanvasElement;
  bumpCanvas: HTMLCanvasElement;
  roughnessCanvas: HTMLCanvasElement;
} {
  const size = 512;
  const isScented = product.id === 'scented';
  const isUltraThin = product.id === 'ultra-thin';

  // 1) Rolled Rim Albedo: authentic warm honey-ivory translucent natural rubber latex (never chalky white)
  const rimColorCanvas = document.createElement('canvas');
  rimColorCanvas.width = size;
  rimColorCanvas.height = size;
  const rcCtx = rimColorCanvas.getContext('2d')!;

  const rimGrad = rcCtx.createLinearGradient(0, 0, 0, size);
  if (isScented) {
    rimGrad.addColorStop(0.0, '#D494AC');
    rimGrad.addColorStop(0.24, '#ECC0D0');
    rimGrad.addColorStop(0.44, '#F9E1EA');
    rimGrad.addColorStop(0.64, '#DFADC0');
    rimGrad.addColorStop(0.84, '#C6829B');
    rimGrad.addColorStop(1.0, '#D494AC');
  } else if (isUltraThin) {
    rimGrad.addColorStop(0.0, '#D6C5AA');
    rimGrad.addColorStop(0.24, '#EDE2CF');
    rimGrad.addColorStop(0.44, '#FAF3E7');
    rimGrad.addColorStop(0.64, '#DFD0B7');
    rimGrad.addColorStop(0.84, '#C6B292');
    rimGrad.addColorStop(1.0, '#D6C5AA');
  } else {
    rimGrad.addColorStop(0.0, '#CEB792');
    rimGrad.addColorStop(0.24, '#E8D8BC');
    rimGrad.addColorStop(0.44, '#F7EFE0');
    rimGrad.addColorStop(0.64, '#DAC4A1');
    rimGrad.addColorStop(0.84, '#BEA37B');
    rimGrad.addColorStop(1.0, '#CEB792');
  }
  rcCtx.fillStyle = rimGrad;
  rcCtx.fillRect(0, 0, size, size);

  // Ultra-fine concentric spiral-wound natural latex roll grooves (visible in macro close-ups)
  for (let y = 0; y < size; y += 6) {
    const phase = (y / size) * Math.PI * 2;
    const isGroove = Math.sin(phase * 20) < 0;
    rcCtx.fillStyle = isGroove
      ? isScented
        ? 'rgba(136, 66, 94, 0.16)'
        : 'rgba(118, 84, 44, 0.17)'
      : 'rgba(255, 252, 245, 0.14)';
    rcCtx.fillRect(0, y, size, 2.2);
  }

  // Organic glistening liquid silicone lubricant sheen streaks on the rolled ring
  for (let i = 0; i < 32; i++) {
    const sx = seededNoise(i * 17.3 + 2) * size;
    const sy = seededNoise(i * 29.1 + 7) * size;
    const sw = 28 + seededNoise(i * 11.7) * 68;
    const sh = 4 + seededNoise(i * 43.3) * 10;
    const sg = rcCtx.createRadialGradient(sx, sy, 0, sx, sy, sw * 0.5);
    sg.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    sg.addColorStop(0.55, 'rgba(255, 250, 242, 0.12)');
    sg.addColorStop(1, 'rgba(255, 250, 242, 0)');
    rcCtx.save();
    rcCtx.translate(sx, sy);
    rcCtx.scale(1, sh / (sw * 0.5));
    rcCtx.fillStyle = sg;
    rcCtx.beginPath();
    rcCtx.arc(0, 0, sw * 0.5, 0, Math.PI * 2);
    rcCtx.fill();
    rcCtx.restore();
  }

  // 2) Inner Sheer Membrane + Delicate Reservoir Tip Albedo & Base Alpha
  // LatheGeometry maps points[0] (tip apex) -> uv.y = 0 (canvas bottom y = size)
  // and points[last] (outer rim seam) -> uv.y = 1 (canvas top y = 0) with flipY = true.
  const membraneColorCanvas = document.createElement('canvas');
  membraneColorCanvas.width = size;
  membraneColorCanvas.height = size;
  const mcCtx = membraneColorCanvas.getContext('2d')!;

  const memGrad = mcCtx.createLinearGradient(0, 0, 0, size);
  if (isScented) {
    memGrad.addColorStop(0.0, '#D99EB4');
    memGrad.addColorStop(0.18, '#F2D2DE');
    memGrad.addColorStop(0.54, '#FCECF2');
    memGrad.addColorStop(0.76, '#E6B7C8');
    memGrad.addColorStop(0.92, '#FBEBF1');
    memGrad.addColorStop(1.0, '#FFF6F9');
  } else {
    memGrad.addColorStop(0.0, '#CEB795');
    memGrad.addColorStop(0.18, '#ECE0CB');
    memGrad.addColorStop(0.54, '#F7EFE1');
    memGrad.addColorStop(0.76, '#DFCCA9');
    memGrad.addColorStop(0.92, '#F8F1E5');
    memGrad.addColorStop(1.0, '#FFFBF5');
  }
  mcCtx.fillStyle = memGrad;
  mcCtx.fillRect(0, 0, size, size);

  // Subtle wet silicone radial tension folds & gloss streaks radiating out from reservoir tip
  for (let i = 0; i < 48; i++) {
    const x = seededNoise(i * 13.7 + 4) * size;
    const w = 3.5 + seededNoise(i * 21.3) * 11;
    const isShadowFold = i % 3 === 0;
    const g = mcCtx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(255, 255, 255, 0)');
    g.addColorStop(
      0.5,
      isShadowFold
        ? isScented
          ? 'rgba(130, 62, 88, 0.14)'
          : 'rgba(125, 92, 52, 0.15)'
        : 'rgba(255, 255, 255, 0.34)',
    );
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    mcCtx.fillStyle = g;
    mcCtx.fillRect(x, size * 0.05, w, size * 0.9);
  }

  // Base alpha map: super sheer in stretched film (Fresnel shader lifts grazing edges & speculars!)
  const membraneAlphaCanvas = document.createElement('canvas');
  membraneAlphaCanvas.width = size;
  membraneAlphaCanvas.height = size;
  const maCtx = membraneAlphaCanvas.getContext('2d')!;

  const alphaGrad = maCtx.createLinearGradient(0, 0, 0, size);
  const midAlphaHex = isUltraThin ? '#303030' : '#3C3C3C';
  alphaGrad.addColorStop(0.0, '#A0A0A0'); // Tucked rim crease (~63%)
  alphaGrad.addColorStop(0.14, '#565656');
  alphaGrad.addColorStop(0.48, midAlphaHex); // Ultra-sheer glistening center film (~19-24% face-on)
  alphaGrad.addColorStop(0.72, '#646464'); // Soft transition into reservoir base
  alphaGrad.addColorStop(0.88, '#888888'); // Molded reservoir tip (~53% face-on, ~90% at curved edge)
  alphaGrad.addColorStop(1.0, '#969696');
  maCtx.fillStyle = alphaGrad;
  maCtx.fillRect(0, 0, size, size);

  // Organic wet silicone liquid pool thickness ripples in alpha
  for (let i = 0; i < 32; i++) {
    const px = seededNoise(i * 37.1 + 9) * size;
    const py = size * (0.14 + seededNoise(i * 19.9) * 0.62);
    const r = 14 + seededNoise(i * 7.3) * 28;
    const ag = maCtx.createRadialGradient(px, py, 0, px, py, r);
    ag.addColorStop(0, 'rgba(215, 215, 215, 0.22)');
    ag.addColorStop(1, 'rgba(70, 70, 70, 0)');
    maCtx.fillStyle = ag;
    maCtx.beginPath();
    maCtx.arc(px, py, r, 0, Math.PI * 2);
    maCtx.fill();
  }

  // 3) Bump & Mirror-Wet Silicone Lubricant Roughness maps
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughnessCanvas = document.createElement('canvas');
  roughnessCanvas.width = size;
  roughnessCanvas.height = size;
  const rCtx = roughnessCanvas.getContext('2d')!;

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Wet silicone coated latex base roughness (~0.11 -> #1C)
  rCtx.fillStyle = '#1C1C1C';
  rCtx.fillRect(0, 0, size, size);

  // Fine rolled-latex spiral layer striations
  for (let y = 0; y < size; y += 5) {
    const wave = Math.sin((y / size) * Math.PI * 32) * 20;
    const tone = Math.round(128 + wave);
    bCtx.fillStyle = `rgb(${tone}, ${tone}, ${tone})`;
    bCtx.fillRect(0, y, size, 2.5);
  }

  // Glistening mirror-wet silicone lubricant pools & micro-droplets (#04 roughness)
  for (let i = 0; i < 78; i++) {
    const px = seededNoise(i * 19.3 + 5) * size;
    const py = seededNoise(i * 31.7 + 11) * size;
    const rx = 14 + seededNoise(i * 41.1) * 42;
    const ry = 6 + seededNoise(i * 53.9) * 18;

    const wetGrad = rCtx.createRadialGradient(px, py, 0, px, py, rx);
    wetGrad.addColorStop(0, 'rgba(4, 4, 4, 0.96)');
    wetGrad.addColorStop(0.65, 'rgba(14, 14, 14, 0.5)');
    wetGrad.addColorStop(1, 'rgba(28, 28, 28, 0)');
    rCtx.save();
    rCtx.translate(px, py);
    rCtx.rotate(seededNoise(i * 7.7) * Math.PI);
    rCtx.scale(1, ry / rx);
    rCtx.fillStyle = wetGrad;
    rCtx.beginPath();
    rCtx.arc(0, 0, rx, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();

    const bGrad = bCtx.createRadialGradient(px, py, 0, px, py, Math.min(rx * 0.42, 14));
    bGrad.addColorStop(0, 'rgba(186, 186, 186, 0.36)');
    bGrad.addColorStop(1, 'rgba(128, 128, 128, 0)');
    bCtx.fillStyle = bGrad;
    bCtx.beginPath();
    bCtx.arc(px, py, Math.min(rx * 0.42, 14), 0, Math.PI * 2);
    bCtx.fill();
  }

  // Subtle molded silicone micro-dot grid for Ribbed & Dotted
  if (product.hasTactileDots) {
    for (let row = 0; row < 18; row++) {
      for (let col = 0; col < 18; col++) {
        const dx = col * 28 + (row % 2 === 0 ? 7 : 21);
        const dy = row * 28 + 10;
        const g = bCtx.createRadialGradient(dx, dy, 0, dx, dy, 5);
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.55, '#B6B6B6');
        g.addColorStop(1, '#808080');
        bCtx.fillStyle = g;
        bCtx.beginPath();
        bCtx.arc(dx, dy, 5, 0, Math.PI * 2);
        bCtx.fill();

        rCtx.fillStyle = '#080808';
        rCtx.beginPath();
        rCtx.arc(dx, dy, 3.8, 0, Math.PI * 2);
        rCtx.fill();
      }
    }
  }

  return {
    rimColorCanvas,
    membraneColorCanvas,
    membraneAlphaCanvas,
    bumpCanvas,
    roughnessCanvas,
  };
}

/**
 * Generates a sharp 1024x768 printed accordion-folded medical instruction leaflet for the 12-pack carton.
 */
function buildLeafletCanvas(product: ProductVariety): HTMLCanvasElement {
  const w = 1024;
  const h = 768;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#F6F1E7';
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical accordion fold crease shadows at 1/3 and 2/3 width
  [w * 0.33, w * 0.67].forEach((fx) => {
    const crease = ctx.createLinearGradient(fx - 26, 0, fx + 26, 0);
    crease.addColorStop(0, 'rgba(0,0,0,0)');
    crease.addColorStop(0.5, 'rgba(65, 50, 36, 0.14)');
    crease.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = crease;
    ctx.fillRect(fx - 26, 0, 52, h);
  });

  // Crisp top brand header band
  ctx.fillStyle = product.palette.primaryHex;
  ctx.fillRect(36, 30, w - 72, 14);

  ctx.fillStyle = '#241815';
  ctx.font = 'italic 700 66px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('kiss', 42, 114);
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#503E38';
  ctx.fillText('DIRECTIONS FOR USE   ·   ISO 4074   ·   12-PACK', 164, 108);

  // Three clean accordion instruction columns
  const steps = [
    { num: '1', title: 'OPEN CAREFULLY', sub: 'Tear along notched foil edge' },
    { num: '2', title: 'PINCH TIP', sub: 'Hold reservoir tip before rolling' },
    { num: '3', title: 'ROLL SMOOTHLY', sub: 'Ensure secure comfortable fit' },
  ];
  const colW = (w - 112) / 3;
  steps.forEach((step, col) => {
    const cx = 42 + col * (colW + 14);
    ctx.strokeStyle = 'rgba(43, 31, 27, 0.2)';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx, 146, colW, 118);

    ctx.strokeStyle = product.palette.primaryHex;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx + 46, 204, 26, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = product.palette.primaryHex;
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(step.num, cx + 46, 212);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#2D221E';
    ctx.font = '700 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(step.title, cx + 86, 196);
    ctx.fillStyle = 'rgba(43, 31, 27, 0.65)';
    ctx.font = '400 14.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(step.sub, cx + 86, 224);

    // Fine printed medical leaflet body copy blocks
    for (let line = 0; line < 14; line++) {
      const ly = 296 + line * 30;
      const lineW = line % 4 === 3 ? colW * 0.64 : colW * 0.94;
      ctx.fillStyle = 'rgba(43, 31, 27, 0.28)';
      ctx.fillRect(cx, ly, lineW, 7);
    }
  });

  return canvas;
}

function buildInnerGoldTrayCanvas(): HTMLCanvasElement {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#F6E2AE');
  grad.addColorStop(0.5, '#D7B267');
  grad.addColorStop(1, '#A47E37');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(110, 76, 18, 0.38)';
  ctx.lineWidth = 2;
  for (let i = 0; i < w; i += 14) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, h);
    ctx.stroke();
  }
  for (let j = 0; j < h; j += 14) {
    ctx.beginPath();
    ctx.moveTo(0, j);
    ctx.lineTo(w, j);
    ctx.stroke();
  }

  return canvas;
}

let cachedPortraitPromise: Promise<HTMLImageElement | null> | null = null;
function loadReferencePortrait(): Promise<HTMLImageElement | null> {
  if (!cachedPortraitPromise) {
    cachedPortraitPromise = new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = '/assets/aistudio/step_1_media_2_c0d20ffe.jpg';
    });
  }
  return cachedPortraitPromise;
}

export function createProductTextureBundle(
  product: ProductVariety,
  maxAniso: number,
): ProductTextureBundle {
  const frontCanvas = buildFrontCanvas(product, 3);
  const frontCanvas12 = buildFrontCanvas(product, 12);
  const frontMap = configureColorTexture(frontCanvas, maxAniso);
  const frontMap12 = configureColorTexture(frontCanvas12, maxAniso);

  const pbr3 = buildFrontPbrDataCanvases(product, 3);
  const pbr12 = buildFrontPbrDataCanvases(product, 12);
  const frontRoughnessMap = configureDataTexture(pbr3.roughnessCanvas, maxAniso);
  const frontRoughnessMap12 = configureDataTexture(pbr12.roughnessCanvas, maxAniso);
  const frontMetalnessMap = configureDataTexture(pbr3.metalnessCanvas, maxAniso);
  const frontMetalnessMap12 = configureDataTexture(pbr12.metalnessCanvas, maxAniso);
  const frontBumpMap = configureDataTexture(pbr3.bumpCanvas, maxAniso);
  const frontBumpMap12 = configureDataTexture(pbr12.bumpCanvas, maxAniso);

  const backMap = configureColorTexture(buildBackCanvas(product), maxAniso);
  const sideMap = configureColorTexture(buildSideCanvas(product, 3), maxAniso);
  const sideMap12 = configureColorTexture(buildSideCanvas(product, 12), maxAniso);
  const topMap = configureColorTexture(buildTopCanvas(product, 3), maxAniso);
  const topMap12 = configureColorTexture(buildTopCanvas(product, 12), maxAniso);

  const { colorCanvas, bumpCanvas, roughnessCanvas } = buildFoilCanvases(product);
  const foilMap = configureColorTexture(colorCanvas, maxAniso);
  const foilBumpMap = configureDataTexture(bumpCanvas, maxAniso);
  const foilRoughnessMap = configureDataTexture(roughnessCanvas, maxAniso);

  const latexMaps = buildLatexCanvases(product);
  const latexRimColorMap = configureColorTexture(latexMaps.rimColorCanvas, maxAniso);
  latexRimColorMap.wrapS = THREE.RepeatWrapping;
  latexRimColorMap.wrapT = THREE.RepeatWrapping;
  const latexMembraneColorMap = configureColorTexture(latexMaps.membraneColorCanvas, maxAniso);
  latexMembraneColorMap.wrapS = THREE.RepeatWrapping;
  latexMembraneColorMap.wrapT = THREE.ClampToEdgeWrapping;
  const latexMembraneAlphaMap = configureDataTexture(latexMaps.membraneAlphaCanvas, maxAniso);
  latexMembraneAlphaMap.wrapS = THREE.RepeatWrapping;
  latexMembraneAlphaMap.wrapT = THREE.ClampToEdgeWrapping;
  const latexBumpMap = configureDataTexture(latexMaps.bumpCanvas, maxAniso);
  latexBumpMap.wrapS = THREE.RepeatWrapping;
  latexBumpMap.wrapT = THREE.RepeatWrapping;
  const latexRoughnessMap = configureDataTexture(latexMaps.roughnessCanvas, maxAniso);
  latexRoughnessMap.wrapS = THREE.RepeatWrapping;
  latexRoughnessMap.wrapT = THREE.RepeatWrapping;

  const leafletMap = configureColorTexture(buildLeafletCanvas(product), maxAniso);
  const innerTrayMap = configureColorTexture(buildInnerGoldTrayCanvas(), maxAniso);

  let alive = true;
  // Paint authentic couple photography onto ALL 4 varieties (both 3-Pack and 12-Pack cartons)
  void loadReferencePortrait().then((img) => {
    if (!alive || !img) return;
    paintFrontCanvas(frontCanvas, product, img, 3);
    paintFrontCanvas(frontCanvas12, product, img, 12);
    frontMap.needsUpdate = true;
    frontMap12.needsUpdate = true;
  });

  return {
    frontMap,
    frontMap12,
    frontRoughnessMap,
    frontRoughnessMap12,
    frontMetalnessMap,
    frontMetalnessMap12,
    frontBumpMap,
    frontBumpMap12,
    backMap,
    sideMap,
    sideMap12,
    topMap,
    topMap12,
    foilMap,
    foilBumpMap,
    foilRoughnessMap,
    latexRimColorMap,
    latexMembraneColorMap,
    latexMembraneAlphaMap,
    latexBumpMap,
    latexRoughnessMap,
    leafletMap,
    innerTrayMap,
    dispose: () => {
      alive = false;
      frontMap.dispose();
      frontMap12.dispose();
      frontRoughnessMap.dispose();
      frontRoughnessMap12.dispose();
      frontMetalnessMap.dispose();
      frontMetalnessMap12.dispose();
      frontBumpMap.dispose();
      frontBumpMap12.dispose();
      backMap.dispose();
      sideMap.dispose();
      sideMap12.dispose();
      topMap.dispose();
      topMap12.dispose();
      foilMap.dispose();
      foilBumpMap.dispose();
      foilRoughnessMap.dispose();
      latexRimColorMap.dispose();
      latexMembraneColorMap.dispose();
      latexMembraneAlphaMap.dispose();
      latexBumpMap.dispose();
      latexRoughnessMap.dispose();
      leafletMap.dispose();
      innerTrayMap.dispose();
    },
  };
}
