import * as THREE from 'three';
import { type ProductVariety } from '../data/products';

export interface ProductTextureBundle {
  frontMap: THREE.CanvasTexture;
  frontMap12: THREE.CanvasTexture;
  backMap: THREE.CanvasTexture;
  sideMap: THREE.CanvasTexture;
  sideMap12: THREE.CanvasTexture;
  topMap: THREE.CanvasTexture;
  topMap12: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture | null;
  foilMap: THREE.CanvasTexture;
  foilBumpMap: THREE.CanvasTexture;
  innerTrayMap: THREE.CanvasTexture;
  dispose: () => void;
}

function configureColorTexture(canvas: HTMLCanvasElement, maxAniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
}

function configureDataTexture(canvas: HTMLCanvasElement, maxAniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = maxAniso;
  tex.needsUpdate = true;
  return tex;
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
  ctx.font = '800 54px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('dkt', 0, 0);
  ctx.font = '600 12px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.letterSpacing = '2.4px';
  ctx.fillText('INTERNATIONAL', 2, 54);
  ctx.restore();
}

function drawGoldWreathSeal(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer dark gold-rimmed medal
  const outerGrad = ctx.createLinearGradient(-radius, -radius, radius, radius);
  outerGrad.addColorStop(0, '#F5E1B0');
  outerGrad.addColorStop(0.45, '#C89E4E');
  outerGrad.addColorStop(1, '#8D6622');

  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#1B110D';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = outerGrad;
  ctx.stroke();

  // Inner fine ring
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.87, 0, Math.PI * 2);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(245, 225, 176, 0.72)';
  ctx.stroke();

  // Laurel leaves left & right
  ctx.fillStyle = '#E6C884';
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 0.62 - i * 0.22) * side - Math.PI / 2;
      const lx = Math.cos(angle + Math.PI / 2) * radius * 0.71 * side;
      const ly = Math.sin(angle + Math.PI / 2) * radius * 0.71;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(side * (0.45 + i * 0.14));
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.5, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Top stars
  ctx.fillStyle = '#F5DFAA';
  ctx.font = '700 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★  ★  ★', 0, -radius * 0.5);

  // Center text
  ctx.fillStyle = '#F7E7BE';
  ctx.font = '600 22px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Since', 0, -14);
  ctx.font = '700 36px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('2015', 0, 18);

  // Bottom micro caption
  ctx.fillStyle = 'rgba(245, 225, 176, 0.85)';
  ctx.font = '600 9.5px "Plus Jakarta Sans", sans-serif';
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
  'classic-red': { sx: 0.437, sy: 0.332, sw: 0.062, sh: 0.19, counterRotateRad: 0.24 },
  'ultra-thin': { sx: 0.594, sy: 0.224, sw: 0.056, sh: 0.178, counterRotateRad: -0.14 },
  ribbed: { sx: 0.722, sy: 0.42, sw: 0.056, sh: 0.158, counterRotateRad: -0.2 },
  scented: { sx: 0.858, sy: 0.338, sw: 0.055, sh: 0.158, counterRotateRad: -0.2 },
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

  // Clip crisp oval medallion flush near right carton edge
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.save();
  ctx.clip();

  if (portraitImg && portraitImg.naturalWidth > 0) {
    const crop = VARIETY_PORTRAIT_CROPS[varietyId];
    const iw = portraitImg.naturalWidth;
    const ih = portraitImg.naturalHeight;
    ctx.rotate(crop.counterRotateRad);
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
  } else {
    const bg = ctx.createRadialGradient(-rx * 0.25, -ry * 0.25, 10, 0, 0, ry * 1.15);
    bg.addColorStop(0, '#E8B67A');
    bg.addColorStop(0.5, '#8B4930');
    bg.addColorStop(1, '#260C0C');
    ctx.fillStyle = bg;
    ctx.fillRect(-rx - 20, -ry - 20, rx * 2 + 40, ry * 2 + 40);
  }

  // Subtle editorial vignette around medallion rim
  const vig = ctx.createRadialGradient(0, 0, rx * 0.62, 0, 0, ry * 1.08);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(20, 4, 6, 0.26)');
  ctx.fillStyle = vig;
  ctx.fillRect(-rx - 20, -ry - 20, rx * 2 + 40, ry * 2 + 40);

  ctx.restore();

  // Subtle refined metallic bevel ring around portrait oval
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = tintHex;
  ctx.stroke();

  ctx.restore();
}

