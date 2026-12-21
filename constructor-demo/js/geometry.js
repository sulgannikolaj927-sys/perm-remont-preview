/**
 * Геометрия 2D-плана: автоопределение комнат (planar face extraction),
 * расчёт площадей, проекции на стены, удержание мебели внутри контура.
 */

export function snap(val, step = 0.1) {
  return Math.round(val / step) * step;
}

export function round2(val) {
  return Math.round(val * 100) / 100;
}

export function dist(x1, y1, x2, y2) {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-8) {
    return { dist: Math.hypot(px - ax, py - ay), t: 0, x: ax, y: ay };
  }
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const x = ax + t * dx;
  const y = ay + t * dy;
  return { dist: Math.hypot(px - x, py - y), t, x, y };
}

export function polySignedArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    a += p1.x * p2.y - p2.x * p1.y;
  }
  return a / 2;
}

export function polyCentroid(poly) {
  let cx = 0, cy = 0, a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p1 = poly[i];
    const p2 = poly[(i + 1) % poly.length];
    const cross = p1.x * p2.y - p2.x * p1.y;
    a += cross;
    cx += (p1.x + p2.x) * cross;
    cy += (p1.y + p2.y) * cross;
  }
  a *= 0.5;
  if (Math.abs(a) < 1e-5) {
    const sx = poly.reduce((s, p) => s + p.x, 0) / poly.length;
    const sy = poly.reduce((s, p) => s + p.y, 0) / poly.length;
    return { x: sx, y: sy };
  }
  return { x: cx / (6 * a), y: cy / (6 * a) };
}

export function polyPerimeter(poly) {
  let p = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    p += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return p;
}

