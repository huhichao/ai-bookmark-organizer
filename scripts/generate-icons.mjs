import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZES = [16, 48, 128];
const ICONS_DIR = path.resolve('icons');

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const crcVal = crc32(Buffer.concat([typeBuf, data]));
  crcBuf.writeUInt32BE(crcVal, 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdRoundedBox(px, py, cx, cy, hx, hy, r) {
  const qx = Math.abs(px - cx) - hx + r;
  const qy = Math.abs(py - cy) - hy + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

// Smooth 4-point AI sparkle star using superellipse (|dx|^p + |dy|^p <= R^p)
function inSparkle(nx, ny, cx, cy, radius) {
  const dx = Math.abs(nx - cx) / radius;
  const dy = Math.abs(ny - cy) / radius;
  if (dx > 1 || dy > 1) return false;
  return Math.pow(dx, 0.56) + Math.pow(dy, 0.56) <= 1.0;
}

// Sample normalized coordinates [0..1, 0..1] returning [r, g, b, a] in 0..255
function sampleIcon(nx, ny) {
  // 1. Rounded square background with clean padding
  const bgDist = sdRoundedBox(nx, ny, 0.5, 0.5, 0.46, 0.46, 0.21);
  if (bgDist > 0) return [0, 0, 0, 0];

  // Rich blue -> indigo diagonal gradient with subtle top-left radial glow
  const t = Math.min(1, Math.max(0, (nx * 0.72 + ny * 0.95) * 0.62));
  let r = 37 + (67 - 37) * t;   // #2563EB -> #4338CA
  let g = 99 + (56 - 99) * t;
  let b = 235 + (202 - 235) * t;

  // Soft top-left specular highlight
  const glowDist = Math.hypot(nx - 0.28, ny - 0.18);
  const glow = Math.max(0, 1 - glowDist / 0.62);
  r += glow * 26;
  g += glow * 34;
  b += glow * 16;

  // Subtle inner rim light near the outer edge
  if (bgDist > -0.022) {
    r += 14;
    g += 18;
    b += 14;
  }

  // 2. Crisp rounded bookmark ribbon slightly left-of-center to balance the AI sparkle
  const ribbonDist = sdRoundedBox(nx, ny, 0.44, 0.51, 0.21, 0.29, 0.055);
  const notchY = 0.80 - Math.max(0, 0.21 - Math.abs(nx - 0.44)) * 0.74;
  const inBookmark = ribbonDist <= 0 && ny <= notchY;

  // Soft drop shadow beneath the bookmark ribbon
  const shadowDist = sdRoundedBox(nx - 0.012, ny - 0.02, 0.44, 0.51, 0.21, 0.29, 0.055);
  const shadowNotchY = 0.82 - Math.max(0, 0.21 - Math.abs(nx - 0.452)) * 0.74;
  if (!inBookmark && shadowDist <= 0.025 && ny <= shadowNotchY + 0.015) {
    const sh = Math.max(0, 1 - Math.max(0, shadowDist) / 0.025) * 0.18;
    r *= 1 - sh;
    g *= 1 - sh;
    b *= 1 - sh;
  }

  if (inBookmark) {
    // Pure white ribbon with very subtle bottom cool tint
    const tint = Math.max(0, (ny - 0.22) / 0.58);
    r = 255 - tint * 8;
    g = 255 - tint * 5;
    b = 255;
  }

  // 3. AI 4-point sparkle star in upper-right + tiny companion glint
  if (inSparkle(nx, ny, 0.74, 0.29, 0.145)) {
    // Warm luminous gold-white sparkle
    const core = Math.hypot(nx - 0.74, ny - 0.29) / 0.145;
    r = 255;
    g = 247 - core * 28;
    b = 196 - core * 70;
  } else if (inSparkle(nx, ny, 0.65, 0.19, 0.052)) {
    r = 254;
    g = 249;
    b = 219;
  }

  return [
    Math.min(255, Math.max(0, r)),
    Math.min(255, Math.max(0, g)),
    Math.min(255, Math.max(0, b)),
    255,
  ];
}

function drawIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  // 8x8 supersampling (64 subpixels per pixel) for silky smooth anti-aliased edges
  const SS = 8;
  const totalSamples = SS * SS;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let accR = 0;
      let accG = 0;
      let accB = 0;
      let accA = 0;

      for (let sy = 0; sy < SS; sy++) {
        const ny = (y + (sy + 0.5) / SS) / size;
        for (let sx = 0; sx < SS; sx++) {
          const nx = (x + (sx + 0.5) / SS) / size;
          const [sr, sg, sb, sa] = sampleIcon(nx, ny);
          const alphaNorm = sa / 255;
          accR += sr * alphaNorm;
          accG += sg * alphaNorm;
          accB += sb * alphaNorm;
          accA += sa;
        }
      }

      const idx = (y * size + x) * 4;
      const avgA = accA / totalSamples;
      if (avgA <= 0.5) {
        rgba[idx] = 0;
        rgba[idx + 1] = 0;
        rgba[idx + 2] = 0;
        rgba[idx + 3] = 0;
      } else {
        const weight = avgA / 255;
        rgba[idx] = Math.round(accR / (totalSamples * weight));
        rgba[idx + 1] = Math.round(accG / (totalSamples * weight));
        rgba[idx + 2] = Math.round(accB / (totalSamples * weight));
        rgba[idx + 3] = Math.round(avgA);
      }
    }
  }
  return encodePng(size, size, rgba);
}

fs.mkdirSync(ICONS_DIR, { recursive: true });
for (const size of SIZES) {
  const out = path.join(ICONS_DIR, `icon-${size}.png`);
  fs.writeFileSync(out, drawIcon(size));
  console.log(`Generated ${out} (${size}x${size})`);
}
