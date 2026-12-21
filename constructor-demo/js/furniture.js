import * as THREE from '../vendor/three.module.min.js';

function getPalette(style) {
  if (style === 'loft') {
    return {
      wood: 0x4A372B,
      woodAlt: 0x352820,
      fabric: 0x3E434D,
      fabricAccent: 0x8F4B2B,
      metal: 0x22252B,
      ceramic: 0xEAECEF,
      rug: 0x5A5D66,
      leaf: 0x3F6143,
      screen: 0x15181F,
      glass: 0x8CA6B8
    };
  }
  return {
    wood: 0xD2B48C,
    woodAlt: 0xE7D7C1,
    fabric: 0xE8E2D9,
    fabricAccent: 0xB4532A,
    metal: 0xB8B2A6,
    ceramic: 0xF7F6F2,
    rug: 0xDDD5C7,
    leaf: 0x4D7A52,
    screen: 0x1C2029,
    glass: 0xB7D2E0
  };
}

function makeMats(style) {
  const p = getPalette(style);
  return {
    wood: new THREE.MeshStandardMaterial({ color: p.wood, roughness: 0.65, metalness: 0.05 }),
    woodAlt: new THREE.MeshStandardMaterial({ color: p.woodAlt, roughness: 0.7, metalness: 0.04 }),
    fabric: new THREE.MeshStandardMaterial({ color: p.fabric, roughness: 0.9, metalness: 0.0 }),
    accent: new THREE.MeshStandardMaterial({ color: p.fabricAccent, roughness: 0.85, metalness: 0.0 }),
    metal: new THREE.MeshStandardMaterial({ color: p.metal, roughness: 0.35, metalness: 0.6 }),
    ceramic: new THREE.MeshStandardMaterial({ color: p.ceramic, roughness: 0.25, metalness: 0.08 }),
    rug: new THREE.MeshStandardMaterial({ color: p.rug, roughness: 0.95, metalness: 0.0 }),
    leaf: new THREE.MeshStandardMaterial({ color: p.leaf, roughness: 0.8, metalness: 0.0 }),
    screen: new THREE.MeshStandardMaterial({ color: p.screen, roughness: 0.2, metalness: 0.3 }),
    glass: new THREE.MeshStandardMaterial({ color: p.glass, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.55 })
  };
}

function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 14) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function addPlant(g, mats, x, z) {
  g.add(cyl(0.16, 0.12, 0.32, mats.ceramic, x, 0, z));
  g.add(cyl(0.03, 0.03, 0.35, mats.wood, x, 0.3, z));
  const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.24, 0), mats.leaf);
  crown.position.set(x, 0.72, z);
  crown.castShadow = true;
  g.add(crown);
}

function buildLiving(mats) {
  const g = new THREE.Group();
  // Ковёр ровно на полу
  g.add(box(2.5, 0.015, 1.8, mats.rug, 0, 0, 0.15));
  // Диван (задняя часть z = -0.75)
  g.add(box(2.1, 0.14, 0.85, mats.wood, 0, 0, -0.75));
  g.add(box(2.04, 0.26, 0.8, mats.fabric, 0, 0.14, -0.73));
  g.add(box(2.1, 0.48, 0.18, mats.fabric, 0, 0.34, -1.06));
  g.add(box(0.16, 0.42, 0.84, mats.fabric, -0.97, 0.14, -0.74));
  g.add(box(0.16, 0.42, 0.84, mats.fabric, 0.97, 0.14, -0.74));
  // Подушки
  g.add(box(0.36, 0.26, 0.12, mats.accent, -0.62, 0.4, -0.9));
  g.add(box(0.36, 0.26, 0.12, mats.accent, 0.62, 0.4, -0.9));
  // Журнальный столик
  g.add(box(1.0, 0.05, 0.56, mats.wood, 0, 0.34, 0.18));
  for (const [lx, lz] of [[-0.42, -0.2], [0.42, -0.2], [-0.42, 0.2], [0.42, 0.2]]) {
    g.add(cyl(0.02, 0.02, 0.34, mats.metal, lx, 0, 0.18 + lz, 8));
  }
  // ТВ-тумба и телевизор спереди (z = 1.05)
  g.add(box(1.7, 0.42, 0.38, mats.woodAlt, 0, 0, 1.05));
  g.add(box(1.25, 0.72, 0.05, mats.screen, 0, 0.56, 1.12));
  g.add(box(0.28, 0.14, 0.08, mats.metal, 0, 0.42, 1.12));
  // Торшер и растение
  g.add(cyl(0.16, 0.16, 0.03, mats.metal, -1.3, 0, -0.82));
  g.add(cyl(0.018, 0.018, 1.45, mats.metal, -1.3, 0.03, -0.82));
  g.add(cyl(0.14, 0.2, 0.24, mats.accent, -1.3, 1.38, -0.82));
  addPlant(g, mats, 1.28, -0.82);
  return { group: g, idealW: 3.1, idealD: 2.7 };
}

