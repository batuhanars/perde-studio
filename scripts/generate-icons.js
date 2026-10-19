// Marka simgelerini assets/brand/logo.png'den üretir (MARKA_CONTRACT §2).
// Kullanım: node scripts/generate-icons.js — yalnız node + pngjs, yeni paket yok.
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');

const ROOT = path.join(__dirname, '..');
const ASSETS = path.join(ROOT, 'assets');
const CREAM = [0xf6, 0xf5, 0xf0];
const NAVY = [0x16, 0x30, 0x4e];

const logo = PNG.sync.read(fs.readFileSync(path.join(ASSETS, 'brand', 'logo.png')));

// Rozetin opak sınırları (logo saydam zeminli).
function opaqueBounds(img) {
  let x0 = img.width, y0 = img.height, x1 = -1, y1 = -1;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (img.data[(y * img.width + x) * 4 + 3] > 8) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  return { x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

const b = opaqueBounds(logo);

// Kırpılmış rozeti, uzun kenarı `diameter` olacak şekilde ölçekleyip size×size tuvale ortalar.
// Alfa önceden çarpılmış olarak örneklenir (küçültmede alan ortalaması, büyütmede bilinear).
function renderBadge(size, diameter) {
  const scale = diameter / Math.max(b.w, b.h);
  const dw = Math.round(b.w * scale);
  const dh = Math.round(b.h * scale);
  const ox = Math.round((size - dw) / 2);
  const oy = Math.round((size - dh) / 2);
  const out = new PNG({ width: size, height: size });
  const inv = 1 / scale;
  const px = (x, y) => {
    const cx = Math.min(logo.width - 1, Math.max(0, x));
    const cy = Math.min(logo.height - 1, Math.max(0, y));
    const i = (cy * logo.width + cx) * 4;
    const a = logo.data[i + 3] / 255;
    return [logo.data[i] * a, logo.data[i + 1] * a, logo.data[i + 2] * a, a];
  };
  for (let y = 0; y < dh; y++) {
    for (let x = 0; x < dw; x++) {
      const acc = [0, 0, 0, 0];
      if (inv > 1) {
        const sx0 = b.x0 + x * inv, sx1 = sx0 + inv, sy0 = b.y0 + y * inv, sy1 = sy0 + inv;
        let wsum = 0;
        for (let sy = Math.floor(sy0); sy < Math.ceil(sy1); sy++) {
          for (let sx = Math.floor(sx0); sx < Math.ceil(sx1); sx++) {
            const w = (Math.min(sx + 1, sx1) - Math.max(sx, sx0)) * (Math.min(sy + 1, sy1) - Math.max(sy, sy0));
            const p = px(sx, sy);
            for (let k = 0; k < 4; k++) acc[k] += p[k] * w;
            wsum += w;
          }
        }
        for (let k = 0; k < 4; k++) acc[k] /= wsum;
      } else {
        const fx = b.x0 + (x + 0.5) * inv - 0.5, fy = b.y0 + (y + 0.5) * inv - 0.5;
        const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
        const p00 = px(ix, iy), p10 = px(ix + 1, iy), p01 = px(ix, iy + 1), p11 = px(ix + 1, iy + 1);
        for (let k = 0; k < 4; k++) {
          acc[k] = p00[k] * (1 - tx) * (1 - ty) + p10[k] * tx * (1 - ty) + p01[k] * (1 - tx) * ty + p11[k] * tx * ty;
        }
      }
      const a = acc[3];
      const o = ((oy + y) * size + (ox + x)) * 4;
      out.data[o] = a > 0 ? Math.round(acc[0] / a) : 0;
      out.data[o + 1] = a > 0 ? Math.round(acc[1] / a) : 0;
      out.data[o + 2] = a > 0 ? Math.round(acc[2] / a) : 0;
      out.data[o + 3] = Math.round(a * 255);
    }
  }
  return out;
}

// Saydam üstüne düz zemin: sonuç tamamen opak.
function flatten(img, bg) {
  const out = new PNG({ width: img.width, height: img.height });
  for (let i = 0; i < img.data.length; i += 4) {
    const a = img.data[i + 3] / 255;
    for (let k = 0; k < 3; k++) out.data[i + k] = Math.round(img.data[i + k] * a + bg[k] * (1 - a));
    out.data[i + 3] = 255;
  }
  return out;
}

function solid(size, color) {
  const out = new PNG({ width: size, height: size });
  for (let i = 0; i < out.data.length; i += 4) {
    out.data[i] = color[0];
    out.data[i + 1] = color[1];
    out.data[i + 2] = color[2];
    out.data[i + 3] = 255;
  }
  return out;
}

// Logonun lacivert pikselleri beyaz opak, gerisi saydam (Android tematik simge).
function monochrome(img) {
  const out = new PNG({ width: img.width, height: img.height });
  for (let i = 0; i < img.data.length; i += 4) {
    const dist = Math.hypot(img.data[i] - NAVY[0], img.data[i + 1] - NAVY[1], img.data[i + 2] - NAVY[2]);
    const on = img.data[i + 3] > 128 && dist < 60;
    out.data[i] = out.data[i + 1] = out.data[i + 2] = 255;
    out.data[i + 3] = on ? 255 : 0;
  }
  return out;
}

function write(name, img) {
  fs.writeFileSync(path.join(ASSETS, name), PNG.sync.write(img));
  console.log(`${name} ${img.width}x${img.height}`);
}

const SIZE = 1024;
write('icon.png', flatten(renderBadge(SIZE, SIZE * 0.92), CREAM));
const foreground = renderBadge(SIZE, SIZE * 0.62);
write('android-icon-foreground.png', foreground);
write('android-icon-background.png', solid(SIZE, CREAM));
write('android-icon-monochrome.png', monochrome(foreground));
write('splash-icon.png', renderBadge(1024, 1024 * 0.92));
write('favicon.png', flatten(renderBadge(48, 48 * 0.92), CREAM));