function drawRibbedMotif(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  // Authentic tactile raised dot texture across the lower two-thirds of the sapphire box
  ctx.save();
  for (let row = 0; row < 15; row++) {
    for (let col = 0; col < 12; col++) {
      const dx = 34 + col * 64 + (row % 2 === 0 ? 0 : 12);
      const dy = h * 0.42 + row * 44;
      if (dy > h - 42) continue;
      // Soft top highlight + lower shadow for authentic blind-embossed dot relief
      ctx.fillStyle = 'rgba(130, 168, 255, 0.24)';
      ctx.beginPath();
      ctx.arc(dx - 1, dy - 1, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(7, 14, 42, 0.28)';
      ctx.beginPath();
      ctx.arc(dx + 1.5, dy + 2, 7.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBerrySilkMotif(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  const sheen = ctx.createRadialGradient(w * 0.25, h * 0.24, 24, w * 0.45, h * 0.48, w * 0.9);
  sheen.addColorStop(0, 'rgba(255, 196, 232, 0.16)');
  sheen.addColorStop(1, 'rgba(28, 3, 20, 0.22)');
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
  const textColor = isLight ? '#4A3413' : '#FAF4EE';
  const subTextColor = isLight ? 'rgba(74, 52, 19, 0.85)' : 'rgba(250, 244, 238, 0.9)';

  // Rich radial-lit packaging satin background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, product.palette.primaryHex);
  bg.addColorStop(0.55, product.palette.primaryHex);
  bg.addColorStop(1, product.palette.secondaryHex);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle diagonal luxury studio sheen (keeps deep pigment saturation intact)
  const sheen = ctx.createRadialGradient(w * 0.28, h * 0.22, 30, w * 0.38, h * 0.35, w * 0.95);
  sheen.addColorStop(0, isLight ? 'rgba(255, 250, 232, 0.28)' : 'rgba(255, 235, 228, 0.08)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.26)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h);

  // Motif & authentic couple photography per variety (matching reference packaging)
  if (product.motif === 'classic-seal') {
    drawGoldWreathSeal(
      ctx,
      w * 0.27,
      isPocket3 ? h * 0.43 : h * 0.38,
      isPocket3 ? 96 : 102,
    );
    drawEditorialCoupleOval(
      ctx,
      w * 0.77,
      isPocket3 ? h * 0.34 : h * 0.32,
      isPocket3 ? 114 : 114,
      isPocket3 ? 168 : 168,
      'rgba(232, 200, 142, 0.62)',
      product.id,
      portraitImg,
    );
  } else if (product.motif === 'feather') {
    // Subtle satin champagne sheen + authentic smiling couple oval on right
    drawEditorialCoupleOval(
      ctx,
      w * 0.76,
      isPocket3 ? h * 0.33 : h * 0.31,
      isPocket3 ? 112 : 112,
      isPocket3 ? 162 : 162,
      'rgba(255, 248, 228, 0.68)',
      product.id,
      portraitImg,
    );
  } else if (product.motif === 'ribbed-wave') {
    drawRibbedMotif(ctx, w, h);
    drawEditorialCoupleOval(
      ctx,
      w * 0.77,
      isPocket3 ? h * 0.34 : h * 0.32,
      isPocket3 ? 110 : 110,
      isPocket3 ? 156 : 156,
      'rgba(166, 192, 255, 0.56)',
      product.id,
      portraitImg,
    );
  } else {
    drawBerrySilkMotif(ctx, w, h);
    drawEditorialCoupleOval(
      ctx,
      w * 0.77,
      isPocket3 ? h * 0.34 : h * 0.32,
      isPocket3 ? 110 : 110,
      isPocket3 ? 156 : 156,
      'rgba(248, 194, 232, 0.56)',
      product.id,
      portraitImg,
    );
  }

  // Brand lockup top-left
  drawDktMark(ctx, 50, isPocket3 ? 46 : 52, textColor, isPocket3 ? 0.96 : 1.0);

  // Headline & subtitle below dkt mark
  ctx.fillStyle = subTextColor;
  ctx.textBaseline = 'top';
  ctx.font = isPocket3
    ? '600 28px "Plus Jakarta Sans", sans-serif'
    : '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(product.boxHeadline, 50, isPocket3 ? 148 : 154);

  // Word-wrap subtitle neatly on left column clear of portrait oval
  ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
  const subWords = product.boxSubtitle.split(' ');
  const maxSubW = w * 0.5;
  let line = '';
  let subY = isPocket3 ? 186 : 192;
  for (const word of subWords) {
    const testLine = line ? `${line} ${word}` : word;
    if (ctx.measureText(testLine).width > maxSubW && line) {
      ctx.fillText(line, 50, subY);
      line = word;
      subY += 28;
    } else {
      line = testLine;
    }
  }
  if (line) ctx.fillText(line, 50, subY);

  // Hero italic serif 'kiss' wordmark
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = isPocket3
    ? 'italic 600 236px "Cormorant Garamond", Georgia, serif'
    : 'italic 600 232px "Cormorant Garamond", Georgia, serif';

  const kissY = isPocket3 ? h * 0.71 : h * 0.62;
  if (isLight) {
    // Rich embossed metallic gold foil 'kiss' matching Ultra Thin reference carton
    ctx.shadowColor = 'rgba(64, 38, 6, 0.58)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 7;
    const goldGrad = ctx.createLinearGradient(w * 0.18, kissY - 90, w * 0.82, kissY + 95);
    goldGrad.addColorStop(0, '#FFF5CE');
    goldGrad.addColorStop(0.32, '#C89E4A');
    goldGrad.addColorStop(0.68, '#8E641C');
    goldGrad.addColorStop(1, '#E6C275');
    ctx.fillStyle = goldGrad;
    ctx.fillText('kiss', w * 0.5, kissY);
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = 'rgba(255, 248, 224, 0.72)';
    ctx.strokeText('kiss', w * 0.5, kissY);
  } else {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#FCF8F4';
    ctx.fillText('kiss', w * 0.5, kissY);
  }
  ctx.restore();

  if (isPocket3) {
    // Authentic 3-Pack bottom count strip matching reference packaging
    ctx.save();
    ctx.fillStyle = textColor;
    ctx.font = '500 76px "Cormorant Garamond", Georgia, serif';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('3', 50, h - 54);

    ctx.fillStyle = subTextColor;
    ctx.font = '500 23px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('condoms to increase pleasure and', 106, h - 84);
    ctx.fillText('protection', 106, h - 55);
    ctx.restore();
  } else {
    // Tall 12-Pack retail upright pack: gold 12-PACK seal + attribute icons underneath 'kiss'
    ctx.save();
    const badgeW = 178;
    const badgeH = 50;
    const bx = w - badgeW - 44;
    const by = 52;
    const badgeGrad = ctx.createLinearGradient(bx, by, bx + badgeW, by + badgeH);
    badgeGrad.addColorStop(0, '#F7E5B8');
    badgeGrad.addColorStop(0.5, '#D7B26B');
    badgeGrad.addColorStop(1, '#A9813C');
    ctx.fillStyle = isLight ? '#3D290D' : badgeGrad;
    ctx.beginPath();
    ctx.roundRect(bx, by, badgeW, badgeH, 25);
    ctx.fill();

    ctx.fillStyle = isLight ? '#F8E7C0' : '#1E0D06';
    ctx.font = '700 21px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('12 PACK', bx + badgeW * 0.5, by + badgeH * 0.52);
    ctx.restore();

    // Retail attribute icon strip underneath the 'kiss' logotype (unique to upright 12-pack cartons)
    ctx.save();
    const stripY = h * 0.775;
    const dividerColor = isLight ? 'rgba(74, 52, 19, 0.24)' : 'rgba(250, 244, 238, 0.22)';
    ctx.strokeStyle = dividerColor;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(52, stripY - 40);
    ctx.lineTo(w - 52, stripY - 40);
    ctx.moveTo(52, stripY + 46);
    ctx.lineTo(w - 52, stripY + 46);
    ctx.stroke();

    const attrs = [
      { top: product.specs.thicknessMm, bottom: 'WALL PROFILE' },
      { top: '100% TESTED', bottom: product.specs.isoStandard },
      { top: product.specs.nominalWidthMm, bottom: 'EASY-ON FIT' },
    ];
    const colW = (w - 104) / 3;
    attrs.forEach((attr, idx) => {
      const cx = 52 + colW * (idx + 0.5);
      ctx.textAlign = 'center';
      ctx.fillStyle = textColor;
      ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(attr.top, cx, stripY - 8);
      ctx.fillStyle = subTextColor;
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(attr.bottom, cx, stripY + 21);
      if (idx < 2) {
        ctx.strokeStyle = dividerColor;
        ctx.beginPath();
        ctx.moveTo(52 + colW * (idx + 1), stripY - 26);
        ctx.lineTo(52 + colW * (idx + 1), stripY + 32);
        ctx.stroke();
      }
    });
    ctx.restore();

    // Bottom 12-pack count strip
    ctx.save();
    ctx.fillStyle = textColor;
    ctx.font = '600 94px "Cormorant Garamond", Georgia, serif';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('12', 52, h - 68);

    ctx.fillStyle = subTextColor;
    ctx.font = '500 23px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('condoms to increase pleasure and', 154, h - 104);
    ctx.fillText('protection · multi-strip retail box', 154, h - 72);
    ctx.restore();
  }

  // Subtle edge vignette frame
  ctx.strokeStyle = isLight ? 'rgba(130, 96, 36, 0.25)' : 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);
}

function buildFrontCanvas(product: ProductVariety, packCount: 3 | 12 = 3): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  // 3-Pack: authentic sleek carton aspect (1.66 x 2.12); 12-Pack: tall upright retail aspect (1.74 x 2.52)
  canvas.width = 768;
  canvas.height = packCount === 12 ? 1160 : 980;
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
  const textColor = isLight ? '#4A3413' : '#FAF4EE';
  const mutedColor = isLight ? 'rgba(74, 52, 19, 0.75)' : 'rgba(250, 244, 238, 0.75)';

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, product.palette.secondaryHex);
  bg.addColorStop(1, product.palette.primaryHex);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  drawDktMark(ctx, 56, 56, textColor, 0.9);

  ctx.fillStyle = textColor;
  ctx.font = 'italic 600 112px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('kiss', 56, 210);

  ctx.fillStyle = product.palette.accentHex;
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${product.name.toUpperCase()}  ·  ${product.specs.isoStandard}`, 56, 280);

  ctx.strokeStyle = isLight ? 'rgba(74, 52, 19, 0.25)' : 'rgba(255, 255, 255, 0.22)';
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

  return canvas;
}

function buildSideCanvas(product: ProductVariety, packCount: 3 | 12 = 3): HTMLCanvasElement {
  const is12 = packCount === 12;
  const w = is12 ? 400 : 192;
  const h = is12 ? 1170 : 836;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const isLight = product.id === 'ultra-thin';
  const textColor = isLight ? '#4A3413' : '#FAF4EE';
  const mutedColor = isLight ? 'rgba(74, 52, 19, 0.72)' : 'rgba(250, 244, 238, 0.76)';

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, product.palette.secondaryHex);
  bg.addColorStop(0.5, product.palette.primaryHex);
  bg.addColorStop(1, product.palette.secondaryHex);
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

    ctx.strokeStyle = isLight ? 'rgba(74, 52, 19, 0.24)' : 'rgba(255, 255, 255, 0.2)';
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
    ctx.fillText(`dKT INTERNATIONAL`, w * 0.5, 326);
    ctx.fillText(product.name.toUpperCase(), w * 0.5, 354);

    // Three circular compliance & care icons (single-use, cool & dry, ISO 4074)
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
    // Ultra-slim pocket 3-pack spine
    ctx.save();
    ctx.translate(w * 0.5, h * 0.34);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textColor;
    ctx.font = 'italic 600 58px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('kiss · 3', -60, 0);
    ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(product.shortLabel.toUpperCase(), 132, 0);
    ctx.restore();

    const bx = 30;
    const by = h - 250;
    const bw = w - 60;
    const bh = 196;
    ctx.fillStyle = '#F7F5F2';
    ctx.fillRect(bx, by, bw, bh);

    ctx.fillStyle = '#141212';
    let curY = by + 16;
    for (let i = 0; i < 34; i++) {
      const barH = ((i * 7 + 3) % 4) + 1.4;
      const gap = ((i * 5 + 2) % 3) + 1.8;
      if (curY + barH < by + bh - 20) {
        ctx.fillRect(bx + 18, curY, bw - 36, barH);
      }
      curY += barH + gap;
    }
  }

  return canvas;
}

function buildTopCanvas(product: ProductVariety, packCount: 3 | 12 = 3): HTMLCanvasElement {
  const is12 = packCount === 12;
  const w = is12 ? 768 : 720;
  const h = is12 ? 412 : 176;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const isLight = product.id === 'ultra-thin';
  ctx.fillStyle = product.palette.primaryHex;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = isLight ? '#4A3413' : '#FAF4EE';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = is12
    ? 'italic 600 116px "Cormorant Garamond", Georgia, serif'
    : 'italic 600 84px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(is12 ? 'kiss  ·  12' : 'kiss  ·  3', w * 0.5, h * 0.52);

  return canvas;
}

function buildRibbedBumpCanvas(): HTMLCanvasElement {
  const w = 512;
  const h = 720;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);

  for (let row = 0; row < 20; row++) {
    for (let col = 0; col < 14; col++) {
      const cx = 28 + col * 36;
      const cy = 160 + row * 26;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 7);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(1, '#808080');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return canvas;
}

function buildFoilCanvases(product: ProductVariety): {
  colorCanvas: HTMLCanvasElement;
  bumpCanvas: HTMLCanvasElement;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, product.palette.foilHex);
  grad.addColorStop(0.45, product.palette.primaryHex);
  grad.addColorStop(1, product.palette.secondaryHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const pillow = ctx.createRadialGradient(size * 0.44, size * 0.42, 18, size * 0.5, size * 0.5, size * 0.42);
  pillow.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
  pillow.addColorStop(0.6, 'rgba(255, 255, 255, 0.06)');
  pillow.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
  ctx.fillStyle = pillow;
  ctx.fillRect(42, 42, size - 84, size - 84);

  const pillowBump = bCtx.createRadialGradient(size * 0.5, size * 0.5, 20, size * 0.5, size * 0.5, size * 0.38);
  pillowBump.addColorStop(0, '#D8D8D8');
  pillowBump.addColorStop(0.75, '#A0A0A0');
  pillowBump.addColorStop(1, '#505050');
  bCtx.fillStyle = pillowBump;
  bCtx.beginPath();
  bCtx.arc(size * 0.5, size * 0.5, size * 0.36, 0, Math.PI * 2);
  bCtx.fill();

  const margin = 46;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.4;
  bCtx.strokeStyle = '#E8E8E8';
  bCtx.lineWidth = 2;

  for (let i = 0; i < size; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, margin);
    ctx.moveTo(i, size - margin);
    ctx.lineTo(i, size);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(i, 0);
    bCtx.lineTo(i, margin);
    bCtx.moveTo(i, size - margin);
    bCtx.lineTo(i, size);
    bCtx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(margin, i);
    ctx.moveTo(size - margin, i);
    ctx.lineTo(size, i);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(0, i);
    bCtx.lineTo(margin, i);
    bCtx.moveTo(size - margin, i);
    bCtx.lineTo(size, i);
    bCtx.stroke();
  }

  bCtx.strokeStyle = 'rgba(255,255,255,0.22)';
  bCtx.lineWidth = 5;
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    bCtx.beginPath();
    bCtx.moveTo(size * 0.5 + Math.cos(a) * 90, size * 0.5 + Math.sin(a) * 90);
    bCtx.lineTo(size * 0.5 + Math.cos(a + 0.12) * 195, size * 0.5 + Math.sin(a + 0.12) * 195);
    bCtx.stroke();
  }

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = product.palette.foilTextHex;
  ctx.shadowColor = 'rgba(0,0,0,0.28)';
  ctx.shadowBlur = 8;
  ctx.font = 'italic 600 132px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('kiss', size * 0.5, size * 0.52);
  ctx.restore();

  return { colorCanvas, bumpCanvas };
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
  const backMap = configureColorTexture(buildBackCanvas(product), maxAniso);
  const sideMap = configureColorTexture(buildSideCanvas(product, 3), maxAniso);
  const sideMap12 = configureColorTexture(buildSideCanvas(product, 12), maxAniso);
  const topMap = configureColorTexture(buildTopCanvas(product, 3), maxAniso);
  const topMap12 = configureColorTexture(buildTopCanvas(product, 12), maxAniso);
  const bumpMap = product.hasTactileDots
    ? configureDataTexture(buildRibbedBumpCanvas(), maxAniso)
    : null;

  const { colorCanvas, bumpCanvas } = buildFoilCanvases(product);
  const foilMap = configureColorTexture(colorCanvas, maxAniso);
  const foilBumpMap = configureDataTexture(bumpCanvas, maxAniso);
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
    backMap,
    sideMap,
    sideMap12,
    topMap,
    topMap12,
    bumpMap,
    foilMap,
    foilBumpMap,
    innerTrayMap,
    dispose: () => {
      alive = false;
      frontMap.dispose();
      frontMap12.dispose();
      backMap.dispose();
      sideMap.dispose();
      sideMap12.dispose();
      topMap.dispose();
      topMap12.dispose();
      bumpMap?.dispose();
      foilMap.dispose();
      foilBumpMap.dispose();
      innerTrayMap.dispose();
    },
  };
}