function buildBedroom(mats) {
  const g = new THREE.Group();
  g.add(box(2.3, 0.015, 2.0, mats.rug, 0, 0, 0.1));
  // Кровать
  g.add(box(1.86, 0.22, 2.05, mats.wood, 0, 0, -0.05));
  g.add(box(1.76, 0.22, 1.94, mats.ceramic, 0, 0.22, -0.03));
  g.add(box(1.78, 0.09, 1.32, mats.fabric, 0, 0.42, 0.28));
  g.add(box(1.9, 0.96, 0.12, mats.woodAlt, 0, 0, -1.04));
  // Подушки
  g.add(box(0.68, 0.14, 0.38, mats.accent, -0.44, 0.44, -0.74));
  g.add(box(0.68, 0.14, 0.38, mats.accent, 0.44, 0.44, -0.74));
  // Прикроватные тумбы + лампы
  for (const sx of [-1.22, 1.22]) {
    g.add(box(0.46, 0.44, 0.42, mats.woodAlt, sx, 0, -0.82));
    g.add(cyl(0.06, 0.08, 0.16, mats.metal, sx, 0.44, -0.82));
    g.add(cyl(0.1, 0.13, 0.16, mats.ceramic, sx, 0.58, -0.82));
  }
  // Шкаф сбоку
  g.add(box(0.55, 2.0, 1.5, mats.woodAlt, -1.45, 0, 0.35));
  return { group: g, idealW: 3.5, idealD: 2.5 };
}

function buildKitchen(mats) {
  const g = new THREE.Group();
  // Гарнитур вдоль задней стены
  g.add(box(2.3, 0.85, 0.6, mats.woodAlt, -0.35, 0, -0.85));
  g.add(box(2.34, 0.05, 0.64, mats.ceramic, -0.35, 0.85, -0.85));
  // Варочная панель и мойка
  g.add(box(0.56, 0.02, 0.48, mats.screen, -0.85, 0.9, -0.85));
  g.add(box(0.5, 0.02, 0.42, mats.metal, 0.25, 0.9, -0.85));
  g.add(cyl(0.015, 0.015, 0.24, mats.metal, 0.25, 0.91, -1.04));
  // Верхние шкафы
  g.add(box(2.25, 0.68, 0.34, mats.wood, -0.35, 1.48, -0.98));
  // Холодильник
  g.add(box(0.68, 1.98, 0.66, mats.metal, 1.18, 0, -0.82));
  // Обеденный стол + 4 стула
  g.add(box(1.3, 0.05, 0.8, mats.wood, 0, 0.72, 0.55));
  for (const [lx, lz] of [[-0.58, -0.34], [0.58, -0.34], [-0.58, 0.34], [0.58, 0.34]]) {
    g.add(box(0.05, 0.72, 0.05, mats.metal, lx, 0, 0.55 + lz));
  }
  for (const [cx, cz] of [[-0.36, 0.05], [0.36, 0.05], [-0.36, 1.05], [0.36, 1.05]]) {
    g.add(box(0.38, 0.05, 0.38, mats.fabric, cx, 0.43, cz));
    g.add(box(0.36, 0.43, 0.05, mats.metal, cx, 0, cz + (cz > 0.55 ? 0.16 : -0.16)));
    g.add(box(0.38, 0.36, 0.05, mats.fabric, cx, 0.48, cz + (cz > 0.55 ? 0.16 : -0.16)));
  }
  return { group: g, idealW: 3.1, idealD: 2.5 };
}

function buildBath(mats) {
  const g = new THREE.Group();
  // Встроенная ванна с экраном вдоль задней стены
  g.add(box(1.7, 0.56, 0.76, mats.ceramic, -0.1, 0, -0.58));
  g.add(box(1.52, 0.42, 0.58, mats.glass, -0.1, 0.16, -0.58));
  g.add(cyl(0.02, 0.02, 0.2, mats.metal, -0.82, 0.56, -0.58));
  // Тумба с раковиной и зеркалом
  g.add(box(0.8, 0.76, 0.48, mats.woodAlt, -0.45, 0, 0.52));
  g.add(box(0.62, 0.08, 0.38, mats.ceramic, -0.45, 0.76, 0.52));
  g.add(box(0.76, 0.7, 0.04, mats.glass, -0.45, 1.15, 0.74));
  // Унитаз
  g.add(box(0.38, 0.42, 0.54, mats.ceramic, 0.62, 0, 0.46));
  g.add(box(0.38, 0.38, 0.18, mats.ceramic, 0.62, 0.42, 0.64));
  return { group: g, idealW: 2.0, idealD: 1.9 };
}

