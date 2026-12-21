export const OBJECT_TYPES = [
  { id: 'apartment', name: 'Квартира' },
  { id: 'house', name: 'Дом' },
  { id: 'commercial', name: 'Коммерция' },
  { id: 'garage', name: 'Гараж' }
];

export const ROOM_TYPE_NAMES = {
  living: 'Гостиная',
  bedroom: 'Спальня',
  kitchen: 'Кухня',
  bath: 'Санузел',
  hall: 'Прихожая',
  office: 'Кабинет',
  reception: 'Ресепшн',
  openspace: 'Опенспейс',
  meeting: 'Переговорная',
  shop: 'Торговый зал',
  garage: 'Гаражный бокс',
  workshop: 'Мастерская',
  storage: 'Кладовая'
};

export function getRoomPolygon(room) {
  const { x, z, w, d, shape } = room;
  if (shape === 'L') {
    const cutW = Math.min(Math.max(room.cutW ?? w * 0.42, 0.8), w - 1.2);
    const cutD = Math.min(Math.max(room.cutD ?? d * 0.42, 0.8), d - 1.2);
    const w2 = +(w - cutW).toFixed(2);
    const d1 = +(d - cutD).toFixed(2);
    return [
      [x, z],
      [x + w, z],
      [x + w, z + d1],
      [x + w2, z + d1],
      [x + w2, z + d],
      [x, z + d]
    ];
  }
  return [
    [x, z],
    [x + w, z],
    [x + w, z + d],
    [x, z + d]
  ];
}

export function getRoomDimensions(room) {
  const w = +room.w;
  const d = +room.d;
  const h = +(room.ceilingH ?? 2.7);
  if (room.shape === 'L') {
    const cutW = Math.min(Math.max(room.cutW ?? w * 0.42, 0.8), w - 1.2);
    const cutD = Math.min(Math.max(room.cutD ?? d * 0.42, 0.8), d - 1.2);
    const d1 = +(d - cutD).toFixed(2);
    const w2 = +(w - cutW).toFixed(2);
    const d2 = +cutD.toFixed(2);
    const area1 = w * d1;
    const area2 = w2 * d2;
    const floorArea = +(area1 + area2).toFixed(1);
    const perimeter = 2 * (w + d);
    const partLen = room.partition ? Math.max(1.2, Math.min(w2, d1) * 0.72) : 0;
    const wallArea = +(perimeter * h + (room.partition ? 2 * partLen * h : 0)).toFixed(1);
    return {
      w, d, h,
      d1, w2, d2, cutW, cutD,
      area1: +area1.toFixed(1),
      area2: +area2.toFixed(1),
      floorArea,
      wallArea,
      perimeter: +perimeter.toFixed(1)
    };
  }
  const floorArea = +(w * d).toFixed(1);
  const perimeter = 2 * (w + d);
  const partLen = room.partition ? Math.max(1.2, Math.min(w, d) * 0.75) : 0;
  const wallArea = +(perimeter * h + (room.partition ? 2 * partLen * h : 0)).toFixed(1);
  return {
    w, d, h,
    floorArea,
    wallArea,
    perimeter: +perimeter.toFixed(1)
  };
}

export function getTotalMetrics(rooms) {
  let floorArea = 0;
  let wallArea = 0;
  for (const r of rooms) {
    const m = getRoomDimensions(r);
    floorArea += m.floorArea;
    wallArea += m.wallArea;
  }
  return {
    count: rooms.length,
    floorArea: +floorArea.toFixed(1),
    wallArea: +wallArea.toFixed(1)
  };
}

