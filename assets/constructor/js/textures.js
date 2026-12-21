import * as THREE from '../vendor/three.module.min.js';

export const WALL_OPTIONS = [
  { id: 'paint-warm-white', kind: 'paint', name: 'Тёплый белый', color: '#F3EFE8' },
  { id: 'paint-sand', kind: 'paint', name: 'Светлый беж', color: '#E6DCCF' },
  { id: 'paint-sage', kind: 'paint', name: 'Шалфей', color: '#BAC6BA' },
  { id: 'paint-warm-gray', kind: 'paint', name: 'Тёплый серый', color: '#C8C5BE' },
  { id: 'paint-graphite', kind: 'paint', name: 'Графит', color: '#454A55' },
  { id: 'paint-navy', kind: 'paint', name: 'Глубокий синий', color: '#2F4358' },
  { id: 'paper-botanical', kind: 'wallpaper', name: 'Обои: листья', color: '#EFECE3' },
  { id: 'paper-artdeco', kind: 'wallpaper', name: 'Обои: геометрия', color: '#DDD6CA' },
  { id: 'paper-stripes', kind: 'wallpaper', name: 'Обои: полосы', color: '#EAE4D8' }
];

export const FLOOR_OPTIONS = [
  { id: 'laminate-light', name: 'Светлый ламинат', color: '#D6BE9B' },
  { id: 'laminate-dark', name: 'Тёмный ламинат', color: '#6E4F38' },
  { id: 'tile-marble', name: 'Плитка / керамогранит', color: '#D8D7D3' },
  { id: 'parquet-herringbone', name: 'Паркет ёлочка', color: '#C49A68' }
];

export const FURNITURE_STYLES = [
  { id: 'modern', name: 'Светлый' },
  { id: 'loft', name: 'Тёмный лофт' },
  { id: 'none', name: 'Без мебели' }
];

export const LIGHT_PRESETS = [
  { id: 'day', name: 'Дневной' },
  { id: 'evening', name: 'Вечер' },
  { id: 'studio', name: 'Яркий' }
];

const wallMatCache = new Map();
const floorMatCache = new Map();
const previewCache = new Map();

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function drawPlasterNoise(ctx, w, h, baseColor, strength = 7) {
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  let seed = 1337;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const n = ((seed & 255) / 255 - 0.5) * strength;
    d[i] = Math.min(255, Math.max(0, d[i] + n));
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n));
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