function buildHall(mats) {
  const g = new THREE.Group();
  g.add(box(1.4, 2.0, 0.52, mats.woodAlt, -0.25, 0, -0.45));
  g.add(box(0.82, 0.44, 0.38, mats.fabric, 0.75, 0, -0.45));
  g.add(box(1.3, 0.015, 0.7, mats.rug, 0.1, 0, 0.35));
  return { group: g, idealW: 2.4, idealD: 1.6 };
}

function buildOffice(mats) {
  const g = new THREE.Group();
  g.add(box(1.5, 0.05, 0.74, mats.wood, -0.2, 0.72, -0.55));
  g.add(box(0.06, 0.72, 0.68, mats.metal, -0.88, 0, -0.55));
  g.add(box(0.46, 0.72, 0.68, mats.woodAlt, 0.32, 0, -0.55));
  // Монитор
  g.add(box(0.64, 0.38, 0.04, mats.screen, -0.25, 0.86, -0.72));
  g.add(box(0.14, 0.1, 0.1, mats.metal, -0.25, 0.77, -0.72));
  // Кресло
  g.add(box(0.5, 0.08, 0.5, mats.accent, -0.25, 0.44, 0.12));
  g.add(box(0.5, 0.5, 0.08, mats.accent, -0.25, 0.52, 0.34));
  g.add(cyl(0.04, 0.22, 0.44, mats.metal, -0.25, 0, 0.12));
  // Стеллаж
  g.add(box(0.4, 1.9, 1.2, mats.woodAlt, 1.1, 0, 0));
  addPlant(g, mats, -1.1, 0.55);
  return { group: g, idealW: 2.8, idealD: 2.0 };
}

function buildOpenspace(mats) {
  const g = new THREE.Group();
  for (const rowZ of [-0.75, 0.65]) {
    for (const colX of [-1.0, 0.9]) {
      g.add(box(1.4, 0.05, 0.7, mats.wood, colX, 0.72, rowZ));
      g.add(box(0.05, 0.72, 0.64, mats.metal, colX - 0.65, 0, rowZ));
      g.add(box(0.05, 0.72, 0.64, mats.metal, colX + 0.65, 0, rowZ));
      g.add(box(0.56, 0.34, 0.04, mats.screen, colX, 0.86, rowZ - 0.15));
      g.add(box(0.42, 0.44, 0.42, mats.accent, colX, 0, rowZ + 0.45));
    }
  }
  return { group: g, idealW: 3.8, idealD: 2.8 };
}

function buildMeeting(mats) {
  const g = new THREE.Group();
  g.add(box(2.4, 0.06, 1.1, mats.wood, 0, 0.72, 0));
  g.add(box(0.12, 0.72, 0.8, mats.metal, -0.85, 0, 0));
  g.add(box(0.12, 0.72, 0.8, mats.metal, 0.85, 0, 0));
  for (const sx of [-0.75, 0, 0.75]) {
    for (const sz of [-0.78, 0.78]) {
      g.add(box(0.42, 0.44, 0.42, mats.fabric, sx, 0, sz));
    }
  }
  return { group: g, idealW: 3.0, idealD: 2.2 };
}

function buildReception(mats) {
  const g = new THREE.Group();
  g.add(box(2.0, 1.05, 0.65, mats.woodAlt, 0, 0, -0.35));
  g.add(box(2.06, 0.06, 0.7, mats.accent, 0, 1.05, -0.35));
  g.add(box(1.3, 0.46, 0.64, mats.fabric, 0, 0, 0.75));
  addPlant(g, mats, 1.25, -0.35);
  return { group: g, idealW: 2.9, idealD: 2.1 };
}

function buildShop(mats) {
  const g = new THREE.Group();
  for (const sx of [-1.2, 0, 1.2]) {
    g.add(box(0.65, 1.35, 1.4, mats.woodAlt, sx, 0, -0.2));
    g.add(box(0.6, 0.04, 1.34, mats.accent, sx, 0.9, -0.2));
  }
  g.add(box(1.6, 0.95, 0.6, mats.wood, 0, 0, 1.05));
  return { group: g, idealW: 3.4, idealD: 2.8 };
}