function mk(id, name, type, x, z, w, d, opts = {}) {
  return {
    id,
    name,
    type,
    x,
    z,
    w,
    d,
    ceilingH: opts.ceilingH ?? 2.7,
    shape: opts.shape ?? 'rect',
    cutW: opts.cutW ?? +(w * 0.42).toFixed(2),
    cutD: opts.cutD ?? +(d * 0.42).toFixed(2),
    partition: !!opts.partition,
    wall: opts.wall ?? (type === 'bath' ? 'paint-warm-gray' : 'paint-warm-white'),
    floor: opts.floor ?? (type === 'bath' || type === 'hall' || type === 'garage' ? 'tile-marble' : 'laminate-light'),
    furniture: opts.furniture ?? 'modern'
  };
}

export const PRESETS = {
  apartment: [
    {
      id: 'apt-studio',
      name: 'Студия',
      meta: '3 помещения · ~30 м²',
      rooms: () => [
        mk('r1', 'Гостиная-студия', 'living', 0, 0, 5.2, 4.2, { partition: true, wall: 'paint-sand', floor: 'laminate-light' }),
        mk('r2', 'Прихожая', 'hall', 0, 4.2, 2.6, 2.0, { wall: 'paint-warm-white', floor: 'tile-marble' }),
        mk('r3', 'Санузел', 'bath', 2.6, 4.2, 2.6, 2.0, { wall: 'paint-warm-gray', floor: 'tile-marble' })
      ]
    },
    {
      id: 'apt-1k',
      name: '1-комнатная',
      meta: '4 помещения · ~41 м²',
      rooms: () => [
        mk('r1', 'Гостиная', 'living', 0, 0, 4.8, 4.0, { wall: 'paint-sand', floor: 'laminate-light' }),
        mk('r2', 'Кухня', 'kitchen', 4.8, 0, 3.2, 3.6, { wall: 'paint-warm-white', floor: 'tile-marble' }),
        mk('r3', 'Прихожая', 'hall', 0, 4.0, 4.8, 1.8, { wall: 'paint-warm-white', floor: 'tile-marble' }),
        mk('r4', 'Санузел', 'bath', 4.8, 3.6, 3.2, 2.2, { wall: 'paint-warm-gray', floor: 'tile-marble' })
      ]
    },
    {
      id: 'apt-2k',
      name: '2-комнатная',
      meta: '5 помещений · ~68 м²',
      rooms: () => [
        mk('r1', 'Гостиная', 'living', 0, 0, 5.2, 4.2, { wall: 'paper-botanical', floor: 'parquet-herringbone' }),
        mk('r2', 'Кухня', 'kitchen', 5.2, 0, 3.6, 4.2, { wall: 'paint-warm-white', floor: 'tile-marble' }),
        mk('r3', 'Спальня', 'bedroom', 0, 4.2, 4.2, 3.6, { wall: 'paint-sand', floor: 'laminate-light' }),
        mk('r4', 'Прихожая', 'hall', 4.2, 4.2, 2.4, 3.6, { wall: 'paint-warm-white', floor: 'tile-marble' }),
        mk('r5', 'Санузел', 'bath', 6.6, 4.2, 2.2, 3.6, { wall: 'paint-warm-gray', floor: 'tile-marble' })
      ]
    },
    {
      id: 'apt-3k',
      name: '3-комнатная',
      meta: '6 помещений · ~78 м²',
      rooms: () => [
        mk('r1', 'Гостиная', 'living', 0, 0, 5.4, 4.2, { wall: 'paint-sand', floor: 'parquet-herringbone' }),
        mk('r2', 'Кухня', 'kitchen', 5.4, 0, 3.8, 4.2, { wall: 'paint-warm-white', floor: 'tile-marble' }),
        mk('r3', 'Спальня', 'bedroom', 0, 4.2, 4.0, 3.8, { wall: 'paint-sage', floor: 'laminate-light' }),
        mk('r4', 'Кабинет / детская', 'office', 4.0, 4.2, 3.2, 3.8, { wall: 'paint-warm-white', floor: 'laminate-light' }),
        mk('r5', 'Прихожая', 'hall', 7.2, 4.2, 2.0, 3.8, { wall: 'paint-warm-white', floor: 'tile-marble' }),
        mk('r6', 'Санузел', 'bath', 9.2, 0, 2.4, 4.2, { wall: 'paint-warm-gray', floor: 'tile-marble' })
      ]
    },
    {
      id: 'apt-4k',
      name: '4-комнатная',
      meta: '7 помещений · ~96 м²',
      rooms: () => [
        mk('r1', 'Гостиная', 'living', 0, 0, 5.4, 4.2, { wall: 'paper-artdeco', floor: 'parquet-herringbone' }),
        mk('r2', 'Кухня', 'kitchen', 5.4, 0, 4.0, 4.2, { wall: 'paint-warm-white', floor: 'tile-marble' }),
        mk('r3', 'Спальня 1', 'bedroom', 9.4, 0, 3.8, 4.2, { wall: 'paint-sand', floor: 'laminate-light' }),
        mk('r4', 'Спальня 2', 'bedroom', 0, 4.2, 4.0, 3.8, { wall: 'paint-sage', floor: 'laminate-light' }),
        mk('r5', 'Кабинет', 'office', 4.0, 4.2, 3.4, 3.8, { wall: 'paint-warm-gray', floor: 'laminate-dark' }),
        mk('r6', 'Холл', 'hall', 7.4, 4.2, 3.2, 3.8, { wall: 'paint-warm-white', floor: 'tile-marble' }),
        mk('r7', 'Санузел', 'bath', 10.6, 4.2, 2.6, 3.8, { wall: 'paint-warm-gray', floor: 'tile-marble' })
      ]
    }
  ],
  house: [
    {
      id: 'house-5',
      name: 'Дом 5 комнат',
      meta: '1 этаж · 6 помещений · ~112 м²',
      rooms: () => [
        mk('h1', 'Кухня-гостиная', 'living', 0, 0, 6.4, 4.8, { partition: true, wall: 'paint-sand', floor: 'parquet-herringbone', ceilingH: 3.0 }),
        mk('h2', 'Кухонная зона', 'kitchen', 6.4, 0, 4.0, 4.8, { wall: 'paint-warm-white', floor: 'tile-marble', ceilingH: 3.0 }),
        mk('h3', 'Спальня 1', 'bedroom', 10.4, 0, 4.0, 4.8, { wall: 'paint-sage', floor: 'laminate-light', ceilingH: 3.0 }),
        mk('h4', 'Спальня 2', 'bedroom', 0, 4.8, 4.4, 4.0, { wall: 'paper-stripes', floor: 'laminate-light', ceilingH: 3.0 }),
        mk('h5', 'Кабинет / гостевая', 'office', 4.4, 4.8, 3.8, 4.0, { wall: 'paint-warm-gray', floor: 'laminate-dark', ceilingH: 3.0 }),
        mk('h6', 'Холл и санузел', 'bath', 8.2, 4.8, 3.2, 4.0, { wall: 'paint-warm-white', floor: 'tile-marble', ceilingH: 3.0 })
      ]
    },
    {
      id: 'house-6',
      name: 'Дом 6+ комнат',
      meta: '1 этаж · 7 помещений · ~122 м²',
      rooms: () => [
        mk('h1', 'Гостиная', 'living', 0, 0, 5.8, 4.8, { wall: 'paper-botanical', floor: 'parquet-herringbone', ceilingH: 3.0 }),
        mk('h2', 'Кухня-столовая', 'kitchen', 5.8, 0, 4.4, 4.8, { wall: 'paint-warm-white', floor: 'tile-marble', ceilingH: 3.0 }),
        mk('h3', 'Мастер-спальня', 'bedroom', 10.2, 0, 4.4, 4.8, { wall: 'paint-sand', floor: 'laminate-light', ceilingH: 3.0 }),
        mk('h4', 'Спальня 2', 'bedroom', 0, 4.8, 4.2, 4.0, { wall: 'paint-sage', floor: 'laminate-light', ceilingH: 3.0 }),
        mk('h5', 'Спальня 3', 'bedroom', 4.2, 4.8, 3.8, 4.0, { wall: 'paper-stripes', floor: 'laminate-light', ceilingH: 3.0 }),
        mk('h6', 'Кабинет', 'office', 8.0, 4.8, 3.4, 4.0, { shape: 'L', cutW: 1.2, cutD: 1.4, wall: 'paint-graphite', floor: 'laminate-dark', furniture: 'loft', ceilingH: 3.0 }),
        mk('h7', 'Санузел', 'bath', 11.4, 4.8, 3.2, 2.4, { wall: 'paint-warm-gray', floor: 'tile-marble', ceilingH: 3.0 })
      ]
    }
  ],
  commercial: [
    {
      id: 'comm-office',
      name: 'Офис',
      meta: '5 помещений · ~86 м²',
      rooms: () => [
        mk('c1', 'Опенспейс', 'openspace', 0, 0, 6.0, 4.6, { partition: true, wall: 'paint-warm-white', floor: 'laminate-light', ceilingH: 3.1 }),
        mk('c2', 'Переговорная', 'meeting', 6.0, 0, 4.2, 4.6, { wall: 'paint-graphite', floor: 'laminate-dark', furniture: 'loft', ceilingH: 3.1 }),
        mk('c3', 'Ресепшн', 'reception', 0, 4.6, 4.2, 3.4, { wall: 'paint-sand', floor: 'tile-marble', ceilingH: 3.1 }),
        mk('c4', 'Кабинет руководителя', 'office', 4.2, 4.6, 3.8, 3.4, { wall: 'paint-navy', floor: 'parquet-herringbone', furniture: 'loft', ceilingH: 3.1 }),
        mk('c5', 'Санузел', 'bath', 8.0, 4.6, 2.2, 3.4, { wall: 'paint-warm-gray', floor: 'tile-marble', ceilingH: 3.1 })
      ]
    },
    {
      id: 'comm-shop',
      name: 'Магазин / салон',
      meta: '4 помещения · ~68 м²',
      rooms: () => [
        mk('s1', 'Торговый зал', 'shop', 0, 0, 6.6, 4.8, { shape: 'L', cutW: 2.0, cutD: 1.6, wall: 'paint-warm-white', floor: 'tile-marble', ceilingH: 3.2 }),
        mk('s2', 'Зона ресепшн', 'reception', 6.6, 0, 3.4, 4.8, { wall: 'paint-sand', floor: 'tile-marble', ceilingH: 3.2 }),
        mk('s3', 'Подсобка / склад', 'storage', 0, 4.8, 5.2, 2.8, { wall: 'paint-warm-gray', floor: 'tile-marble', ceilingH: 3.2 }),
        mk('s4', 'Санузел', 'bath', 5.2, 4.8, 2.6, 2.8, { wall: 'paint-warm-gray', floor: 'tile-marble', ceilingH: 3.2 })
      ]
    }
  ],
  garage: [
    {
      id: 'gar-1',
      name: 'Гараж на 1 авто + мастерская',
      meta: '3 помещения · ~46 м²',
      rooms: () => [
        mk('g1', 'Гаражный бокс', 'garage', 0, 0, 6.2, 4.4, { wall: 'paint-warm-gray', floor: 'tile-marble', furniture: 'loft', ceilingH: 3.0 }),
        mk('g2', 'Мастерская', 'workshop', 6.2, 0, 3.4, 4.4, { partition: false, wall: 'paint-graphite', floor: 'tile-marble', furniture: 'loft', ceilingH: 3.0 }),
        mk('g3', 'Кладовая', 'storage', 0, 4.4, 3.2, 2.2, { wall: 'paint-warm-white', floor: 'tile-marble', furniture: 'loft', ceilingH: 3.0 })
      ]
    },
    {
      id: 'gar-2',
      name: 'Гараж на 2 авто + хозблок',
      meta: '3 помещения · ~68 м²',
      rooms: () => [
        mk('g1', 'Двойной бокс', 'garage', 0, 0, 7.2, 6.2, { partition: true, wall: 'paint-warm-gray', floor: 'tile-marble', furniture: 'loft', ceilingH: 3.2 }),
        mk('g2', 'Мастерская', 'workshop', 7.2, 0, 3.6, 3.8, { wall: 'paint-graphite', floor: 'tile-marble', furniture: 'loft', ceilingH: 3.2 }),
        mk('g3', 'Хозблок', 'storage', 7.2, 3.8, 3.6, 2.4, { wall: 'paint-warm-white', floor: 'tile-marble', furniture: 'loft', ceilingH: 3.2 })
      ]
    }
  ]
};