export function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect = ((yi > py) !== (yj > py)) &&
      (px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Автоматически находит минимальные замкнутые комнаты (грани)
 * в планарном графе (nodes, walls). Поддерживает прямоугольники, Г, П и любые многоугольники.
 */
export function extractRooms(nodes, walls) {
  const nodeMap = new Map(nodes.map(n => [n.id, n]));
  // Строим списки смежности
  const adj = new Map();
  for (const n of nodes) adj.set(n.id, []);

  for (const w of walls) {
    const na = nodeMap.get(w.a);
    const nb = nodeMap.get(w.b);
    if (!na || !nb || w.a === w.b) continue;
    adj.get(w.a).push({ to: w.b, wallId: w.id, angle: Math.atan2(nb.y - na.y, nb.x - na.x) });
    adj.get(w.b).push({ to: w.a, wallId: w.id, angle: Math.atan2(na.y - nb.y, na.x - nb.x) });
  }

  // Сортируем исходящие полурёбра по углу против часовой стрелки
  for (const list of adj.values()) {
    list.sort((e1, e2) => e1.angle - e2.angle);
  }

  const visited = new Set();
  const faces = [];

  for (const [u, edges] of adj.entries()) {
    for (const edge of edges) {
      const startKey = `${u}->${edge.to}`;
      if (visited.has(startKey)) continue;

      const cycleNodes = [];
      const cycleWallIds = [];
      let currU = u;
      let currV = edge.to;
      let currWall = edge.wallId;
      let valid = true;

      for (let guard = 0; guard < 200; guard++) {
        const key = `${currU}->${currV}`;
        if (visited.has(key)) {
          valid = (currU === u && currV === edge.to && cycleNodes.length >= 3);
          break;
        }
        visited.add(key);
        cycleNodes.push(currU);
        cycleWallIds.push(currWall);

        const nextList = adj.get(currV);
        if (!nextList || nextList.length < 2) {
          valid = false;
          break;
        }
        // Находим обратное ребро currV -> currU и берём следующее по часовой (индекс - 1)
        const revIdx = nextList.findIndex(e => e.to === currU);
        if (revIdx === -1) { valid = false; break; }
        const nextEdge = nextList[(revIdx - 1 + nextList.length) % nextList.length];
        currU = currV;
        currV = nextEdge.to;
        currWall = nextEdge.wallId;
      }

      if (!valid || cycleNodes.length < 3) continue;
      // Проверка на отсутствие висячих тупиков внутри цикла
      const uniqueCount = new Set(cycleNodes).size;
      if (uniqueCount < 3) continue;

      const poly = cycleNodes.map(id => {
        const n = nodeMap.get(id);
        return { x: n.x, y: n.y };
      });
      const signedArea = polySignedArea(poly);
      // В координатах (X вправо, Y вниз) внутренняя грань при обходе по часовой имеет signedArea > 0
      if (signedArea > 0.35) {
        const area = +signedArea.toFixed(1);
        const perimeter = +polyPerimeter(poly).toFixed(2);
        const centroid = polyCentroid(poly);
        const key = [...new Set(cycleNodes)].sort().join('-');
        faces.push({
          key,
          nodeIds: cycleNodes,
          wallIds: [...new Set(cycleWallIds)],
          poly,
          area,
          perimeter,
          centroid
        });
      }
    }
  }

  // Убираем возможные дубли граней по ключу
  const unique = new Map();
  for (const f of faces) {
    if (!unique.has(f.key)) unique.set(f.key, f);
  }
  return [...unique.values()];
}

/**
 * Удерживает предмет мебели внутри одной из комнат (если комнаты есть).
 */
export function clampPointToRooms(x, y, rooms, pad = 0.2) {
  if (!rooms || !rooms.length) return { x, y };
  for (const r of rooms) {
    if (pointInPoly(x, y, r.poly)) {
      return { x, y };
    }
  }
  // Иначе притягиваем к ближайшей точке внутри ближайшей комнаты (к её центроиду с шагом)
  let best = { x, y, d: Infinity };
  for (const r of rooms) {
    const cx = r.centroid.x;
    const cy = r.centroid.y;
    for (let i = 0; i < r.poly.length; i++) {
      const a = r.poly[i];
      const b = r.poly[(i + 1) % r.poly.length];
      const proj = distToSegment(x, y, a.x, a.y, b.x, b.y);
      if (proj.dist < best.d) {
        // Сдвигаем чуть внутрь от ребра к центроиду
        const vx = cx - proj.x;
        const vy = cy - proj.y;
        const vl = Math.hypot(vx, vy) || 1;
        const ix = proj.x + (vx / vl) * Math.min(pad, vl * 0.5);
        const iy = proj.y + (vy / vl) * Math.min(pad, vl * 0.5);
        best = { x: ix, y: iy, d: proj.dist };
      }
    }
  }
  return { x: round2(best.x), y: round2(best.y) };
}

export function getWallEndpoints(wall, nodeMap) {
  const a = nodeMap.get(wall.a);
  const b = nodeMap.get(wall.b);
  if (!a || !b) return null;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  return { a, b, dx, dy, len, angle: Math.atan2(dy, dx) };
}

export function computeProjectMetrics(state) {
  const ceilingH = +(state.ceilingH || 2.7);
  const rooms = state.rooms || [];
  let totalFloor = 0;
  let totalWall = 0;

  const openingsByWall = new Map();
  for (const op of (state.openings || [])) {
    if (!openingsByWall.has(op.wallId)) openingsByWall.set(op.wallId, []);
    openingsByWall.get(op.wallId).push(op);
  }

  const roomStats = rooms.map(r => {
    const floorArea = +r.area.toFixed(1);
    let openingsArea = 0;
    for (const wid of (r.wallIds || [])) {
      const ops = openingsByWall.get(wid) || [];
      for (const op of ops) {
        openingsArea += (op.width || 0.9) * (op.height || 2.1);
      }
    }
    const wallArea = +Math.max(0, r.perimeter * ceilingH - openingsArea).toFixed(1);
    totalFloor += floorArea;
    totalWall += wallArea;
    return {
      key: r.key,
      name: r.name,
      floorArea,
      wallArea,
      perimeter: r.perimeter
    };
  });

  return {
    roomsCount: rooms.length,
    totalFloor: +totalFloor.toFixed(1),
    totalWall: +totalWall.toFixed(1),
    ceilingH,
    roomStats
  };
}
