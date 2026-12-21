import { snap, round2, dist, distToSegment, pointInPoly, getWallEndpoints } from './geometry.js';
import { drawItem2D } from './catalog.js';
import { WALL_OPTIONS, FLOOR_OPTIONS } from './textures.js';

export class Editor2D {
  constructor(canvas, store, { onToolChange, onToast }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.store = store;
    this.onToolChange = onToolChange || (() => {});
    this.onToast = onToast || (() => {});

    this.tool = 'select'; // 'select' | 'wall' | 'door' | 'sliding' | 'arch' | 'window'
    this.pxPerMeter = 58;
    this.offsetX = 120;
    this.offsetY = 90;

    // Drawing state
    this.wallChainStart = null; // { x, y }
    this.hoverWorld = null;

    // Pointer / Touch state
    this.pointers = new Map();
    this.pinchStartDist = 0;
    this.pinchStartScale = 58;
    this.pinchCenterWorld = null;
    this.drag = null; // { mode, id, startWorld, lastWorld, pushed }

    this._bindEvents();
    this.resize();
    this.fitToPlan();
  }

  setTool(tool) {
    this.tool = tool;
    this.wallChainStart = null;
    this.drag = null;
    this.canvas.style.cursor = tool === 'select' ? 'default' : 'crosshair';
    this.render();
  }

  finishWallChain() {
    this.wallChainStart = null;
    this.render();
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = Math.max(parent.clientWidth, 260);
    const h = Math.max(parent.clientHeight, 260);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.viewW = w;
    this.viewH = h;
    this.render();
  }