const EPS = 0.01;

function boxesOverlap(a, b) {
  return (
    a.x < b.x + b.w - EPS &&
    a.x + a.w > b.x + EPS &&
    a.z < b.z + b.d - EPS &&
    a.z + a.d > b.z + EPS
  );
}

/**
 * Сдвигает соседние комнаты при увеличении размеров изменённой комнаты,
 * чтобы никогда не было пересечений и наложений стен.
 */
export function resolveOverlaps(rooms, anchorId) {
  for (let iter = 0; iter < 16; iter++) {
    let moved = false;
    for (let i = 0; i < rooms.length; i++) {
      for (let j = i + 1; j < rooms.length; j++) {
        const a = rooms[i];
        const b = rooms[j];
        if (!boxesOverlap(a, b)) continue;
        // Определяем, кого двигать (якорь остаётся на месте)
        const mover = b.id === anchorId ? a : b;
        const fixed = mover === a ? b : a;
        const pushRight = (fixed.x + fixed.w) - mover.x;
        const pushLeft = (mover.x + mover.w) - fixed.x;
        const pushDown = (fixed.z + fixed.d) - mover.z;
        const pushUp = (mover.z + mover.d) - fixed.z;
        const minPush = Math.min(pushRight, pushLeft, pushDown, pushUp);
        if (minPush === pushRight) mover.x = +(fixed.x + fixed.w).toFixed(2);
        else if (minPush === pushDown) mover.z = +(fixed.z + fixed.d).toFixed(2);
        else if (minPush === pushLeft) mover.x = +(fixed.x - mover.w).toFixed(2);
        else mover.z = +(fixed.z - mover.d).toFixed(2);
        moved = true;
      }
    }
    if (!moved) break;
  }
}

