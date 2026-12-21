import * as THREE from '../vendor/three.module.min.js';

export const CATALOG_CATEGORIES = [
  { id: 'all', name: 'Все' },
  { id: 'living', name: 'Гостиная' },
  { id: 'bedroom', name: 'Спальня' },
  { id: 'kitchen', name: 'Кухня' },
  { id: 'bath', name: 'Санузел' },
  { id: 'office', name: 'Офис' },
  { id: 'garage', name: 'Гараж' }
];

export const CATALOG_ITEMS = [
  // Гостиная
  { id: 'sofa-3', name: 'Диван 3-местный', cat: 'living', w: 2.2, d: 0.92, h: 0.82, kind: 'sofa' },
  { id: 'sofa-corner', name: 'Угловой диван', cat: 'living', w: 2.4, d: 1.55, h: 0.82, kind: 'sofa-l' },
  { id: 'armchair', name: 'Кресло', cat: 'living', w: 0.88, d: 0.86, h: 0.8, kind: 'sofa' },
  { id: 'coffee-table', name: 'Журнальный столик', cat: 'living', w: 1.1, d: 0.62, h: 0.42, kind: 'table' },
  { id: 'tv-console', name: 'ТВ-тумба с ТВ', cat: 'living', w: 1.8, d: 0.44, h: 1.18, kind: 'tv' },
  { id: 'rug-rect', name: 'Ковёр', cat: 'living', w: 2.4, d: 1.6, h: 0.02, kind: 'rug' },
  { id: 'plant', name: 'Растение в кашпо', cat: 'living', w: 0.48, d: 0.48, h: 1.15, kind: 'plant' },
  { id: 'floor-lamp', name: 'Торшер', cat: 'living', w: 0.42, d: 0.42, h: 1.65, kind: 'lamp' },

  // Спальня
  { id: 'bed-double', name: 'Кровать двуспальная', cat: 'bedroom', w: 1.85, d: 2.1, h: 0.98, kind: 'bed' },
  { id: 'bed-single', name: 'Кровать односпальная', cat: 'bedroom', w: 1.05, d: 2.05, h: 0.9, kind: 'bed' },
  { id: 'wardrobe', name: 'Шкаф-купе', cat: 'bedroom', w: 1.8, d: 0.6, h: 2.2, kind: 'cabinet' },
  { id: 'nightstand', name: 'Тумба прикроватная', cat: 'bedroom', w: 0.5, d: 0.42, h: 0.52, kind: 'cabinet' },
  { id: 'dresser', name: 'Комод', cat: 'bedroom', w: 1.2, d: 0.48, h: 0.85, kind: 'cabinet' },

  // Кухня
  { id: 'kitchen-set', name: 'Кухонный гарнитур', cat: 'kitchen', w: 2.4, d: 0.62, h: 2.15, kind: 'kitchen' },
  { id: 'fridge', name: 'Холодильник', cat: 'kitchen', w: 0.68, d: 0.68, h: 2.0, kind: 'fridge' },
  { id: 'dining-table', name: 'Обеденный стол (4 стула)', cat: 'kitchen', w: 1.4, d: 0.85, h: 0.76, kind: 'dining' },
  { id: 'kitchen-island', name: 'Кухонный остров', cat: 'kitchen', w: 1.6, d: 0.8, h: 0.9, kind: 'cabinet' },

  // Санузел
  { id: 'bathtub', name: 'Ванна встроенная', cat: 'bath', w: 1.7, d: 0.75, h: 0.58, kind: 'bath' },
  { id: 'shower', name: 'Душевая кабина', cat: 'bath', w: 0.95, d: 0.95, h: 2.05, kind: 'shower' },
  { id: 'vanity', name: 'Тумба с раковиной', cat: 'bath', w: 0.85, d: 0.48, h: 0.84, kind: 'sink' },
  { id: 'toilet', name: 'Унитаз', cat: 'bath', w: 0.4, d: 0.62, h: 0.78, kind: 'toilet' },
  { id: 'washer', name: 'Стиральная машина', cat: 'bath', w: 0.6, d: 0.6, h: 0.85, kind: 'washer' },

  // Офис / коммерция
  { id: 'office-desk', name: 'Рабочий стол с ПК', cat: 'office', w: 1.5, d: 0.75, h: 1.15, kind: 'desk' },
  { id: 'meeting-table', name: 'Переговорный стол', cat: 'office', w: 2.4, d: 1.1, h: 0.76, kind: 'dining' },
  { id: 'reception', name: 'Стойка ресепшн', cat: 'office', w: 2.0, d: 0.68, h: 1.1, kind: 'cabinet' },
  { id: 'rack', name: 'Стеллаж / витрина', cat: 'office', w: 1.2, d: 0.42, h: 1.95, kind: 'cabinet' },

  // Гараж
  { id: 'car', name: 'Автомобиль (габарит)', cat: 'garage', w: 4.3, d: 1.85, h: 1.45, kind: 'car' },
  { id: 'workbench', name: 'Верстак с тисками', cat: 'garage', w: 1.8, d: 0.7, h: 0.92, kind: 'desk' }
];