function buildWallCanvas(opt) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');

  if (opt.kind === 'paint') {
    drawPlasterNoise(ctx, size, size, opt.color, 6);
    return c;
  }

  if (opt.id === 'paper-botanical') {
    drawPlasterNoise(ctx, size, size, '#F1EEE5', 5);
    // Мягкий ботанический паттерн (тайлится ровно 512x512)
    const drawBranch = (ox, oy, scale, flip) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(flip ? -scale : scale, scale);
      ctx.strokeStyle = '#6D826E';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 120);
      ctx.quadraticCurveTo(18, 40, -6, -95);
      ctx.stroke();

      const leaves = [
        [8, 70, -0.7, 34, 14, '#7E967E'],
        [-6, 36, 0.75, 36, 15, '#95AB92'],
        [10, 4, -0.65, 38, 15, '#6F8670'],
        [-8, -28, 0.7, 34, 14, '#8DA38B'],
        [4, -60, -0.55, 28, 12, '#A5B7A0'],
        [-4, -85, 0.35, 24, 10, '#7E967E']
      ];
      for (const [lx, ly, ang, rx, ry, col] of leaves) {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(rx * 0.7, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(rx * 1.4, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    };
    drawBranch(128, 140, 1.0, false);
    drawBranch(384, 140, 0.92, true);
    drawBranch(256, 390, 1.0, false);
    drawBranch(0, 390, 0.9, true);
    drawBranch(512, 390, 0.9, true);
    return c;
  }

  if (opt.id === 'paper-artdeco') {
    drawPlasterNoise(ctx, size, size, '#E5DFD5', 5);
    ctx.strokeStyle = '#B59B72';
    ctx.lineWidth = 2.6;
    const step = 128;
    for (let y = 0; y <= size + step; y += step) {
      for (let x = 0; x <= size + step; x += step) {
        const ox = x + ((Math.round(y / step) % 2) ? step / 2 : 0);
        for (let r = 22; r <= 62; r += 16) {
          ctx.beginPath();
          ctx.arc(ox, y, r, Math.PI, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
    // Акцентные ромбы
    ctx.fillStyle = 'rgba(180, 83, 42, 0.14)';
    for (let y = 0; y < size; y += 128) {
      for (let x = 0; x < size; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x + 64, y + 48);
        ctx.lineTo(x + 74, y + 64);
        ctx.lineTo(x + 64, y + 80);
        ctx.lineTo(x + 54, y + 64);
        ctx.closePath();
        ctx.fill();
      }
    }
    return c;
  }

  // paper-stripes
  drawPlasterNoise(ctx, size, size, '#ECE6DA', 5);
  for (let x = 0; x < size; x += 32) {
    ctx.fillStyle = x % 64 === 0 ? 'rgba(138, 118, 92, 0.20)' : 'rgba(138, 118, 92, 0.07)';
    ctx.fillRect(x, 0, 12, size);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x + 12, 0, 2, size);
  }
  return c;
}

function buildFloorCanvas(opt) {
  const size = 512;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');

  if (opt.id === 'laminate-light' || opt.id === 'laminate-dark') {
    const dark = opt.id === 'laminate-dark';
    const tones = dark
      ? ['#6A4B35', '#5E422E', '#74533B', '#644732']
      : ['#D8C09E', '#CFAF86', '#DFC9A8', '#D2B690'];
    const plankH = 64;
    const rows = size / plankH;
    for (let r = 0; r < rows; r++) {
      const y = r * plankH;
      const offset = (r % 3) * 170;
      for (let k = -1; k < 3; k++) {
        const x = k * 256 + offset - 256;
        ctx.fillStyle = tones[(r * 3 + k + 4) % tones.length];
        ctx.fillRect(x, y, 256, plankH);
        // Волокна дерева
        ctx.strokeStyle = dark ? 'rgba(30,18,10,0.16)' : 'rgba(130,96,58,0.14)';
        ctx.lineWidth = 1.2;
        for (let g = 6; g < plankH; g += 8) {
          ctx.beginPath();
          ctx.moveTo(x, y + g);
          ctx.bezierCurveTo(x + 80, y + g + 2, x + 170, y + g - 2, x + 256, y + g);
          ctx.stroke();
        }
        // Фаска
        ctx.strokeStyle = dark ? 'rgba(20,12,6,0.55)' : 'rgba(120,90,56,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, 254, plankH - 2);
      }
    }
    return c;
  }

  if (opt.id === 'tile-marble') {
    drawPlasterNoise(ctx, size, size, '#DCDAD5', 6);
    const tile = 128;
    // Лёгкие прожилки керамогранита
    ctx.strokeStyle = 'rgba(130, 128, 122, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      const sx = (i * 89) % size;
      const sy = (i * 53) % size;
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 60, sy + 28, sx + 120, sy + 12);
      ctx.stroke();
    }
    // Швы плитки
    ctx.strokeStyle = '#B8B5AE';
    ctx.lineWidth = 3;
    for (let i = 0; i <= size; i += tile) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
    }
    return c;
  }

  // parquet-herringbone
  ctx.fillStyle = '#C29663';
  ctx.fillRect(0, 0, size, size);
  const w = 64, h = 16;
  const tones = ['#C79C68', '#BA8E5B', '#CFA572', '#B38552'];
  ctx.save();
  for (let row = -8; row < 40; row++) {
    for (let col = -8; col < 16; col++) {
      const idx = Math.abs(row * 7 + col * 3) % tones.length;
      const x = col * w;
      const y = row * 32;
      // Правая дощечка
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = tones[idx];
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(85,55,28,0.35)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(0, 0, w, h);
      ctx.restore();
      // Левая дощечка
      ctx.save();
      ctx.translate(x + w * 0.707, y + w * 0.707);
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = tones[(idx + 1) % tones.length];
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(85,55,28,0.35)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(0, 0, w, h);
      ctx.restore();
    }
  }
  ctx.restore();
  return c;
}

export function getWallPreviewUrl(id) {
  const key = 'wall:' + id;
  if (previewCache.has(key)) return previewCache.get(key);
  const opt = WALL_OPTIONS.find(o => o.id === id) || WALL_OPTIONS[0];
  const url = buildWallCanvas(opt).toDataURL('image/png');
  previewCache.set(key, url);
  return url;
}

export function getFloorPreviewUrl(id) {
  const key = 'floor:' + id;
  if (previewCache.has(key)) return previewCache.get(key);
  const opt = FLOOR_OPTIONS.find(o => o.id === id) || FLOOR_OPTIONS[0];
  const url = buildFloorCanvas(opt).toDataURL('image/png');
  previewCache.set(key, url);
  return url;
}

export function getWallMaterial(id, repeatX = 1.5, repeatY = 1) {
  const key = `${id}:${repeatX.toFixed(1)}:${repeatY.toFixed(1)}`;
  if (wallMatCache.has(key)) return wallMatCache.get(key);
  const opt = WALL_OPTIONS.find(o => o.id === id) || WALL_OPTIONS[0];
  const canvas = buildWallCanvas(opt);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: opt.kind === 'wallpaper' ? 0.82 : 0.9,
    metalness: 0.02
  });
  wallMatCache.set(key, mat);
  return mat;
}

export function getFloorMaterial(id, repeatX = 2, repeatY = 2) {
  const key = `${id}:${repeatX.toFixed(1)}:${repeatY.toFixed(1)}`;
  if (floorMatCache.has(key)) return floorMatCache.get(key);
  const opt = FLOOR_OPTIONS.find(o => o.id === id) || FLOOR_OPTIONS[0];
  const canvas = buildFloorCanvas(opt);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: id === 'tile-marble' ? 0.38 : 0.62,
    metalness: id === 'tile-marble' ? 0.06 : 0.04
  });
  floorMatCache.set(key, mat);
  return mat;
}
