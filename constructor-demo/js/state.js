import { extractRooms, snap, round2, dist, distToSegment, clampPointToRooms, getWallEndpoints } from './geometry.js';
import { getCatalogItem } from './catalog.js';

const STORAGE_KEY = 'kluch59_constructor_v2';

let uidCounter = 1;
function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${(uidCounter++).toString(36)}`;
}

/**
 * Помощник для сборки шаблонов из прямоугольной сетки стен без дублей узлов и рёбер.
 */
class PlanBuilder {
  constructor() {
    this.nodes = [];
    this.walls = [];
    this.openings = [];
    this.items = [];
    this.roomHints = [];
  }
  node(x, y) {
    const rx = round2(x), ry = round2(y);
    const existing = this.nodes.find(n => Math.hypot(n.x - rx, n.y - ry) < 0.05);
    if (existing) return existing.id;
    const id = uid('n');
    this.nodes.push({ id, x: rx, y: ry });
    return id;
  }
  wall(x1, y1, x2, y2, thickness = 0.14) {
    const a = this.node(x1, y1);
    const b = this.node(x2, y2);
    if (a === b) return null;
    const exists = this.walls.find(w => (w.a === a && w.b === b) || (w.a === b && w.b === a));
    if (exists) return exists.id;
    const id = uid('w');
    this.walls.push({ id, a, b, thickness });
    return id;
  }
  rect(x, y, w, h, name, wallFinish = 'paint-warm-white', floorFinish = 'laminate-light') {
    const wTop = this.wall(x, y, x + w, y);
    const wRight = this.wall(x + w, y, x + w, y + h);
    const wBot = this.wall(x + w, y + h, x, y + h);
    const wLeft = this.wall(x, y + h, x, y);
    this.roomHints.push({ cx: x + w / 2, cy: y + h / 2, name, wall: wallFinish, floor: floorFinish });
    return { wTop, wRight, wBot, wLeft };
  }
  opening(wallId, type, t = 0.5, width = 0.9, opts = {}) {
    if (!wallId) return null;
    const id = uid('op');
    const isWin = type === 'window';
    this.openings.push({
      id,
      wallId,
      type,
      t,
      width,
      height: opts.height ?? (isWin ? 1.35 : 2.1),
      sillHeight: opts.sillHeight ?? (isWin ? 0.85 : 0),
      swing: opts.swing ?? 1,
      flip: opts.flip ?? 1
    });
    return id;
  }
  item(catalogId, x, y, rot = 0, style = 'modern', overrides = {}) {
    const def = getCatalogItem(catalogId);
    const id = uid('it');
    this.items.push({
      id,
      catalogId: def.id,
      name: def.name,
      category: def.cat,
      x: round2(x),
      y: round2(y),
      w: overrides.w ?? def.w,
      d: overrides.d ?? def.d,
      h: overrides.h ?? def.h,
      rot,
      style
    });
    return id;
  }
  build(ceilingH = 2.7) {
    const rooms = extractRooms(this.nodes, this.walls);
    const roomMeta = {};
    for (const r of rooms) {
      let best = null, bestD = Infinity;
      for (const h of this.roomHints) {
        const d = Math.hypot(r.centroid.x - h.cx, r.centroid.y - h.cy);
        if (d < bestD) { bestD = d; best = h; }
      }
      roomMeta[r.key] = best && bestD < 2.5
        ? { name: best.name, wall: best.wall, floor: best.floor }
        : { name: 'Комната', wall: 'paint-warm-white', floor: 'laminate-light' };
    }
    return {
      ceilingH,
      lightPreset: 'day',
      nodes: this.nodes,
      walls: this.walls,
      openings: this.openings,
      items: this.items,
      roomMeta
    };
  }
}

export const TEMPLATES = [
  {
    id: 'apt-2k',
    name: '2-комнатная квартира',
    meta: '5 комнат · ~68 м²',
    create: () => {
      const b = new PlanBuilder();
      // Верхний ряд: Гостиная (0..5.2, 0..4.2), Кухня (5.2..8.8, 0..4.2)
      const w1 = b.wall(0, 0, 5.2, 0);
      const w2 = b.wall(5.2, 0, 8.8, 0);
      const w3 = b.wall(8.8, 0, 8.8, 4.2);
      const w4 = b.wall(8.8, 4.2, 8.8, 7.8);
      const w5 = b.wall(8.8, 7.8, 6.6, 7.8);
      const w6 = b.wall(6.6, 7.8, 4.2, 7.8);
      const w7 = b.wall(4.2, 7.8, 0, 7.8);
      const w8 = b.wall(0, 7.8, 0, 4.2);
      const w9 = b.wall(0, 4.2, 0, 0);
      // Внутренние
      const wi1 = b.wall(5.2, 0, 5.2, 4.2, 0.12);
      const wi2 = b.wall(0, 4.2, 4.2, 4.2, 0.12);
      const wi3 = b.wall(4.2, 4.2, 5.2, 4.2, 0.12);
      const wi4 = b.wall(5.2, 4.2, 6.6, 4.2, 0.12);
      const wi5 = b.wall(6.6, 4.2, 8.8, 4.2, 0.12);
      const wi6 = b.wall(4.2, 4.2, 4.2, 7.8, 0.12);
      const wi7 = b.wall(6.6, 4.2, 6.6, 7.8, 0.12);

      b.roomHints.push(
        { cx: 2.6, cy: 2.1, name: 'Гостиная', wall: 'paper-botanical', floor: 'parquet-herringbone' },
        { cx: 7.0, cy: 2.1, name: 'Кухня', wall: 'paint-warm-white', floor: 'tile-marble' },
        { cx: 2.1, cy: 6.0, name: 'Спальня', wall: 'paint-sand', floor: 'laminate-light' },
        { cx: 5.4, cy: 6.0, name: 'Прихожая', wall: 'paint-warm-white', floor: 'tile-marble' },
        { cx: 7.7, cy: 6.0, name: 'Санузел', wall: 'paint-warm-gray', floor: 'tile-marble' }
      );

      // Окна
      b.opening(w1, 'window', 0.5, 1.8);
      b.opening(w2, 'window', 0.5, 1.5);
      b.opening(w8, 'window', 0.5, 1.5);
      // Двери
      b.opening(w6, 'door', 0.5, 0.95, { swing: -1 }); // входная
      b.opening(wi3, 'door', 0.5, 0.85, { swing: 1 }); // в гостиную
      b.opening(wi4, 'door', 0.5, 0.85, { swing: 1 }); // на кухню
      b.opening(wi6, 'door', 0.35, 0.85, { swing: 1 }); // в спальню
      b.opening(wi7, 'door', 0.35, 0.75, { swing: -1 }); // в санузел

      // Мебель
      b.item('rug-rect', 2.4, 2.2, 0);
      b.item('sofa-3', 2.4, 1.15, 0);
      b.item('coffee-table', 2.4, 2.2, 0);
      b.item('tv-console', 2.4, 3.45, Math.PI);
      b.item('plant', 0.65, 0.7, 0);
      b.item('floor-lamp', 4.35, 0.85, 0);

      b.item('kitchen-set', 6.8, 0.55, 0);
      b.item('fridge', 8.3, 0.58, 0);
      b.item('dining-table', 7.1, 2.75, 0);

      b.item('bed-double', 2.1, 5.75, 0);
      b.item('nightstand', 0.75, 5.05, 0);
      b.item('wardrobe', 1.5, 7.35, Math.PI);

      b.item('wardrobe', 5.3, 7.1, Math.PI, 'modern', { w: 1.3, d: 0.5 });

      b.item('bathtub', 7.75, 4.78, 0);
      b.item('vanity', 7.25, 7.35, Math.PI);
      b.item('toilet', 8.3, 7.2, Math.PI);

      return b.build(2.7);
    }
  },
  {
    id: 'apt-studio',
    name: 'Студия',
    meta: '3 зоны · ~31 м²',
    create: () => {
      const b = new PlanBuilder();
      const wTop = b.wall(0, 0, 5.4, 0);
      b.wall(5.4, 0, 5.4, 4.0);
      b.wall(5.4, 4.0, 5.4, 6.0);
      const wBot1 = b.wall(5.4, 6.0, 2.8, 6.0);
      const wBot2 = b.wall(2.8, 6.0, 0, 6.0);
      b.wall(0, 6.0, 0, 4.0);
      b.wall(0, 4.0, 0, 0);
      const wi1 = b.wall(0, 4.0, 2.8, 4.0, 0.12);
      const wi2 = b.wall(2.8, 4.0, 5.4, 4.0, 0.12);
      const wi3 = b.wall(2.8, 4.0, 2.8, 6.0, 0.12);

      b.roomHints.push(
        { cx: 2.7, cy: 2.0, name: 'Студия', wall: 'paint-sand', floor: 'laminate-light' },
        { cx: 1.4, cy: 5.0, name: 'Прихожая', wall: 'paint-warm-white', floor: 'tile-marble' },
        { cx: 4.1, cy: 5.0, name: 'Санузел', wall: 'paint-warm-gray', floor: 'tile-marble' }
      );
      b.opening(wTop, 'window', 0.5, 2.0);
      b.opening(wBot2, 'door', 0.5, 0.9, { swing: -1 });
      b.opening(wi1, 'arch', 0.5, 1.3);
      b.opening(wi3, 'door', 0.5, 0.75, { swing: 1 });

      b.item('sofa-3', 1.6, 1.2, 0);
      b.item('coffee-table', 1.6, 2.3, 0);
      b.item('kitchen-set', 4.1, 0.55, 0, 'modern', { w: 2.0 });
      b.item('dining-table', 4.1, 2.5, 0, 'modern', { w: 1.1, d: 0.75 });
      b.item('shower', 4.75, 4.65, 0);
      b.item('vanity', 3.6, 5.55, Math.PI);
      b.item('toilet', 4.85, 5.5, Math.PI);
      return b.build(2.7);
    }
  },
  {
    id: 'apt-1k',
    name: '1-комнатная',
    meta: '4 комнаты · ~44 м²',
    create: () => {
      const b = new PlanBuilder();
      const w1 = b.wall(0, 0, 4.6, 0);
      const w2 = b.wall(4.6, 0, 7.8, 0);
      b.wall(7.8, 0, 7.8, 3.8);
      b.wall(7.8, 3.8, 7.8, 5.8);
      b.wall(7.8, 5.8, 4.6, 5.8);
      const wEnt = b.wall(4.6, 5.8, 0, 5.8);
      b.wall(0, 5.8, 0, 3.8);
      b.wall(0, 3.8, 0, 0);
      const wi1 = b.wall(4.6, 0, 4.6, 3.8, 0.12);
      const wi2 = b.wall(0, 3.8, 4.6, 3.8, 0.12);
      const wi3 = b.wall(4.6, 3.8, 7.8, 3.8, 0.12);
      const wi4 = b.wall(4.6, 3.8, 4.6, 5.8, 0.12);

      b.roomHints.push(
        { cx: 2.3, cy: 1.9, name: 'Комната', wall: 'paint-sand', floor: 'laminate-light' },
        { cx: 6.2, cy: 1.9, name: 'Кухня', wall: 'paint-warm-white', floor: 'tile-marble' },
        { cx: 2.3, cy: 4.8, name: 'Прихожая', wall: 'paint-warm-white', floor: 'tile-marble' },
        { cx: 6.2, cy: 4.8, name: 'Санузел', wall: 'paint-warm-gray', floor: 'tile-marble' }
      );
      b.opening(w1, 'window', 0.5, 1.6);
      b.opening(w2, 'window', 0.5, 1.4);
      b.opening(wEnt, 'door', 0.5, 0.9, { swing: -1 });
      b.opening(wi2, 'door', 0.7, 0.85, { swing: 1 });
      b.opening(wi3, 'door', 0.3, 0.85, { swing: 1 });
      b.opening(wi4, 'door', 0.5, 0.75, { swing: 1 });

      b.item('sofa-3', 2.2, 1.1, 0);
      b.item('tv-console', 2.2, 3.2, Math.PI);
      b.item('kitchen-set', 6.1, 0.55, 0);
      b.item('dining-table', 6.3, 2.5, 0, 'modern', { w: 1.2 });
      b.item('bathtub', 6.7, 4.35, 0);
      b.item('toilet', 5.2, 5.2, Math.PI);
      return b.build(2.7);
    }
  },
  {
    id: 'apt-3k',
    name: '3-комнатная',
    meta: '6 комнат · ~82 м²',
    create: () => {
      const b = new PlanBuilder();
      const w1 = b.wall(0, 0, 5.2, 0);
      const w2 = b.wall(5.2, 0, 8.8, 0);
      const w3 = b.wall(8.8, 0, 11.4, 0);
      b.wall(11.4, 0, 11.4, 4.2);
      b.wall(11.4, 4.2, 11.4, 7.8);
      b.wall(11.4, 7.8, 7.4, 7.8);
      const wEnt = b.wall(7.4, 7.8, 4.0, 7.8);
      b.wall(4.0, 7.8, 0, 7.8);
      const wLeft = b.wall(0, 7.8, 0, 4.2);
      b.wall(0, 4.2, 0, 0);

      b.wall(5.2, 0, 5.2, 4.2, 0.12);
      b.wall(8.8, 0, 8.8, 4.2, 0.12);
      const wh1 = b.wall(0, 4.2, 4.0, 4.2, 0.12);
      const wh2 = b.wall(4.0, 4.2, 5.2, 4.2, 0.12);
      const wh3 = b.wall(5.2, 4.2, 7.4, 4.2, 0.12);
      const wh4 = b.wall(7.4, 4.2, 8.8, 4.2, 0.12);
      b.wall(8.8, 4.2, 11.4, 4.2, 0.12);
      const wv1 = b.wall(4.0, 4.2, 4.0, 7.8, 0.12);
      const wv2 = b.wall(7.4, 4.2, 7.4, 7.8, 0.12);

      b.roomHints.push(
        { cx: 2.6, cy: 2.1, name: 'Гостиная', wall: 'paper-artdeco', floor: 'parquet-herringbone' },
        { cx: 7.0, cy: 2.1, name: 'Кухня', wall: 'paint-warm-white', floor: 'tile-marble' },
        { cx: 10.1, cy: 2.1, name: 'Санузел', wall: 'paint-warm-gray', floor: 'tile-marble' },
        { cx: 2.0, cy: 6.0, name: 'Спальня', wall: 'paint-sage', floor: 'laminate-light' },
        { cx: 5.7, cy: 6.0, name: 'Холл', wall: 'paint-warm-white', floor: 'tile-marble' },
        { cx: 9.4, cy: 6.0, name: 'Детская / кабинет', wall: 'paint-sand', floor: 'laminate-light' }
      );

      b.opening(w1, 'window', 0.5, 1.8);
      b.opening(w2, 'window', 0.5, 1.5);
      b.opening(wLeft, 'window', 0.5, 1.5);
      b.opening(wEnt, 'door', 0.5, 0.95, { swing: -1 });
      b.opening(wh2, 'door', 0.5, 0.9, { swing: 1 });
      b.opening(wh3, 'door', 0.5, 0.85, { swing: 1 });
      b.opening(wv1, 'door', 0.4, 0.85, { swing: 1 });
      b.opening(wv2, 'door', 0.4, 0.85, { swing: -1 });

      b.item('sofa-corner', 2.4, 1.5, 0);
      b.item('tv-console', 2.4, 3.5, Math.PI);
      b.item('kitchen-set', 7.0, 0.55, 0);
      b.item('dining-table', 7.0, 2.7, 0);
      b.item('bathtub', 10.1, 0.65, 0);
      b.item('bed-double', 2.0, 5.8, 0);
      b.item('office-desk', 9.4, 5.2, 0);
      b.item('bed-single', 9.4, 6.8, Math.PI / 2);
      return b.build(2.7);
    }
  },
  {
    id: 'house-6',
    name: 'Дом 5–6 комнат',
    meta: '1 этаж · 6 комнат · ~118 м²',
    create: () => {
      const b = new PlanBuilder();
      const w1 = b.wall(0, 0, 6.0, 0);
      const w2 = b.wall(6.0, 0, 10.0, 0);
      const w3 = b.wall(10.0, 0, 14.0, 0);
      const wR = b.wall(14.0, 0, 14.0, 4.6);
      b.wall(14.0, 4.6, 14.0, 8.4);
      b.wall(14.0, 8.4, 10.0, 8.4);
      const wEnt = b.wall(10.0, 8.4, 6.0, 8.4);
      b.wall(6.0, 8.4, 0, 8.4);
      const wL = b.wall(0, 8.4, 0, 4.6);
      b.wall(0, 4.6, 0, 0);

      b.wall(6.0, 0, 6.0, 4.6, 0.14);
      b.wall(10.0, 0, 10.0, 4.6, 0.14);
      const wh1 = b.wall(0, 4.6, 4.2, 4.6, 0.14);
      const wh2 = b.wall(4.2, 4.6, 6.0, 4.6, 0.14);
      const wh3 = b.wall(6.0, 4.6, 10.0, 4.6, 0.14);
      const wh4 = b.wall(10.0, 4.6, 14.0, 4.6, 0.14);
      const wv1 = b.wall(4.2, 4.6, 4.2, 8.4, 0.14);
      const wv2 = b.wall(7.6, 4.6, 7.6, 8.4, 0.14);
      const wv3 = b.wall(10.4, 4.6, 10.4, 8.4, 0.14);

      b.roomHints.push(
        { cx: 3.0, cy: 2.3, name: 'Гостиная', wall: 'paper-botanical', floor: 'parquet-herringbone' },
        { cx: 8.0, cy: 2.3, name: 'Кухня-столовая', wall: 'paint-warm-white', floor: 'tile-marble' },
        { cx: 12.0, cy: 2.3, name: 'Мастер-спальня', wall: 'paint-sand', floor: 'laminate-light' },
        { cx: 2.1, cy: 6.5, name: 'Спальня 2', wall: 'paint-sage', floor: 'laminate-light' },
        { cx: 5.9, cy: 6.5, name: 'Кабинет', wall: 'paint-graphite', floor: 'laminate-dark' },
        { cx: 9.0, cy: 6.5, name: 'Холл', wall: 'paint-warm-white', floor: 'tile-marble' },
        { cx: 12.2, cy: 6.5, name: 'Санузел', wall: 'paint-warm-gray', floor: 'tile-marble' }
      );

      b.opening(w1, 'window', 0.5, 2.2);
      b.opening(w2, 'window', 0.5, 1.8);
      b.opening(w3, 'window', 0.5, 1.8);
      b.opening(wL, 'window', 0.5, 1.6);
      b.opening(wR, 'window', 0.5, 1.6);

      b.opening(wEnt, 'door', 0.75, 1.0, { swing: -1 });
      b.opening(wh3, 'arch', 0.5, 1.6);
      b.opening(wh2, 'sliding', 0.5, 1.4);
      b.opening(wh4, 'door', 0.3, 0.9, { swing: 1 });
      b.opening(wv1, 'door', 0.4, 0.85, { swing: 1 });
      b.opening(wv2, 'door', 0.4, 0.85, { swing: 1 });
      b.opening(wv3, 'door', 0.4, 0.8, { swing: -1 });

      b.item('sofa-corner', 2.8, 1.7, 0);
      b.item('coffee-table', 2.6, 3.0, 0);
      b.item('tv-console', 2.8, 4.1, Math.PI);
      b.item('kitchen-set', 8.0, 0.55, 0);
      b.item('dining-table', 8.0, 2.9, 0);
      b.item('bed-double', 12.0, 2.1, 0);
      b.item('bed-double', 2.1, 6.4, 0);
      b.item('office-desk', 5.8, 6.1, 0, 'loft');
      b.item('bathtub', 12.4, 5.2, 0);
      b.item('vanity', 11.4, 7.8, Math.PI);
      b.item('toilet', 13.2, 7.8, Math.PI);
      return b.build(3.0);
    }
  },
  {
    id: 'comm-office',
    name: 'Офис / коммерция',
    meta: '4 зоны · ~72 м²',
    create: () => {
      const b = new PlanBuilder();
      const w1 = b.wall(0, 0, 6.0, 0);
      const w2 = b.wall(6.0, 0, 10.0, 0);
      b.wall(10.0, 0, 10.0, 7.2);
      const wEnt = b.wall(10.0, 7.2, 4.2, 7.2);
      b.wall(4.2, 7.2, 0, 7.2);
      b.wall(0, 7.2, 0, 4.2);
      b.wall(0, 4.2, 0, 0);
      b.wall(6.0, 0, 6.0, 4.2, 0.12);
      const wh1 = b.wall(0, 4.2, 4.2, 4.2, 0.12);
      const wh2 = b.wall(4.2, 4.2, 6.0, 4.2, 0.12);
      const wh3 = b.wall(6.0, 4.2, 10.0, 4.2, 0.12);
      const wv = b.wall(4.2, 4.2, 4.2, 7.2, 0.12);

      b.roomHints.push(
        { cx: 3.0, cy: 2.1, name: 'Опенспейс', wall: 'paint-warm-white', floor: 'laminate-light' },
        { cx: 8.0, cy: 2.1, name: 'Переговорная', wall: 'paint-graphite', floor: 'laminate-dark' },
        { cx: 2.1, cy: 5.7, name: 'Санузел / техзона', wall: 'paint-warm-gray', floor: 'tile-marble' },
        { cx: 7.1, cy: 5.7, name: 'Ресепшн', wall: 'paint-sand', floor: 'tile-marble' }
      );
      b.opening(w1, 'window', 0.5, 2.4);
      b.opening(w2, 'window', 0.5, 2.0);
      b.opening(wEnt, 'door', 0.5, 1.1, { swing: -1 });
      b.opening(wh2, 'sliding', 0.5, 1.4);
      b.opening(wh3, 'door', 0.3, 0.9, { swing: 1 });
      b.opening(wv, 'door', 0.5, 0.8, { swing: 1 });

      b.item('office-desk', 1.7, 1.3, 0);
      b.item('office-desk', 4.3, 1.3, 0);
      b.item('meeting-table', 8.0, 2.1, 0, 'loft');
      b.item('reception', 7.2, 5.5, 0);
      b.item('toilet', 1.2, 6.4, Math.PI);
      b.item('vanity', 2.8, 6.6, Math.PI);
      return b.build(3.1);
    }
  },
  {
    id: 'garage-1',
    name: 'Гараж + мастерская',
    meta: '2 зоны · ~46 м²',
    create: () => {
      const b = new PlanBuilder();
      b.wall(0, 0, 6.4, 0);
      b.wall(6.4, 0, 9.6, 0);
      b.wall(9.6, 0, 9.6, 4.8);
      b.wall(9.6, 4.8, 6.4, 4.8);
      const wGate = b.wall(6.4, 4.8, 0, 4.8);
      b.wall(0, 4.8, 0, 0);
      const wi = b.wall(6.4, 0, 6.4, 4.8, 0.14);

      b.roomHints.push(
        { cx: 3.2, cy: 2.4, name: 'Гаражный бокс', wall: 'paint-warm-gray', floor: 'tile-marble' },
        { cx: 8.0, cy: 2.4, name: 'Мастерская', wall: 'paint-graphite', floor: 'tile-marble' }
      );
      b.opening(wGate, 'sliding', 0.5, 2.8, { height: 2.3 });
      b.opening(wi, 'door', 0.5, 0.9, { swing: 1 });
      b.item('car', 3.1, 2.4, 0, 'loft');
      b.item('workbench', 8.0, 0.65, 0, 'loft');
      b.item('rack', 8.0, 4.3, Math.PI, 'loft');
      return b.build(3.0);
    }
  },
  {
    id: 'blank',
    name: 'Чистый лист',
    meta: 'Нарисовать с нуля',
    create: () => ({
      ceilingH: 2.7,
      lightPreset: 'day',
      nodes: [],
      walls: [],
      openings: [],
      items: [],
      roomMeta: {}
    })
  }
];

export class EditorStore {
  constructor(onChange) {
    this.onChange = onChange;
    this.undoStack = [];
    this.redoStack = [];
    this.selection = null; // { type: 'wall'|'node'|'opening'|'item'|'room', id: string }

    const saved = this._loadLocal();
    this.data = saved || TEMPLATES[0].create();
    this.rooms = [];
    this._recomputeRooms();
  }

  _loadLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.walls)) {
        return parsed;
      }
    } catch {}
    return null;
  }

  _saveLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {}
  }

  _snapshot() {
    return JSON.stringify(this.data);
  }

  pushHistory() {
    this.undoStack.push(this._snapshot());
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.redoStack = [];
  }

  undo() {
    if (!this.undoStack.length) return false;
    this.redoStack.push(this._snapshot());
    this.data = JSON.parse(this.undoStack.pop());
    this.selection = null;
    this._commit(false);
    return true;
  }

  redo() {
    if (!this.redoStack.length) return false;
    this.undoStack.push(this._snapshot());
    this.data = JSON.parse(this.redoStack.pop());
    this.selection = null;
    this._commit(false);
    return true;
  }

  _recomputeRooms() {
    const rawRooms = extractRooms(this.data.nodes, this.data.walls);
    const meta = this.data.roomMeta || {};
    let idx = 1;
    this.rooms = rawRooms.map(r => {
      let m = meta[r.key];
      if (!m) {
        m = { name: `Комната ${idx}`, wall: 'paint-warm-white', floor: 'laminate-light' };
        meta[r.key] = m;
      }
      idx++;
      return { ...r, name: m.name, wall: m.wall, floor: m.floor };
    });
    this.data.roomMeta = meta;
  }

  _commit(save = true) {
    this._recomputeRooms();
    if (save) this._saveLocal();
    this.onChange();
  }

  setSelection(sel) {
    this.selection = sel;
    this.onChange();
  }

  loadTemplate(templateId) {
    const tpl = TEMPLATES.find(t => t.id === templateId) || TEMPLATES[0];
    this.pushHistory();
    this.data = tpl.create();
    this.selection = null;
    this._commit();
  }

  setCeilingH(h) {
    this.pushHistory();
    this.data.ceilingH = Math.max(2.1, Math.min(4.5, round2(h)));
    this._commit();
  }

  setLightPreset(preset) {
    this.data.lightPreset = preset;
    this._commit();
  }

  /**
   * Находит существующий узел рядом с (x,y), либо разбивает стену, если точка на стене,
   * либо создаёт новый узел.
   */
  _ensureNode(x, y, snapRadius = 0.24) {
    const sx = round2(snap(x, 0.1));
    const sy = round2(snap(y, 0.1));

    // 1. Ближайший существующий узел
    let nearest = null, bestD = snapRadius;
    for (const n of this.data.nodes) {
      const d = dist(sx, sy, n.x, n.y);
      if (d < bestD) { bestD = d; nearest = n; }
    }
    if (nearest) return nearest.id;

    // 2. Попадание на середину существующей стены -> разбить стену на две
    const nodeMap = new Map(this.data.nodes.map(n => [n.id, n]));
    for (const w of [...this.data.walls]) {
      const ep = getWallEndpoints(w, nodeMap);
      if (!ep) continue;
      const proj = distToSegment(sx, sy, ep.a.x, ep.a.y, ep.b.x, ep.b.y);
      if (proj.dist < 0.18 && proj.t > 0.06 && proj.t < 0.94) {
        const midId = uid('n');
        this.data.nodes.push({ id: midId, x: round2(proj.x), y: round2(proj.y) });
        const w1Id = w.id;
        const w2Id = uid('w');
        const oldB = w.b;
        w.b = midId;
        this.data.walls.push({ id: w2Id, a: midId, b: oldB, thickness: w.thickness });
        // Перераспределяем проёмы стены
        for (const op of this.data.openings) {
          if (op.wallId !== w1Id) continue;
          if (op.t <= proj.t) {
            op.t = Math.max(0.08, Math.min(0.92, op.t / proj.t));
          } else {
            op.wallId = w2Id;
            op.t = Math.max(0.08, Math.min(0.92, (op.t - proj.t) / (1 - proj.t)));
          }
        }
        return midId;
      }
    }

    // 3. Новый узел
    const id = uid('n');
    this.data.nodes.push({ id, x: sx, y: sy });
    return id;
  }

  addWall(x1, y1, x2, y2, thickness = 0.14) {
    if (dist(x1, y1, x2, y2) < 0.25) return null;
    this.pushHistory();
    const a = this._ensureNode(x1, y1);
    const b = this._ensureNode(x2, y2);
    if (a === b) return null;
    const dup = this.data.walls.find(w => (w.a === a && w.b === b) || (w.a === b && w.b === a));
    if (dup) {
      this.selection = { type: 'wall', id: dup.id };
      this._commit();
      return dup.id;
    }
    const id = uid('w');
    this.data.walls.push({ id, a, b, thickness });
    this.selection = { type: 'wall', id };
    this._commit();
    return id;
  }

  moveNode(nodeId, x, y, recordHistory = false) {
    const n = this.data.nodes.find(item => item.id === nodeId);
    if (!n) return;
    if (recordHistory) this.pushHistory();
    n.x = round2(snap(x, 0.1));
    n.y = round2(snap(y, 0.1));
    this._commit();
  }

  moveWall(wallId, dx, dy) {
    const w = this.data.walls.find(item => item.id === wallId);
    if (!w) return;
    const na = this.data.nodes.find(n => n.id === w.a);
    const nb = this.data.nodes.find(n => n.id === w.b);
    if (!na || !nb) return;
    na.x = round2(na.x + dx);
    na.y = round2(na.y + dy);
    nb.x = round2(nb.x + dx);
    nb.y = round2(nb.y + dy);
    this._commit();
  }

  setWallLength(wallId, newLen) {
    const len = Math.max(0.4, Math.min(25, +newLen));
    const w = this.data.walls.find(item => item.id === wallId);
    if (!w) return;
    const na = this.data.nodes.find(n => n.id === w.a);
    const nb = this.data.nodes.find(n => n.id === w.b);
    if (!na || !nb) return;
    const cur = dist(na.x, na.y, nb.x, nb.y);
    if (cur < 0.01) return;
    this.pushHistory();
    const ux = (nb.x - na.x) / cur;
    const uy = (nb.y - na.y) / cur;
    nb.x = round2(na.x + ux * len);
    nb.y = round2(na.y + uy * len);
    this._commit();
  }

  setWallThickness(wallId, thickness) {
    const w = this.data.walls.find(item => item.id === wallId);
    if (!w) return;
    this.pushHistory();
    w.thickness = Math.max(0.08, Math.min(0.4, +thickness));
    this._commit();
  }

  deleteWall(wallId) {
    this.pushHistory();
    this.data.walls = this.data.walls.filter(w => w.id !== wallId);
    this.data.openings = this.data.openings.filter(o => o.wallId !== wallId);
    this._cleanupOrphanNodes();
    if (this.selection?.id === wallId) this.selection = null;
    this._commit();
  }

  _cleanupOrphanNodes() {
    const used = new Set();
    for (const w of this.data.walls) { used.add(w.a); used.add(w.b); }
    this.data.nodes = this.data.nodes.filter(n => used.has(n.id));
  }

  addOpening(wallId, type = 'door', t = 0.5) {
    const w = this.data.walls.find(item => item.id === wallId);
    if (!w) return null;
    this.pushHistory();
    const isWin = type === 'window';
    const id = uid('op');
    this.data.openings.push({
      id,
      wallId,
      type,
      t: Math.max(0.12, Math.min(0.88, round2(t))),
      width: isWin ? 1.4 : (type === 'sliding' ? 1.3 : 0.9),
      height: isWin ? 1.35 : 2.1,
      sillHeight: isWin ? 0.85 : 0,
      swing: 1,
      flip: 1
    });
    this.selection = { type: 'opening', id };
    this._commit();
    return id;
  }

  updateOpening(id, patch, recordHistory = true) {
    const op = this.data.openings.find(o => o.id === id);
    if (!op) return;
    if (recordHistory) this.pushHistory();
    Object.assign(op, patch);
    if (op.type === 'window' && op.sillHeight === 0) op.sillHeight = 0.85;
    if (op.type !== 'window') op.sillHeight = 0;
    this._commit();
  }

  deleteOpening(id) {
    this.pushHistory();
    this.data.openings = this.data.openings.filter(o => o.id !== id);
    if (this.selection?.id === id) this.selection = null;
    this._commit();
  }

  addItem(catalogId, x, y, style = 'modern') {
    const def = getCatalogItem(catalogId);
    this.pushHistory();
    const pt = clampPointToRooms(x, y, this.rooms, Math.min(def.w, def.d) * 0.35);
    const id = uid('it');
    this.data.items.push({
      id,
      catalogId: def.id,
      name: def.name,
      category: def.cat,
      x: round2(pt.x),
      y: round2(pt.y),
      w: def.w,
      d: def.d,
      h: def.h,
      rot: 0,
      style
    });
    this.selection = { type: 'item', id };
    this._commit();
    return id;
  }

  moveItem(id, x, y) {
    const it = this.data.items.find(i => i.id === id);
    if (!it) return;
    const pt = clampPointToRooms(snap(x, 0.05), snap(y, 0.05), this.rooms, Math.min(it.w, it.d) * 0.35);
    it.x = round2(pt.x);
    it.y = round2(pt.y);
    this._commit();
  }

  updateItem(id, patch, recordHistory = true) {
    const it = this.data.items.find(i => i.id === id);
    if (!it) return;
    if (recordHistory) this.pushHistory();
    Object.assign(it, patch);
    this._commit();
  }

  duplicateItem(id) {
    const it = this.data.items.find(i => i.id === id);
    if (!it) return null;
    this.pushHistory();
    const nid = uid('it');
    const pt = clampPointToRooms(it.x + 0.4, it.y + 0.4, this.rooms, 0.2);
    this.data.items.push({ ...it, id: nid, x: round2(pt.x), y: round2(pt.y) });
    this.selection = { type: 'item', id: nid };
    this._commit();
    return nid;
  }

  deleteItem(id) {
    this.pushHistory();
    this.data.items = this.data.items.filter(i => i.id !== id);
    if (this.selection?.id === id) this.selection = null;
    this._commit();
  }

  moveRoom(roomKey, dx, dy) {
    const room = this.rooms.find(r => r.key === roomKey);
    if (!room) return;
    const ids = new Set(room.nodeIds);
    for (const n of this.data.nodes) {
      if (ids.has(n.id)) {
        n.x = round2(n.x + dx);
        n.y = round2(n.y + dy);
      }
    }
    this._commit();
  }

  deleteRoom(roomKey) {
    const room = this.rooms.find(r => r.key === roomKey);
    if (!room) return;
    this.pushHistory();
    // Удаляем стены, принадлежащие только этой комнате (внешние стены этой комнаты)
    const wallUsage = new Map();
    for (const r of this.rooms) {
      for (const wid of r.wallIds) wallUsage.set(wid, (wallUsage.get(wid) || 0) + 1);
    }
    const toRemove = new Set(room.wallIds.filter(wid => (wallUsage.get(wid) || 0) <= 1));
    if (toRemove.size === 0) {
      // Если комната окружена со всех сторон — удаляем первую её стену
      toRemove.add(room.wallIds[0]);
    }
    this.data.walls = this.data.walls.filter(w => !toRemove.has(w.id));
    this.data.openings = this.data.openings.filter(o => !toRemove.has(o.wallId));
    this._cleanupOrphanNodes();
    this.selection = null;
    this._commit();
  }

  updateRoomMeta(roomKey, patch) {
    this.pushHistory();
    if (!this.data.roomMeta[roomKey]) {
      this.data.roomMeta[roomKey] = { name: 'Комната', wall: 'paint-warm-white', floor: 'laminate-light' };
    }
    Object.assign(this.data.roomMeta[roomKey], patch);
    this._commit();
  }

  applyRoomFinishToAll(roomKey) {
    const src = this.data.roomMeta[roomKey];
    if (!src) return;
    this.pushHistory();
    for (const r of this.rooms) {
      if (!this.data.roomMeta[r.key]) this.data.roomMeta[r.key] = { name: r.name };
      this.data.roomMeta[r.key].wall = src.wall;
      this.data.roomMeta[r.key].floor = src.floor;
    }
    this._commit();
  }

  deleteSelected() {
    if (!this.selection) return false;
    const { type, id } = this.selection;
    if (type === 'wall') { this.deleteWall(id); return true; }
    if (type === 'opening') { this.deleteOpening(id); return true; }
    if (type === 'item') { this.deleteItem(id); return true; }
    if (type === 'room') { this.deleteRoom(id); return true; }
    return false;
  }
}