export function getCatalogItem(id) {
  return CATALOG_ITEMS.find(i => i.id === id) || CATALOG_ITEMS[0];
}

/**
 * 2D-чертёж предмета мебели сверху (на HTML5 Canvas).
 * Локальные координаты: центр (0,0), ширина w по X, глубина d по Y, фасад смотрит в +Y.
 */
export function drawItem2D(ctx, item, pxPerMeter, isSelected) {
  const w = item.w * pxPerMeter;
  const d = item.d * pxPerMeter;
  const hw = w / 2;
  const hd = d / 2;
  const def = getCatalogItem(item.catalogId);
  const loft = item.style === 'loft';

  ctx.save();
  ctx.fillStyle = loft ? '#4A4E59' : '#F3EDE3';
  ctx.strokeStyle = isSelected ? '#B4532A' : (loft ? '#23262E' : '#7B7468');
  ctx.lineWidth = isSelected ? 2.4 : 1.3;

  if (def.kind === 'rug') {
    ctx.fillStyle = loft ? 'rgba(90,94,104,0.35)' : 'rgba(205,190,168,0.42)';
    ctx.fillRect(-hw, -hd, w, d);
    ctx.strokeRect(-hw, -hd, w, d);
  } else if (def.kind === 'plant' || def.kind === 'lamp') {
    ctx.beginPath();
    ctx.arc(0, 0, Math.min(hw, hd), 0, Math.PI * 2);
    ctx.fillStyle = def.kind === 'plant' ? '#7AA07B' : '#D98A5F';
    ctx.fill();
    ctx.stroke();
  } else if (def.kind === 'sofa') {
    ctx.fillRect(-hw, -hd, w, d);
    ctx.strokeRect(-hw, -hd, w, d);
    // Спинка сверху (-hd) и подлокотники
    ctx.fillStyle = loft ? '#343842' : '#DFD5C5';
    ctx.fillRect(-hw, -hd, w, d * 0.24);
    ctx.fillRect(-hw, -hd, w * 0.1, d);
    ctx.fillRect(hw - w * 0.1, -hd, w * 0.1, d);
    ctx.strokeRect(-hw, -hd, w, d * 0.24);
  } else if (def.kind === 'sofa-l') {
    ctx.beginPath();
    ctx.moveTo(-hw, -hd);
    ctx.lineTo(hw, -hd);
    ctx.lineTo(hw, hd);
    ctx.lineTo(hw - w * 0.38, hd);
    ctx.lineTo(hw - w * 0.38, -hd + d * 0.56);
    ctx.lineTo(-hw, -hd + d * 0.56);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (def.kind === 'bed') {
    ctx.fillRect(-hw, -hd, w, d);
    ctx.strokeRect(-hw, -hd, w, d);
    // Подушки у изголовья (-hd)
    ctx.fillStyle = '#FFFFFF';
    const pw = w * 0.38;
    const ph = d * 0.16;
    ctx.fillRect(-hw + w * 0.08, -hd + d * 0.08, pw, ph);
    ctx.strokeRect(-hw + w * 0.08, -hd + d * 0.08, pw, ph);
    if (w > pxPerMeter * 1.3) {
      ctx.fillRect(hw - w * 0.08 - pw, -hd + d * 0.08, pw, ph);
      ctx.strokeRect(hw - w * 0.08 - pw, -hd + d * 0.08, pw, ph);
    }
    // Линия одеяла
    ctx.beginPath();
    ctx.moveTo(-hw, -hd + d * 0.34);
    ctx.lineTo(hw, -hd + d * 0.34);
    ctx.stroke();
  } else if (def.kind === 'bath') {
    ctx.fillStyle = '#F7FAFC';
    ctx.fillRect(-hw, -hd, w, d);
    ctx.strokeRect(-hw, -hd, w, d);
    ctx.beginPath();
    ctx.roundRect(-hw + 4, -hd + 4, w - 8, d - 8, 8);
    ctx.fillStyle = '#DDEBF4';
    ctx.fill();
    ctx.stroke();
  } else if (def.kind === 'toilet') {
    ctx.fillStyle = '#F7FAFC';
    ctx.fillRect(-hw, -hd, w, d * 0.35);
    ctx.strokeRect(-hw, -hd, w, d * 0.35);
    ctx.beginPath();
    ctx.ellipse(0, hd * 0.25, hw * 0.85, hd * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (def.kind === 'kitchen') {
    ctx.fillRect(-hw, -hd, w, d);
    ctx.strokeRect(-hw, -hd, w, d);
    // Плита и мойка
    ctx.fillStyle = '#2A2E38';
    ctx.fillRect(-hw + w * 0.1, -hd + d * 0.15, w * 0.24, d * 0.7);
    ctx.fillStyle = '#D5DEE6';
    ctx.fillRect(hw - w * 0.34, -hd + d * 0.15, w * 0.24, d * 0.7);
    ctx.strokeRect(hw - w * 0.34, -hd + d * 0.15, w * 0.24, d * 0.7);
  } else if (def.kind === 'car') {
    ctx.beginPath();
    ctx.roundRect(-hw, -hd, w, d, 10);
    ctx.fillStyle = '#D8DDE6';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9BB2C4';
    ctx.fillRect(-hw + w * 0.24, -hd + d * 0.14, w * 0.5, d * 0.72);
  } else {
    ctx.fillRect(-hw, -hd, w, d);
    ctx.strokeRect(-hw, -hd, w, d);
  }

  // Направление фасада (маленький маркер спереди +Y при выделении)
  if (isSelected) {
    ctx.fillStyle = '#B4532A';
    ctx.beginPath();
    ctx.arc(0, hd + 6, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * 3D low-poly сборка предмета мебели строго с базой y = 0 и габаритами (item.w, item.h, item.d).
 */
export function buildItem3D(item) {
  const def = getCatalogItem(item.catalogId);
  const loft = item.style === 'loft';

  const wood = new THREE.MeshStandardMaterial({ color: loft ? 0x4A372B : 0xD2B48C, roughness: 0.65 });
  const woodAlt = new THREE.MeshStandardMaterial({ color: loft ? 0x352820 : 0xE7D7C1, roughness: 0.7 });
  const fabric = new THREE.MeshStandardMaterial({ color: loft ? 0x3E434D : 0xE8E2D9, roughness: 0.9 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xB4532A, roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ color: loft ? 0x22252B : 0xB8B2A6, roughness: 0.35, metalness: 0.55 });
  const ceramic = new THREE.MeshStandardMaterial({ color: 0xF7F6F2, roughness: 0.25 });
  const screen = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.2, metalness: 0.3 });
  const glass = new THREE.MeshStandardMaterial({ color: 0xB7D2E0, roughness: 0.15, transparent: true, opacity: 0.55 });
  const leaf = new THREE.MeshStandardMaterial({ color: 0x4D7A52, roughness: 0.8 });

  const g = new THREE.Group();
  const W = item.w;
  const D = item.d;
  const H = item.h || def.h || 0.8;

  const box = (w, h, d, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  };

  if (def.kind === 'rug') {
    box(W, 0.015, D, fabric, 0, 0, 0);
  } else if (def.kind === 'sofa') {
    box(W, 0.12, D, wood, 0, 0, 0);
    box(W - 0.04, 0.28, D - 0.04, fabric, 0, 0.12, 0.02);
    box(W, 0.44, D * 0.22, fabric, 0, 0.36, -D * 0.39);
    box(W * 0.1, 0.42, D, fabric, -W * 0.45, 0.12, 0);
    box(W * 0.1, 0.42, D, fabric, W * 0.45, 0.12, 0);
    if (W > 1.3) {
      box(0.34, 0.24, 0.12, accent, -W * 0.26, 0.4, -D * 0.22);
      box(0.34, 0.24, 0.12, accent, W * 0.26, 0.4, -D * 0.22);
    }
  } else if (def.kind === 'sofa-l') {
    const barD = D * 0.56;
    box(W, 0.38, barD, fabric, 0, 0, -D / 2 + barD / 2);
    box(W, 0.44, 0.18, fabric, 0, 0.36, -D / 2 + 0.09);
    const chW = W * 0.38;
    box(chW, 0.38, D - barD, fabric, W / 2 - chW / 2, 0, D / 2 - (D - barD) / 2);
    box(0.34, 0.24, 0.12, accent, -W * 0.25, 0.38, -D / 2 + 0.26);
  } else if (def.kind === 'bed') {
    box(W, 0.22, D, wood, 0, 0, 0);
    box(W - 0.08, 0.22, D - 0.08, ceramic, 0, 0.22, 0.02);
    box(W - 0.06, 0.08, D * 0.62, fabric, 0, 0.42, D * 0.16);
    box(W + 0.04, H, 0.1, woodAlt, 0, 0, -D / 2 + 0.05);
    if (W > 1.3) {
      box(W * 0.34, 0.14, 0.36, accent, -W * 0.22, 0.44, -D / 2 + 0.32);
      box(W * 0.34, 0.14, 0.36, accent, W * 0.22, 0.44, -D / 2 + 0.32);
    } else {
      box(W * 0.6, 0.14, 0.36, accent, 0, 0.44, -D / 2 + 0.32);
    }
  } else if (def.kind === 'tv') {
    box(W, 0.44, D, woodAlt, 0, 0, 0);
    box(W * 0.72, 0.68, 0.05, screen, 0, 0.56, 0);
    box(0.24, 0.12, 0.08, metal, 0, 0.44, 0);
  } else if (def.kind === 'table' || def.kind === 'dining') {
    box(W, 0.05, D, wood, 0, H - 0.05, 0);
    for (const sx of [-W / 2 + 0.08, W / 2 - 0.08]) {
      for (const sz of [-D / 2 + 0.08, D / 2 - 0.08]) {
        box(0.05, H - 0.05, 0.05, metal, sx, 0, sz);
      }
    }
    if (def.kind === 'dining') {
      const cnt = Math.max(2, Math.floor(W / 0.65));
      for (let i = 0; i < cnt; i++) {
        const cx = -W / 2 + (W / cnt) * (i + 0.5);
        for (const side of [-1, 1]) {
          box(0.38, 0.44, 0.38, fabric, cx, 0, side * (D / 2 + 0.18));
        }
      }
    }
  } else if (def.kind === 'kitchen') {
    box(W, 0.85, D, woodAlt, 0, 0, 0);
    box(W + 0.02, 0.05, D + 0.02, ceramic, 0, 0.85, 0);
    box(W * 0.24, 0.02, D * 0.72, screen, -W * 0.26, 0.9, 0);
    box(W * 0.24, 0.02, D * 0.68, metal, W * 0.24, 0.9, 0);
    box(W, 0.66, D * 0.55, wood, 0, 1.48, -D * 0.22);
  } else if (def.kind === 'fridge') {
    box(W, H, D, metal, 0, 0, 0);
  } else if (def.kind === 'bath') {
    box(W, H, D, ceramic, 0, 0, 0);
    box(W - 0.16, H - 0.14, D - 0.16, glass, 0, 0.16, 0);
  } else if (def.kind === 'shower') {
    box(W, 0.12, D, ceramic, 0, 0, 0);
    box(W - 0.04, H - 0.12, D - 0.04, glass, 0, 0.12, 0);
  } else if (def.kind === 'sink') {
    box(W, H - 0.08, D, woodAlt, 0, 0, 0);
    box(W * 0.78, 0.08, D * 0.78, ceramic, 0, H - 0.08, 0);
  } else if (def.kind === 'toilet') {
    box(W, 0.42, D * 0.85, ceramic, 0, 0, D * 0.06);
    box(W, 0.36, D * 0.28, ceramic, 0, 0.42, -D * 0.34);
  } else if (def.kind === 'washer') {
    box(W, H, D, ceramic, 0, 0, 0);
    box(W * 0.56, H * 0.45, 0.03, glass, 0, H * 0.24, D / 2 + 0.01);
  } else if (def.kind === 'desk') {
    box(W, 0.05, D, wood, 0, 0.72, 0);
    box(0.06, 0.72, D - 0.08, metal, -W / 2 + 0.08, 0, 0);
    box(0.06, 0.72, D - 0.08, metal, W / 2 - 0.08, 0, 0);
    box(0.6, 0.36, 0.04, screen, 0, 0.86, -D * 0.22);
    box(0.46, 0.45, 0.46, accent, 0, 0, D * 0.55);
  } else if (def.kind === 'plant') {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(W * 0.35, W * 0.26, 0.35, 12), ceramic);
    pot.position.y = 0.175;
    pot.castShadow = true;
    g.add(pot);
    const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(W * 0.5, 0), leaf);
    cr.position.y = H * 0.72;
    cr.castShadow = true;
    g.add(cr);
  } else if (def.kind === 'lamp') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(W * 0.38, W * 0.38, 0.04, 12), metal);
    base.position.y = 0.02;
    g.add(base);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, H - 0.25, 8), metal);
    pole.position.y = (H - 0.25) / 2;
    g.add(pole);
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(W * 0.3, W * 0.45, 0.28, 12), accent);
    shade.position.y = H - 0.14;
    shade.castShadow = true;
    g.add(shade);
  } else if (def.kind === 'car') {
    box(W, 0.58, D, metal, 0, 0.24, 0);
    box(W * 0.52, 0.52, D * 0.86, glass, -W * 0.04, 0.82, 0);
  } else {
    box(W, H, D, woodAlt, 0, 0, 0);
  }

  return g;
}