function buildGarage(mats) {
  const g = new THREE.Group();
  // Стилизованный корпус авто (ровный low-poly силуэт строго на колёсах на полу)
  const car = new THREE.Group();
  car.add(box(3.4, 0.52, 1.65, mats.metal, 0, 0.24, 0));
  car.add(box(1.8, 0.48, 1.48, mats.glass, -0.15, 0.74, 0));
  for (const [wx, wz] of [[-1.05, -0.82], [-1.05, 0.82], [1.05, -0.82], [1.05, 0.82]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 14), mats.screen);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.28, wz);
    w.castShadow = true;
    car.add(w);
  }
  g.add(car);
  // Стеллаж вдоль задней стены
  g.add(box(2.2, 1.8, 0.45, mats.woodAlt, 0, 0, -1.42));
  return { group: g, idealW: 4.0, idealD: 3.4 };
}

function buildWorkshop(mats) {
  const g = new THREE.Group();
  // Верстак
  g.add(box(1.8, 0.88, 0.7, mats.wood, 0, 0, -0.65));
  g.add(box(1.84, 0.06, 0.74, mats.metal, 0, 0.88, -0.65));
  // Инструментальный шкаф
  g.add(box(0.9, 1.85, 0.45, mats.accent, -0.5, 0, 0.65));
  g.add(box(0.8, 1.85, 0.45, mats.metal, 0.55, 0, 0.65));
  return { group: g, idealW: 2.3, idealD: 2.0 };
}

function buildStorage(mats) {
  const g = new THREE.Group();
  g.add(box(1.6, 1.9, 0.48, mats.woodAlt, 0, 0, -0.52));
  g.add(box(0.55, 0.45, 0.55, mats.wood, -0.45, 0, 0.35));
  g.add(box(0.48, 0.38, 0.48, mats.accent, 0.35, 0, 0.35));
  return { group: g, idealW: 2.0, idealD: 1.6 };
}

const BUILDERS = {
  living: buildLiving,
  bedroom: buildBedroom,
  kitchen: buildKitchen,
  bath: buildBath,
  hall: buildHall,
  office: buildOffice,
  openspace: buildOpenspace,
  meeting: buildMeeting,
  reception: buildReception,
  shop: buildShop,
  garage: buildGarage,
  workshop: buildWorkshop,
  storage: buildStorage
};

/**
 * Вычисляет безопасный прямоугольник внутри комнаты (с учётом Г-формы и перегородки),
 * куда ставится мебель, и масштабирует её так, чтобы она НИКОГДА не вылезала за стены.
 */
export function buildRoomFurniture(room, floorTopY = 0.025) {
  if (room.furniture === 'none') return null;
  const builder = BUILDERS[room.type] || buildLiving;
  const mats = makeMats(room.furniture);
  const { group, idealW, idealD } = builder(mats);

  const pad = 0.28;
  let zoneX = room.x + pad;
  let zoneZ = room.z + pad;
  let zoneW = Math.max(0.8, room.w - pad * 2);
  let zoneD = Math.max(0.8, room.d - pad * 2);

  if (room.shape === 'L') {
    const cutW = Math.min(Math.max(room.cutW ?? room.w * 0.42, 0.8), room.w - 1.2);
    const cutD = Math.min(Math.max(room.cutD ?? room.d * 0.42, 0.8), room.d - 1.2);
    const d1 = room.d - cutD;
    const w2 = room.w - cutW;
    // Берём большую из двух прямоугольных зон: верхняя полоса (w * d1) или левая полоса (w2 * d)
    if (room.w * d1 >= w2 * room.d) {
      zoneW = Math.max(0.8, room.w - pad * 2);
      zoneD = Math.max(0.8, d1 - pad * 2);
    } else {
      zoneW = Math.max(0.8, w2 - pad * 2);
      zoneD = Math.max(0.8, room.d - pad * 2);
    }
  }

  // Если есть перегородка (она идёт посередине по X от z до z + partLen), смещаем мебель в левую/большую зону
  if (room.partition) {
    zoneW = Math.max(0.8, zoneW * 0.56);
  }

  const scaleX = zoneW / idealW;
  const scaleZ = zoneD / idealD;
  const scale = Math.max(0.45, Math.min(1.0, scaleX, scaleZ));

  group.scale.set(scale, scale, scale);
  group.position.set(zoneX + zoneW / 2, floorTopY, zoneZ + zoneD / 2);
  return group;
}