/**
 * Находит свободное место впритык к существующим комнатам для новой комнаты.
 */
export function findFreeSlot(rooms, w, d) {
  if (!rooms.length) return { x: 0, z: 0 };
  const candidates = [];
  for (const r of rooms) {
    candidates.push({ x: +(r.x + r.w).toFixed(2), z: r.z });
    candidates.push({ x: r.x, z: +(r.z + r.d).toFixed(2) });
    candidates.push({ x: +(r.x - w).toFixed(2), z: r.z });
    candidates.push({ x: r.x, z: +(r.z - d).toFixed(2) });
  }
  // Сортируем по близости к центру тяжести плана
  let cx = 0, cz = 0;
  for (const r of rooms) { cx += r.x + r.w / 2; cz += r.z + r.d / 2; }
  cx /= rooms.length; cz /= rooms.length;
  candidates.sort((a, b) => {
    const da = Math.hypot(a.x + w / 2 - cx, a.z + d / 2 - cz);
    const db = Math.hypot(b.x + w / 2 - cx, b.z + d / 2 - cz);
    return da - db;
  });
  for (const c of candidates) {
    const test = { x: c.x, z: c.z, w, d };
    if (!rooms.some(r => boxesOverlap(test, r))) return c;
  }
  const maxX = Math.max(...rooms.map(r => r.x + r.w));
  return { x: +maxX.toFixed(2), z: 0 };
}