  fitToPlan() {
    const nodes = this.store.data.nodes;
    if (!nodes.length) {
      this.pxPerMeter = Math.min(64, Math.max(38, this.viewW / 12));
      this.offsetX = this.viewW / 2 - 3 * this.pxPerMeter;
      this.offsetY = this.viewH / 2 - 2.5 * this.pxPerMeter;
      this.render();
      return;
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x);
      minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y);
    }
    const spanX = Math.max(maxX - minX, 3);
    const spanY = Math.max(maxY - minY, 3);
    const pad = 76;
    const sx = (this.viewW - pad * 2) / spanX;
    const sy = (this.viewH - pad * 2) / spanY;
    this.pxPerMeter = Math.max(24, Math.min(90, Math.min(sx, sy)));
    this.offsetX = (this.viewW - spanX * this.pxPerMeter) / 2 - minX * this.pxPerMeter;
    this.offsetY = (this.viewH - spanY * this.pxPerMeter) / 2 - minY * this.pxPerMeter;
    this.render();
  }

  worldToScreen(wx, wy) {
    return {
      x: this.offsetX + wx * this.pxPerMeter,
      y: this.offsetY + wy * this.pxPerMeter
    };
  }

  screenToWorld(sx, sy) {
    return {
      x: (sx - this.offsetX) / this.pxPerMeter,
      y: (sy - this.offsetY) / this.pxPerMeter
    };
  }

  _snapPoint(wx, wy, refPt = null) {
    // 1. Привязка к существующей вершине
    let best = null, bestD = 0.28;
    for (const n of this.store.data.nodes) {
      const d = dist(wx, wy, n.x, n.y);
      if (d < bestD) { bestD = d; best = { x: n.x, y: n.y, snappedNode: n.id }; }
    }
    if (best) return best;

    let sx = snap(wx, 0.1);
    let sy = snap(wy, 0.1);

    // 2. Ортогональная привязка к начальной точке стены
    if (refPt) {
      const dx = Math.abs(sx - refPt.x);
      const dy = Math.abs(sy - refPt.y);
      if (dx < 0.22 && dy > 0.3) sx = refPt.x;
      else if (dy < 0.22 && dx > 0.3) sy = refPt.y;
    }
    return { x: round2(sx), y: round2(sy), snappedNode: null };
  }

  _hitTest(wx, wy) {
    const tolPx = 18; // комфортная зона касания для пальца
    const tolM = tolPx / this.pxPerMeter;
    const nodeMap = new Map(this.store.data.nodes.map(n => [n.id, n]));

    // 0. Ручка поворота выделенного предмета мебели
    if (this.store.selection?.type === 'item') {
      const it = this.store.data.items.find(i => i.id === this.store.selection.id);
      if (it) {
        const handleDist = it.d / 2 + 26 / this.pxPerMeter;
        const hx = it.x + Math.sin(it.rot) * handleDist;
        const hy = it.y - Math.cos(it.rot) * handleDist;
        if (dist(wx, wy, hx, hy) < tolM * 1.1) {
          return { type: 'rotate-item', id: it.id };
        }
      }
    }

    // 1. Вершины стен (узлы)
    for (const n of this.store.data.nodes) {
      if (dist(wx, wy, n.x, n.y) < tolM * 0.95) {
        return { type: 'node', id: n.id };
      }
    }

    // 2. Проёмы (двери/окна)
    for (const op of this.store.data.openings) {
      const w = this.store.data.walls.find(ww => ww.id === op.wallId);
      if (!w) continue;
      const ep = getWallEndpoints(w, nodeMap);
      if (!ep) continue;
      const ox = ep.a.x + ep.dx * op.t;
      const oy = ep.a.y + ep.dy * op.t;
      if (dist(wx, wy, ox, oy) < Math.max(tolM, op.width * 0.45)) {
        return { type: 'opening', id: op.id };
      }
    }

    // 3. Мебель (сначала верхние предметы, ковёр последним)
    const sortedItems = [...this.store.data.items].sort((a, b) => (a.catalogId === 'rug-rect' ? 1 : -1));
    for (const it of sortedItems) {
      const dx = wx - it.x;
      const dy = wy - it.y;
      const cos = Math.cos(-it.rot);
      const sin = Math.sin(-it.rot);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      const pad = Math.min(0.18, tolM * 0.4);
      if (Math.abs(lx) <= it.w / 2 + pad && Math.abs(ly) <= it.d / 2 + pad) {
        return { type: 'item', id: it.id };
      }
    }

    // 4. Стены
    for (const w of this.store.data.walls) {
      const ep = getWallEndpoints(w, nodeMap);
      if (!ep) continue;
      const proj = distToSegment(wx, wy, ep.a.x, ep.a.y, ep.b.x, ep.b.y);
      if (proj.dist < Math.max(tolM * 0.75, w.thickness)) {
        return { type: 'wall', id: w.id, t: proj.t };
      }
    }

    // 5. Комнаты
    for (const r of this.store.rooms) {
      if (pointInPoly(wx, wy, r.poly)) {
        return { type: 'room', id: r.key };
      }
    }

    return null;
  }

  _findWallAt(wx, wy) {
    const tolM = Math.max(0.32, 22 / this.pxPerMeter);
    const nodeMap = new Map(this.store.data.nodes.map(n => [n.id, n]));
    let best = null, bestD = tolM;
    for (const w of this.store.data.walls) {
      const ep = getWallEndpoints(w, nodeMap);
      if (!ep) continue;
      const proj = distToSegment(wx, wy, ep.a.x, ep.a.y, ep.b.x, ep.b.y);
      if (proj.dist < bestD) {
        bestD = proj.dist;
        best = { wall: w, t: proj.t };
      }
    }
    return best;
  }

  _bindEvents() {
    const el = this.canvas;
    // Запрет системного контекстного меню и выделения при долгом тапе
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const before = this.screenToWorld(sx, sy);
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      this.pxPerMeter = Math.max(20, Math.min(140, this.pxPerMeter * factor));
      this.offsetX = sx - before.x * this.pxPerMeter;
      this.offsetY = sy - before.y * this.pxPerMeter;
      this.render();
    }, { passive: false });

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { el.setPointerCapture(e.pointerId); } catch {}
      const rect = el.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      this.pointers.set(e.pointerId, { sx, sy });

      // Два пальца -> щипок зума и панорамирование
      if (this.pointers.size === 2) {
        this.drag = null;
        const pts = [...this.pointers.values()];
        this.pinchStartDist = Math.hypot(pts[1].sx - pts[0].sx, pts[1].sy - pts[0].sy) || 1;
        this.pinchStartScale = this.pxPerMeter;
        const midX = (pts[0].sx + pts[1].sx) / 2;
        const midY = (pts[0].sy + pts[1].sy) / 2;
        this.pinchCenterWorld = this.screenToWorld(midX, midY);
        return;
      }

      const wpt = this.screenToWorld(sx, sy);

      // Режим рисования стен
      if (this.tool === 'wall') {
        const pt = this._snapPoint(wpt.x, wpt.y, this.wallChainStart);
        if (!this.wallChainStart) {
          this.wallChainStart = { x: pt.x, y: pt.y };
          this.hoverWorld = pt;
          this.render();
        } else {
          if (dist(this.wallChainStart.x, this.wallChainStart.y, pt.x, pt.y) < 0.25) {
            this.wallChainStart = null;
          } else {
            this.store.addWall(this.wallChainStart.x, this.wallChainStart.y, pt.x, pt.y);
            // Если замкнули на существующую вершину — завершаем цепочку, иначе продолжаем
            if (pt.snappedNode) {
              this.wallChainStart = null;
            } else {
              this.wallChainStart = { x: pt.x, y: pt.y };
            }
          }
          this.render();
        }
        return;
      }

      // Режим установки двери / раздвижной / проёма / окна
      if (['door', 'sliding', 'arch', 'window'].includes(this.tool)) {
        const hitW = this._findWallAt(wpt.x, wpt.y);
        if (hitW) {
          this.store.addOpening(hitW.wall.id, this.tool, hitW.t);
          this.setTool('select');
          this.onToolChange('select');
        } else {
          this.onToast('Нажмите на стену, чтобы поставить проём');
        }
        return;
      }

      // Режим выбора и перемещения (select)
      const hit = this._hitTest(wpt.x, wpt.y);
      if (!hit) {
        this.store.setSelection(null);
        this.drag = { mode: 'pan', startSx: sx, startSy: sy, origOx: this.offsetX, origOy: this.offsetY };
        return;
      }

      if (hit.type === 'rotate-item') {
        this.drag = { mode: 'rotate-item', id: hit.id, pushed: false };
        return;
      }

      if (hit.type === 'node') {
        this.store.setSelection({ type: 'node', id: hit.id });
        this.drag = { mode: 'node', id: hit.id, lastWorld: wpt, pushed: false };
        return;
      }

      if (hit.type === 'opening') {
        this.store.setSelection({ type: 'opening', id: hit.id });
        this.drag = { mode: 'opening', id: hit.id, pushed: false };
        return;
      }

      if (hit.type === 'item') {
        this.store.setSelection({ type: 'item', id: hit.id });
        const it = this.store.data.items.find(i => i.id === hit.id);
        this.drag = { mode: 'item', id: hit.id, grabDx: wpt.x - it.x, grabDy: wpt.y - it.y, pushed: false };
        return;
      }

      if (hit.type === 'wall') {
        this.store.setSelection({ type: 'wall', id: hit.id });
        this.drag = { mode: 'wall', id: hit.id, lastWorld: { x: snap(wpt.x, 0.1), y: snap(wpt.y, 0.1) }, pushed: false };
        return;
      }

      if (hit.type === 'room') {
        this.store.setSelection({ type: 'room', id: hit.id });
        this.drag = { mode: 'room', id: hit.id, startSx: sx, startSy: sy, lastWorld: { x: snap(wpt.x, 0.1), y: snap(wpt.y, 0.1) }, moved: false, pushed: false };
      }
    });

    el.addEventListener('pointermove', (e) => {
      const rect = el.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;

      if (this.pointers.has(e.pointerId)) {
        this.pointers.set(e.pointerId, { sx, sy });
      }

      // Щипок зума двумя пальцами
      if (this.pointers.size === 2 && this.pinchCenterWorld) {
        e.preventDefault();
        const pts = [...this.pointers.values()];
        const curDist = Math.hypot(pts[1].sx - pts[0].sx, pts[1].sy - pts[0].sy) || 1;
        const midX = (pts[0].sx + pts[1].sx) / 2;
        const midY = (pts[0].sy + pts[1].sy) / 2;
        this.pxPerMeter = Math.max(20, Math.min(140, this.pinchStartScale * (curDist / this.pinchStartDist)));
        this.offsetX = midX - this.pinchCenterWorld.x * this.pxPerMeter;
        this.offsetY = midY - this.pinchCenterWorld.y * this.pxPerMeter;
        this.render();
        return;
      }

      const wpt = this.screenToWorld(sx, sy);

      if (this.tool === 'wall') {
        this.hoverWorld = this._snapPoint(wpt.x, wpt.y, this.wallChainStart);
        this.render();
        return;
      }

      if (!this.drag) return;
      e.preventDefault();

      if (this.drag.mode === 'pan') {
        this.offsetX = this.drag.origOx + (sx - this.drag.startSx);
        this.offsetY = this.drag.origOy + (sy - this.drag.startSy);
        this.render();
        return;
      }

      if (this.drag.mode === 'node') {
        if (!this.drag.pushed) { this.store.pushHistory(); this.drag.pushed = true; }
        this.store.moveNode(this.drag.id, wpt.x, wpt.y, false);
        return;
      }

      if (this.drag.mode === 'wall') {
        const cur = { x: snap(wpt.x, 0.1), y: snap(wpt.y, 0.1) };
        const dx = round2(cur.x - this.drag.lastWorld.x);
        const dy = round2(cur.y - this.drag.lastWorld.y);
        if (Math.abs(dx) >= 0.05 || Math.abs(dy) >= 0.05) {
          if (!this.drag.pushed) { this.store.pushHistory(); this.drag.pushed = true; }
          this.store.moveWall(this.drag.id, dx, dy);
          this.drag.lastWorld = cur;
        }
        return;
      }

      if (this.drag.mode === 'room') {
        // Двигаем комнату только если палец сдвинулся больше 12px (чтобы тап просто выделял комнату)
        if (!this.drag.moved && Math.hypot(sx - this.drag.startSx, sy - this.drag.startSy) < 12) return;
        this.drag.moved = true;
        const cur = { x: snap(wpt.x, 0.1), y: snap(wpt.y, 0.1) };
        const dx = round2(cur.x - this.drag.lastWorld.x);
        const dy = round2(cur.y - this.drag.lastWorld.y);
        if (Math.abs(dx) >= 0.05 || Math.abs(dy) >= 0.05) {
          if (!this.drag.pushed) { this.store.pushHistory(); this.drag.pushed = true; }
          this.store.moveRoom(this.drag.id, dx, dy);
          this.drag.lastWorld = cur;
        }
        return;
      }

      if (this.drag.mode === 'opening') {
        const hitW = this._findWallAt(wpt.x, wpt.y);
        if (hitW) {
          if (!this.drag.pushed) { this.store.pushHistory(); this.drag.pushed = true; }
          const t = Math.max(0.1, Math.min(0.9, round2(hitW.t)));
          this.store.updateOpening(this.drag.id, { wallId: hitW.wall.id, t }, false);
        }
        return;
      }

      if (this.drag.mode === 'item') {
        if (!this.drag.pushed) { this.store.pushHistory(); this.drag.pushed = true; }
        this.store.moveItem(this.drag.id, wpt.x - this.drag.grabDx, wpt.y - this.drag.grabDy);
        return;
      }

      if (this.drag.mode === 'rotate-item') {
        const it = this.store.data.items.find(i => i.id === this.drag.id);
        if (!it) return;
        if (!this.drag.pushed) { this.store.pushHistory(); this.drag.pushed = true; }
        let ang = Math.atan2(wpt.x - it.x, -(wpt.y - it.y));
        // Прилипание к шагу 15°
        const step = Math.PI / 12;
        ang = Math.round(ang / step) * step;
        this.store.updateItem(this.drag.id, { rot: ang }, false);
      }
    });

    const endPointer = (e) => {
      try { el.releasePointerCapture(e.pointerId); } catch {}
      this.pointers.delete(e.pointerId);
      if (this.pointers.size < 2) this.pinchCenterWorld = null;
      if (this.pointers.size === 0) this.drag = null;
    };
    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);
  }

  _drawGrid(ctx) {
    const stepMinor = 0.2 * this.pxPerMeter;
    const stepMajor = 1.0 * this.pxPerMeter;
    ctx.fillStyle = '#FAF9F6';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    if (stepMinor >= 8) {
      ctx.strokeStyle = 'rgba(26, 29, 36, 0.045)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const ox = ((this.offsetX % stepMinor) + stepMinor) % stepMinor;
      const oy = ((this.offsetY % stepMinor) + stepMinor) % stepMinor;
      for (let x = ox; x < this.viewW; x += stepMinor) { ctx.moveTo(x, 0); ctx.lineTo(x, this.viewH); }
      for (let y = oy; y < this.viewH; y += stepMinor) { ctx.moveTo(0, y); ctx.lineTo(this.viewW, y); }
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(26, 29, 36, 0.11)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const oxM = ((this.offsetX % stepMajor) + stepMajor) % stepMajor;
    const oyM = ((this.offsetY % stepMajor) + stepMajor) % stepMajor;
    for (let x = oxM; x < this.viewW; x += stepMajor) { ctx.moveTo(x, 0); ctx.lineTo(x, this.viewH); }
    for (let y = oyM; y < this.viewH; y += stepMajor) { ctx.moveTo(0, y); ctx.lineTo(this.viewW, y); }
    ctx.stroke();
  }

  render() {
    const ctx = this.ctx;
    if (!ctx || !this.viewW) return;
    this._drawGrid(ctx);

    const sel = this.store.selection;
    const nodeMap = new Map(this.store.data.nodes.map(n => [n.id, n]));

    // 1. Комнаты (заливка пола + подпись в центре)
    for (const r of this.store.rooms) {
      const isSel = sel?.type === 'room' && sel.id === r.key;
      const floorOpt = FLOOR_OPTIONS.find(f => f.id === r.floor);
      ctx.save();
      ctx.beginPath();
      r.poly.forEach((p, idx) => {
        const sp = this.worldToScreen(p.x, p.y);
        if (idx === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      });
      ctx.closePath();
      ctx.fillStyle = isSel ? 'rgba(180, 83, 42, 0.16)' : (floorOpt ? floorOpt.color + '44' : 'rgba(215, 200, 178, 0.25)');
      ctx.fill();
      if (isSel) {
        ctx.strokeStyle = '#B4532A';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Мебель
    for (const it of this.store.data.items) {
      const isSel = sel?.type === 'item' && sel.id === it.id;
      const sp = this.worldToScreen(it.x, it.y);
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(it.rot || 0);
      drawItem2D(ctx, it, this.pxPerMeter, isSel);
      // Ручка поворота для выделенного предмета
      if (isSel) {
        const hDist = (it.d / 2) * this.pxPerMeter + 26;
        ctx.strokeStyle = '#B4532A';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -(it.d / 2) * this.pxPerMeter);
        ctx.lineTo(0, -hDist);
        ctx.stroke();
        ctx.fillStyle = '#B4532A';
        ctx.beginPath();
        ctx.arc(0, -hDist, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 10px Montserrat, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('↻', 0, -hDist + 0.5);
      }
      ctx.restore();
    }

    // 3. Стены + размерные линии
    for (const w of this.store.data.walls) {
      const ep = getWallEndpoints(w, nodeMap);
      if (!ep) continue;
      const p1 = this.worldToScreen(ep.a.x, ep.a.y);
      const p2 = this.worldToScreen(ep.b.x, ep.b.y);
      const isSel = sel?.type === 'wall' && sel.id === w.id;

      ctx.save();
      ctx.strokeStyle = isSel ? '#B4532A' : '#1E222B';
      ctx.lineWidth = Math.max(5, w.thickness * this.pxPerMeter);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // Светлая ось внутри стены для архитектурного стиля
      ctx.strokeStyle = isSel ? '#F7D8C8' : '#3A404E';
      ctx.lineWidth = Math.max(1.5, w.thickness * this.pxPerMeter * 0.35);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.restore();

    }

    // 4. Проёмы (двери, раздвижные, арки, окна)
    for (const op of this.store.data.openings) {
      const w = this.store.data.walls.find(ww => ww.id === op.wallId);
      if (!w) continue;
      const ep = getWallEndpoints(w, nodeMap);
      if (!ep) continue;
      const isSel = sel?.type === 'opening' && sel.id === op.id;
      const ox = ep.a.x + ep.dx * op.t;
      const oy = ep.a.y + ep.dy * op.t;
      const sp = this.worldToScreen(ox, oy);
      const ow = op.width * this.pxPerMeter;
      const th = Math.max(6, w.thickness * this.pxPerMeter + 2);

      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(ep.angle);

      // Разрыв стены
      ctx.fillStyle = '#FAF9F6';
      ctx.fillRect(-ow / 2, -th / 2, ow, th);

      if (op.type === 'window') {
        ctx.strokeStyle = isSel ? '#B4532A' : '#2C6FA3';
        ctx.lineWidth = isSel ? 2.5 : 2;
        ctx.fillStyle = '#D7EDF9';
        ctx.fillRect(-ow / 2, -th * 0.35, ow, th * 0.7);
        ctx.strokeRect(-ow / 2, -th * 0.35, ow, th * 0.7);
        ctx.beginPath();
        ctx.moveTo(-ow / 2, 0); ctx.lineTo(ow / 2, 0);
        ctx.stroke();
      } else if (op.type === 'arch') {
        ctx.strokeStyle = isSel ? '#B4532A' : '#6A6E7A';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(-ow / 2, -th / 2, ow, th);
        ctx.setLineDash([]);
      } else if (op.type === 'sliding') {
        ctx.strokeStyle = isSel ? '#B4532A' : '#8C4D2D';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-ow / 2, -2); ctx.lineTo(ow * 0.1, -2);
        ctx.moveTo(-ow * 0.1, 2); ctx.lineTo(ow / 2, 2);
        ctx.stroke();
      } else {
        const sw = op.swing || 1;
        const fl = op.flip || 1;
        const hingeX = fl > 0 ? -ow / 2 : ow / 2;
        ctx.strokeStyle = isSel ? '#B4532A' : '#9B5633';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        if (fl > 0) {
          ctx.arc(hingeX, 0, ow, sw > 0 ? 0 : -Math.PI / 2, sw > 0 ? Math.PI / 2 : 0);
        } else {
          ctx.arc(hingeX, 0, ow, sw > 0 ? Math.PI / 2 : Math.PI, sw > 0 ? Math.PI : Math.PI * 1.5);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(hingeX, 0);
        ctx.lineTo(hingeX, sw * ow);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4b. Размерные линии поверх стен и окон
    for (const w of this.store.data.walls) {
      const ep = getWallEndpoints(w, nodeMap);
      if (!ep || ep.len < 0.5) continue;
      const p1 = this.worldToScreen(ep.a.x, ep.a.y);
      const p2 = this.worldToScreen(ep.b.x, ep.b.y);
      this._drawDimension(ctx, p1, p2, ep.len, sel?.type === 'wall' && sel.id === w.id);
    }

    // 5. Узлы стен
    for (const n of this.store.data.nodes) {
      const sp = this.worldToScreen(n.x, n.y);
      const isSel = sel?.type === 'node' && sel.id === n.id;
      ctx.save();
      ctx.fillStyle = isSel ? '#B4532A' : '#FFFFFF';
      ctx.strokeStyle = isSel ? '#FFFFFF' : '#1E222B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, isSel ? 7 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 6. Подписи комнат в центроиде
    for (const r of this.store.rooms) {
      const sp = this.worldToScreen(r.centroid.x, r.centroid.y);
      const label = r.name;
      const areaTxt = r.area.toFixed(1) + ' м²';
      ctx.save();
      ctx.font = '700 12px Montserrat, sans-serif';
      const tw = Math.max(ctx.measureText(label).width, ctx.measureText(areaTxt).width) + 18;
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.strokeStyle = 'rgba(26,29,36,0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(sp.x - tw / 2, sp.y - 18, tw, 36, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1A1D24';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, sp.x, sp.y - 6);
      ctx.font = '600 11px Montserrat, sans-serif';
      ctx.fillStyle = '#B4532A';
      ctx.fillText(areaTxt, sp.x, sp.y + 9);
      ctx.restore();
    }

    // 7. Предпросмотр рисуемой стены
    if (this.tool === 'wall' && this.wallChainStart && this.hoverWorld) {
      const p1 = this.worldToScreen(this.wallChainStart.x, this.wallChainStart.y);
      const p2 = this.worldToScreen(this.hoverWorld.x, this.hoverWorld.y);
      const len = dist(this.wallChainStart.x, this.wallChainStart.y, this.hoverWorld.x, this.hoverWorld.y);
      ctx.save();
      ctx.strokeStyle = '#B4532A';
      ctx.lineWidth = 6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.setLineDash([]);
      if (len >= 0.2) this._drawDimension(ctx, p1, p2, len, true);
      ctx.restore();
    }
  }

  _drawDimension(ctx, p1, p2, lenMeters, highlight) {
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dpx = Math.hypot(dx, dy);
    if (dpx < 42) return;
    const nx = -dy / dpx;
    const ny = dx / dpx;
    const off = 18;
    const tx = mx + nx * off;
    const ty = my + ny * off;
    const txt = lenMeters.toFixed(2) + ' м';

    ctx.save();
    ctx.font = highlight ? '700 11px Montserrat, sans-serif' : '600 10px Montserrat, sans-serif';
    const w = ctx.measureText(txt).width + 10;
    ctx.fillStyle = highlight ? '#B4532A' : 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.roundRect(tx - w / 2, ty - 8, w, 16, 4);
    ctx.fill();
    ctx.fillStyle = highlight ? '#FFFFFF' : '#3E434E';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, tx, ty + 0.5);
    ctx.restore();
  }

  exportPNG() {
    this.render();
    return this.canvas.toDataURL('image/png');
  }
}
