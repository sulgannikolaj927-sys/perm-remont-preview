import { EditorStore, TEMPLATES } from './state.js';
import { Editor2D } from './editor2d.js';
import { Scene3D } from './scene3d.js';
import { CATALOG_CATEGORIES, CATALOG_ITEMS } from './catalog.js';
import { computeProjectMetrics, getWallEndpoints } from './geometry.js';
import { WALL_OPTIONS, FLOOR_OPTIONS, LIGHT_PRESETS, getWallPreviewUrl, getFloorPreviewUrl } from './textures.js';

const el = (id) => document.getElementById(id);

let viewMode = '2d'; // '2d' | 'split' | '3d'
let sidePanelMode = 'inspector'; // 'inspector' | 'catalog' | 'templates'
let catalogCategory = 'all';
let catalogQuery = '';
let toastTimer = null;

function showToast(msg) {
  const t = el('stage-toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 2200);
}

const store = new EditorStore(() => {
  onStoreChange();
});

const editor2d = new Editor2D(el('canvas-2d'), store, {
  onToolChange: (tool) => syncToolbarActive(tool),
  onToast: showToast
});

const scene3d = new Scene3D(el('canvas-3d'), store);

function isMobile() {
  return window.innerWidth <= 900;
}

function openInspectorDrawer() {
  el('inspector').classList.add('is-open');
}

function closeInspectorDrawer() {
  el('inspector').classList.remove('is-open');
}

function onStoreChange() {
  editor2d.render();
  if (viewMode !== '2d') scene3d.rebuild(false);
  updateHudAndButtons();
  if (store.selection) {
    sidePanelMode = 'inspector';
    if (isMobile()) openInspectorDrawer();
  }
  renderInspector();
}

function updateHudAndButtons() {
  const m = computeProjectMetrics({ ...store.data, rooms: store.rooms });
  el('hud-metrics').textContent = isMobile() ? `${m.roomsCount} комн. · ${m.totalFloor} м²` : `${m.roomsCount} комн. · Пол ${m.totalFloor} м² · Стены ${m.totalWall} м²`;
  el('btn-undo').disabled = store.undoStack.length === 0;
  el('btn-redo').disabled = store.redoStack.length === 0;
  el('btn-finish-wall').hidden = !(editor2d.tool === 'wall' && editor2d.wallChainStart);
}

function setViewMode(mode) {
  if (isMobile() && mode === 'split') mode = '3d';
  viewMode = mode;
  el('stage').dataset.viewMode = mode;
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('is-active', b.dataset.view === mode));
  requestAnimationFrame(() => {
    if (mode !== '3d') { editor2d.resize(); editor2d.fitToPlan(); }
    if (mode !== '2d') {
      scene3d.resize();
      scene3d.rebuild(true);
    }
  });
}

function syncToolbarActive(tool, panel = null) {
  document.querySelectorAll('.tool-btn').forEach(b => {
    const active = panel ? b.dataset.panel === panel : b.dataset.tool === tool;
    b.classList.toggle('is-active', active);
  });
}

function renderInspector() {
  const titleEl = el('inspector-title');
  const body = el('inspector-body');
  body.innerHTML = '';

  if (sidePanelMode === 'catalog') {
    titleEl.textContent = 'Каталог мебели и сантехники';
    renderCatalogPanel(body);
    return;
  }

  if (sidePanelMode === 'templates') {
    titleEl.textContent = 'Шаблоны планировок';
    renderTemplatesPanel(body);
    return;
  }

  const sel = store.selection;
  if (!sel) {
    titleEl.textContent = 'Параметры проекта';
    renderProjectOverview(body);
    return;
  }

  if (sel.type === 'wall') {
    titleEl.textContent = 'Выделена стена';
    renderWallInspector(body, sel.id);
  } else if (sel.type === 'node') {
    titleEl.textContent = 'Угол стены';
    const n = store.data.nodes.find(x => x.id === sel.id);
    if (n) {
      body.innerHTML = `
        <div class="stat-card">Координаты угла: <b>X = ${n.x.toFixed(2)} м</b>, <b>Y = ${n.y.toFixed(2)} м</b>.<br>Тяните точку на плане, чтобы изменить форму комнат.</div>
      `;
    }
  } else if (sel.type === 'opening') {
    titleEl.textContent = 'Дверь / окно';
    renderOpeningInspector(body, sel.id);
  } else if (sel.type === 'item') {
    titleEl.textContent = 'Предмет мебели';
    renderItemInspector(body, sel.id);
  } else if (sel.type === 'room') {
    titleEl.textContent = 'Комната и отделка';
    renderRoomInspector(body, sel.id);
  }
}

function renderProjectOverview(body) {
  const m = computeProjectMetrics({ ...store.data, rooms: store.rooms });
  body.innerHTML = `
    <div class="stat-card">
      <b>Комнат:</b> ${m.roomsCount}<br>
      <b>Площадь пола:</b> ${m.totalFloor} м²<br>
      <b>Площадь стен (без проёмов):</b> ${m.totalWall} м²
    </div>
    <div class="field">
      <span>Высота потолка, м</span>
      <input type="number" class="inp" id="inp-ceiling" step="0.1" min="2.1" max="4.5" value="${store.data.ceilingH}">
    </div>
    <div>
      <div class="sec-lbl">Освещение в 3D</div>
      <div class="seg-grid seg-grid--3" id="ov-lights"></div>
    </div>
    <div class="btn-row">
      <button class="btn-outline" id="ov-blank">Чистый лист</button>
      <button class="btn-outline" id="ov-png">Экспорт PNG</button>
    </div>
    <div class="stat-card">
      <b>Подсказка:</b> нажмите на любую стену, дверь, комнату или мебель, чтобы перетащить, изменить размер или удалить.
    </div>
  `;
  body.querySelector('#inp-ceiling').addEventListener('change', (e) => {
    store.setCeilingH(parseFloat(e.target.value) || 2.7);
  });
  const lw = body.querySelector('#ov-lights');
  for (const lp of LIGHT_PRESETS) {
    const b = document.createElement('button');
    b.className = 'seg-btn' + (store.data.lightPreset === lp.id ? ' is-active' : '');
    b.textContent = lp.name;
    b.addEventListener('click', () => store.setLightPreset(lp.id));
    lw.appendChild(b);
  }
  body.querySelector('#ov-blank').addEventListener('click', () => {
    store.loadTemplate('blank');
    editor2d.fitToPlan();
    showToast('Чистый лист — выберите инструмент «Стена»');
  });
  body.querySelector('#ov-png').addEventListener('click', downloadPng);
}

function renderWallInspector(body, wallId) {
  const w = store.data.walls.find(x => x.id === wallId);
  if (!w) return;
  const nodeMap = new Map(store.data.nodes.map(n => [n.id, n]));
  const ep = getWallEndpoints(w, nodeMap);
  const len = ep ? ep.len.toFixed(2) : '0.00';

  body.innerHTML = `
    <div class="inp-row">
      <label class="field"><span>Длина стены, м</span><input type="number" class="inp" id="w-len" step="0.1" min="0.4" max="25" value="${len}"></label>
      <label class="field"><span>Толщина, м</span><input type="number" class="inp" id="w-th" step="0.02" min="0.08" max="0.4" value="${w.thickness}"></label>
    </div>
    <div>
      <div class="sec-lbl">Добавить на эту стену</div>
      <div class="seg-grid seg-grid--2">
        <button class="seg-btn" id="w-add-door">+ Дверь</button>
        <button class="seg-btn" id="w-add-win">+ Окно</button>
        <button class="seg-btn" id="w-add-slide">+ Раздвижная</button>
        <button class="seg-btn" id="w-add-arch">+ Проём / арка</button>
      </div>
    </div>
    <button class="btn-danger" id="btn-del-obj">Удалить стену</button>
  `;
  body.querySelector('#w-len').addEventListener('change', (e) => store.setWallLength(wallId, parseFloat(e.target.value) || 1));
  body.querySelector('#w-th').addEventListener('change', (e) => store.setWallThickness(wallId, parseFloat(e.target.value) || 0.14));
  body.querySelector('#w-add-door').addEventListener('click', () => store.addOpening(wallId, 'door', 0.5));
  body.querySelector('#w-add-win').addEventListener('click', () => store.addOpening(wallId, 'window', 0.5));
  body.querySelector('#w-add-slide').addEventListener('click', () => store.addOpening(wallId, 'sliding', 0.5));
  body.querySelector('#w-add-arch').addEventListener('click', () => store.addOpening(wallId, 'arch', 0.5));
  body.querySelector('#btn-del-obj').addEventListener('click', () => {
    store.deleteWall(wallId);
    if (isMobile()) closeInspectorDrawer();
  });
}

function renderOpeningInspector(body, opId) {
  const op = store.data.openings.find(x => x.id === opId);
  if (!op) return;
  const types = [
    { id: 'door', name: 'Распашная' },
    { id: 'sliding', name: 'Раздвижная' },
    { id: 'arch', name: 'Проём' },
    { id: 'window', name: 'Окно' }
  ];
  body.innerHTML = `
    <div>
      <div class="sec-lbl">Тип проёма</div>
      <div class="seg-grid seg-grid--2" id="op-types"></div>
    </div>
    <div class="inp-row">
      <label class="field"><span>Ширина, м</span><input type="number" class="inp" id="op-w" step="0.05" min="0.5" max="4" value="${op.width}"></label>
      <label class="field"><span>Высота, м</span><input type="number" class="inp" id="op-h" step="0.05" min="0.5" max="2.8" value="${op.height}"></label>
    </div>
    ${op.type === 'door' ? `
    <div class="btn-row">
      <button class="btn-outline" id="op-swing">Сторона открывания</button>
      <button class="btn-outline" id="op-flip">Петли слева/справа</button>
    </div>` : ''}
    <button class="btn-danger" id="btn-del-obj">Удалить ${op.type === 'window' ? 'окно' : 'дверь'}</button>
  `;
  const tw = body.querySelector('#op-types');
  for (const t of types) {
    const b = document.createElement('button');
    b.className = 'seg-btn' + (op.type === t.id ? ' is-active' : '');
    b.textContent = t.name;
    b.addEventListener('click', () => store.updateOpening(opId, { type: t.id }));
    tw.appendChild(b);
  }
  body.querySelector('#op-w').addEventListener('change', (e) => store.updateOpening(opId, { width: Math.max(0.5, Math.min(4, parseFloat(e.target.value) || 0.9)) }));
  body.querySelector('#op-h').addEventListener('change', (e) => store.updateOpening(opId, { height: Math.max(0.5, Math.min(2.8, parseFloat(e.target.value) || 2.1)) }));
  body.querySelector('#op-swing')?.addEventListener('click', () => store.updateOpening(opId, { swing: -(op.swing || 1) }));
  body.querySelector('#op-flip')?.addEventListener('click', () => store.updateOpening(opId, { flip: -(op.flip || 1) }));
  body.querySelector('#btn-del-obj').addEventListener('click', () => {
    store.deleteOpening(opId);
    if (isMobile()) closeInspectorDrawer();
  });
}

function renderItemInspector(body, itemId) {
  const it = store.data.items.find(x => x.id === itemId);
  if (!it) return;
  const deg = Math.round(((it.rot || 0) * 180) / Math.PI);
  body.innerHTML = `
    <div class="btn-row" style="align-items:center;justify-content:space-between;">
      <b style="font-size:13px;">${it.name}</b>
      <button class="btn-danger" id="btn-del-obj" style="width:auto;min-height:44px;padding:0 14px;">Удалить</button>
    </div>
    <div class="inp-row">
      <label class="field"><span>Ширина, м</span><input type="number" class="inp" id="it-w" step="0.05" min="0.3" max="6" value="${it.w}"></label>
      <label class="field"><span>Глубина, м</span><input type="number" class="inp" id="it-d" step="0.05" min="0.3" max="6" value="${it.d}"></label>
    </div>
    <div>
      <div class="sec-lbl">Поворот (${deg}°)</div>
      <div class="btn-row">
        <button class="btn-outline" id="it-rot-l">↺ −90°</button>
        <button class="btn-outline" id="it-rot-r">↻ +90°</button>
      </div>
    </div>
    <div>
      <div class="sec-lbl">Стиль мебели</div>
      <div class="seg-grid seg-grid--2">
        <button class="seg-btn ${it.style === 'modern' ? 'is-active' : ''}" id="it-st-mod">Светлый</button>
        <button class="seg-btn ${it.style === 'loft' ? 'is-active' : ''}" id="it-st-loft">Тёмный лофт</button>
      </div>
    </div>
    <div class="btn-row">
      <button class="btn-outline" id="it-dup">Дублировать</button>
    </div>
  `;
  body.querySelector('#it-w').addEventListener('change', (e) => store.updateItem(itemId, { w: Math.max(0.3, Math.min(6, parseFloat(e.target.value) || it.w)) }));
  body.querySelector('#it-d').addEventListener('change', (e) => store.updateItem(itemId, { d: Math.max(0.3, Math.min(6, parseFloat(e.target.value) || it.d)) }));
  body.querySelector('#it-rot-l').addEventListener('click', () => store.updateItem(itemId, { rot: (it.rot || 0) - Math.PI / 2 }));
  body.querySelector('#it-rot-r').addEventListener('click', () => store.updateItem(itemId, { rot: (it.rot || 0) + Math.PI / 2 }));
  body.querySelector('#it-st-mod').addEventListener('click', () => store.updateItem(itemId, { style: 'modern' }));
  body.querySelector('#it-st-loft').addEventListener('click', () => store.updateItem(itemId, { style: 'loft' }));
  body.querySelector('#it-dup').addEventListener('click', () => store.duplicateItem(itemId));
  body.querySelector('#btn-del-obj').addEventListener('click', () => {
    store.deleteItem(itemId);
    if (isMobile()) closeInspectorDrawer();
  });
}

function renderRoomInspector(body, roomKey) {
  const r = store.rooms.find(x => x.key === roomKey);
  if (!r) return;
  const m = computeProjectMetrics({ ...store.data, rooms: store.rooms });
  const rs = m.roomStats.find(x => x.key === roomKey);

  body.innerHTML = `
    <label class="field">
      <span>Название комнаты</span>
      <input type="text" class="inp" id="rm-name" value="${r.name}">
    </label>
    <div class="stat-card">
      <b>Площадь пола:</b> ${rs?.floorArea ?? r.area} м²<br>
      <b>Площадь стен:</b> ${rs?.wallArea ?? 0} м² (потолок ${store.data.ceilingH} м)
    </div>
    <div>
      <div class="sec-lbl">Стены — краска и обои</div>
      <div class="swatch-grid swatch-grid--3" id="rm-walls"></div>
    </div>
    <div>
      <div class="sec-lbl">Напольное покрытие</div>
      <div class="swatch-grid swatch-grid--2" id="rm-floors"></div>
    </div>
    <button class="btn-outline" id="rm-apply-all">Применить отделку ко всем комнатам</button>
    <button class="btn-danger" id="btn-del-obj">Удалить комнату</button>
  `;
  body.querySelector('#rm-name').addEventListener('change', (e) => {
    store.updateRoomMeta(roomKey, { name: e.target.value.trim() || 'Комната' });
  });
  const ww = body.querySelector('#rm-walls');
  for (const opt of WALL_OPTIONS) {
    const b = document.createElement('button');
    b.className = 'swatch' + (r.wall === opt.id ? ' is-active' : '');
    const bg = opt.kind === 'paint' ? `background:${opt.color}` : `background-image:url('${getWallPreviewUrl(opt.id)}')`;
    b.innerHTML = `<span class="swatch__box" style="${bg}"></span><span class="swatch__txt">${opt.name}</span>`;
    b.addEventListener('click', () => store.updateRoomMeta(roomKey, { wall: opt.id }));
    ww.appendChild(b);
  }
  const fw = body.querySelector('#rm-floors');
  for (const opt of FLOOR_OPTIONS) {
    const b = document.createElement('button');
    b.className = 'swatch' + (r.floor === opt.id ? ' is-active' : '');
    b.innerHTML = `<span class="swatch__box" style="background-image:url('${getFloorPreviewUrl(opt.id)}')"></span><span class="swatch__txt">${opt.name}</span>`;
    b.addEventListener('click', () => store.updateRoomMeta(roomKey, { floor: opt.id }));
    fw.appendChild(b);
  }
  body.querySelector('#rm-apply-all').addEventListener('click', () => {
    store.applyRoomFinishToAll(roomKey);
    showToast('Отделка применена ко всем комнатам');
  });
  body.querySelector('#btn-del-obj').addEventListener('click', () => {
    store.deleteRoom(roomKey);
    if (isMobile()) closeInspectorDrawer();
  });
}

function renderCatalogPanel(body) {
  body.innerHTML = `
    <input type="search" class="inp" id="cat-search" placeholder="Поиск мебели (диван, кровать, ванна...)" value="${catalogQuery}">
    <div class="cat-chips" id="cat-chips"></div>
    <div class="catalog-list" id="cat-list"></div>
  `;
  body.querySelector('#cat-search').addEventListener('input', (e) => {
    catalogQuery = e.target.value.toLowerCase().trim();
    renderCatalogItems(body.querySelector('#cat-list'));
  });
  const cw = body.querySelector('#cat-chips');
  for (const c of CATALOG_CATEGORIES) {
    const b = document.createElement('button');
    b.className = 'cat-chip' + (catalogCategory === c.id ? ' is-active' : '');
    b.textContent = c.name;
    b.addEventListener('click', () => {
      catalogCategory = c.id;
      renderCatalogPanel(body);
    });
    cw.appendChild(b);
  }
  renderCatalogItems(body.querySelector('#cat-list'));
}

function renderCatalogItems(listEl) {
  listEl.innerHTML = '';
  const filtered = CATALOG_ITEMS.filter(it => {
    const catOk = catalogCategory === 'all' || it.cat === catalogCategory;
    const qOk = !catalogQuery || it.name.toLowerCase().includes(catalogQuery);
    return catOk && qOk;
  });
  for (const it of filtered) {
    const btn = document.createElement('button');
    btn.className = 'cat-item';
    btn.innerHTML = `
      <div>
        <div class="cat-item__name">${it.name}</div>
        <div class="cat-item__dim">${it.w} × ${it.d} м</div>
      </div>
      <span class="cat-item__add">+ Добавить</span>
    `;
    btn.addEventListener('click', () => {
      // Ставим предмет в центр выбранной или первой комнаты (или в центр экрана)
      let tx = 2.0, ty = 2.0;
      const selRoom = store.selection?.type === 'room' ? store.rooms.find(r => r.key === store.selection.id) : store.rooms[0];
      if (selRoom) { tx = selRoom.centroid.x; ty = selRoom.centroid.y; }
      else {
        const c = editor2d.screenToWorld(editor2d.viewW / 2, editor2d.viewH / 2);
        tx = c.x; ty = c.y;
      }
      store.addItem(it.id, tx, ty);
      sidePanelMode = 'inspector';
      syncToolbarActive('select');
      editor2d.setTool('select');
      showToast(`Добавлено: ${it.name}`);
      renderInspector();
    });
    listEl.appendChild(btn);
  }
}

function renderTemplatesPanel(body) {
  body.innerHTML = `<div class="catalog-list" id="tpl-list"></div>`;
  const list = body.querySelector('#tpl-list');
  for (const t of TEMPLATES) {
    const btn = document.createElement('button');
    btn.className = 'cat-item';
    btn.innerHTML = `
      <div>
        <div class="cat-item__name">${t.name}</div>
        <div class="cat-item__dim">${t.meta}</div>
      </div>
      <span class="cat-item__add">Выбрать</span>
    `;
    btn.addEventListener('click', () => {
      store.loadTemplate(t.id);
      editor2d.fitToPlan();
      if (viewMode !== '2d') scene3d.rebuild(true);
      sidePanelMode = 'inspector';
      if (isMobile()) closeInspectorDrawer();
      showToast(`Загружен шаблон: ${t.name}`);
      renderInspector();
    });
    list.appendChild(btn);
  }
}

function buildSummaryText() {
  const m = computeProjectMetrics({ ...store.data, rooms: store.rooms });
  const lines = [
    `Сводка проекта для сметы (Ключ59)`,
    `Комнат: ${m.roomsCount} · Площадь пола: ${m.totalFloor} м² · Площадь стен (без проёмов): ${m.totalWall} м² · Потолок: ${m.ceilingH} м`,
    '',
    'Помещения:'
  ];
  for (const r of store.rooms) {
    const rs = m.roomStats.find(x => x.key === r.key);
    const wName = WALL_OPTIONS.find(o => o.id === r.wall)?.name || r.wall;
    const fName = FLOOR_OPTIONS.find(o => o.id === r.floor)?.name || r.floor;
    lines.push(`• ${r.name}: пол ${rs?.floorArea} м², стены ${rs?.wallArea} м² | Стены: ${wName}; Пол: ${fName}`);
  }
  lines.push('', `Проёмы (${store.data.openings.length} шт.):`);
  const opNames = { door: 'Дверь распашная', sliding: 'Дверь раздвижная', arch: 'Проём / арка', window: 'Окно' };
  for (const op of store.data.openings) {
    lines.push(`• ${opNames[op.type] || op.type}: ${op.width} × ${op.height} м`);
  }
  lines.push('', `Мебель и сантехника (${store.data.items.length} шт.):`);
  for (const it of store.data.items) {
    lines.push(`• ${it.name} (${it.w} × ${it.d} м, ${it.style === 'loft' ? 'тёмный лофт' : 'светлый'})`);
  }
  return lines.join('\n');
}

function openSummaryModal() {
  const m = computeProjectMetrics({ ...store.data, rooms: store.rooms });
  const opNames = { door: 'Дверь распашная', sliding: 'Дверь раздвижная', arch: 'Проём', window: 'Окно' };
  const roomsHtml = store.rooms.map(r => {
    const rs = m.roomStats.find(x => x.key === r.key);
    const wName = WALL_OPTIONS.find(o => o.id === r.wall)?.name || r.wall;
    const fName = FLOOR_OPTIONS.find(o => o.id === r.floor)?.name || r.floor;
    return `<div class="sum-row"><b>${r.name}</b> — Пол: <b>${rs?.floorArea} м²</b> · Стены: <b>${rs?.wallArea} м²</b><br>Отделка: ${wName}, ${fName}</div>`;
  }).join('') || '<div class="sum-row">Замкнутых комнат пока нет</div>';

  const opHtml = store.data.openings.map(o => `${opNames[o.type]} (${o.width}×${o.height} м)`).join(', ') || 'нет';
  const itHtml = store.data.items.map(i => `${i.name} (${i.w}×${i.d} м)`).join(', ') || 'нет';

  el('summary-body').innerHTML = `
    <div class="sum-grid">
      <div><small>Площадь пола</small><strong>${m.totalFloor} м²</strong></div>
      <div><small>Площадь стен</small><strong>${m.totalWall} м²</strong></div>
      <div><small>Комнат / потолок</small><strong>${m.roomsCount} · ${m.ceilingH} м</strong></div>
    </div>
    <div class="sum-list">${roomsHtml}</div>
    <div class="sum-row"><b>Проёмы (${store.data.openings.length}):</b> ${opHtml}</div>
    <div class="sum-row"><b>Мебель и сантехника (${store.data.items.length}):</b> ${itHtml}</div>
  `;
  el('demo-result').hidden = true;
  el('summary-modal').hidden = false;
}

function downloadPng() {
  const url = editor2d.exportPNG();
  const a = document.createElement('a');
  a.href = url;
  a.download = 'plan-kluch59.png';
  a.click();
  showToast('План сохранён в PNG');
}

// --- Bindings ---
document.querySelectorAll('[data-view]').forEach(btn => {
  btn.addEventListener('click', () => setViewMode(btn.dataset.view));
});

document.querySelectorAll('.tool-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const tool = btn.dataset.tool;
    const panel = btn.dataset.panel;
    if (panel) {
      sidePanelMode = panel;
      syncToolbarActive(null, panel);
      renderInspector();
      if (isMobile()) openInspectorDrawer();
      return;
    }
    sidePanelMode = 'inspector';
    editor2d.setTool(tool);
    syncToolbarActive(tool);
    if (viewMode === '3d') setViewMode('2d');
    if (isMobile()) closeInspectorDrawer();
    if (tool === 'wall') showToast('Кликайте по точкам, чтобы нарисовать стены');
    if (tool === 'door') showToast('Нажмите на стену, чтобы поставить дверь');
    if (tool === 'window') showToast('Нажмите на стену, чтобы поставить окно');
    updateHudAndButtons();
  });
});

el('btn-undo').addEventListener('click', () => store.undo());
el('btn-redo').addEventListener('click', () => store.redo());
el('btn-open-templates').addEventListener('click', () => {
  sidePanelMode = 'templates';
  syncToolbarActive(null, 'templates');
  renderInspector();
  if (isMobile()) openInspectorDrawer();
});
el('btn-blank').addEventListener('click', () => {
  store.loadTemplate('blank');
  editor2d.fitToPlan();
  showToast('Чистый лист готов');
});
el('btn-export-png').addEventListener('click', downloadPng);
el('btn-open-summary').addEventListener('click', openSummaryModal);
el('btn-close-modal').addEventListener('click', () => { el('summary-modal').hidden = true; });
el('btn-close-inspector').addEventListener('click', () => {
  closeInspectorDrawer();
  sidePanelMode = 'inspector';
  syncToolbarActive(editor2d.tool);
});
el('btn-fit-2d').addEventListener('click', () => editor2d.fitToPlan());
el('btn-finish-wall').addEventListener('click', () => {
  editor2d.finishWallChain();
  updateHudAndButtons();
});

el('btn-3d-cut').addEventListener('click', () => {
  scene3d.setWallsCut(!scene3d.wallsCut);
  el('btn-3d-cut').classList.toggle('is-active', scene3d.wallsCut);
  el('btn-3d-cut').textContent = scene3d.wallsCut ? 'Разрез стен' : 'Полные стены';
});
el('btn-3d-light').addEventListener('click', () => {
  const idx = LIGHT_PRESETS.findIndex(l => l.id === store.data.lightPreset);
  const next = LIGHT_PRESETS[(idx + 1) % LIGHT_PRESETS.length];
  store.setLightPreset(next.id);
  el('btn-3d-light').textContent = `Свет: ${next.name}`;
});
el('btn-3d-fit').addEventListener('click', () => scene3d.fitCamera());

el('demo-lead-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const m = computeProjectMetrics({ ...store.data, rooms: store.rooms });
  const box = el('demo-result');
  box.hidden = false;
  box.textContent = `Демо-режим: заявка не отправляется. Сводка сформирована (пол ${m.totalFloor} м², стены ${m.totalWall} м², проёмов: ${store.data.openings.length}, мебели: ${store.data.items.length}).`;
});

el('btn-copy-summary').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(buildSummaryText());
    el('btn-copy-summary').textContent = 'Скопировано!';
    setTimeout(() => { el('btn-copy-summary').textContent = 'Скопировать сводку'; }, 1500);
  } catch {
    el('btn-copy-summary').textContent = 'Готово';
  }
});

// Keyboard shortcuts (Ctrl+Z, Ctrl+Y, Delete, Escape)
window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    e.preventDefault();
    store.undo();
  } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
    e.preventDefault();
    store.redo();
  } else if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault();
    store.deleteSelected();
  } else if (e.key === 'Escape') {
    editor2d.finishWallChain();
    editor2d.setTool('select');
    syncToolbarActive('select');
    store.setSelection(null);
  }
});

window.addEventListener('resize', () => {
  editor2d.resize();
  if (viewMode !== '2d') scene3d.resize();
});

window.__EDITOR__ = {
  store,
  editor2d,
  scene3d,
  setViewMode,
  openCatalog: () => { sidePanelMode = 'catalog'; syncToolbarActive(null, 'catalog'); renderInspector(); if (isMobile()) openInspectorDrawer(); },
  openSummary: openSummaryModal,
  getMetrics: () => computeProjectMetrics({ ...store.data, rooms: store.rooms }),
  worldToCanvas: (wx, wy) => {
    const r = el('canvas-2d').getBoundingClientRect();
    const p = editor2d.worldToScreen(wx, wy);
    return { x: r.left + p.x, y: r.top + p.y };
  }
};

setViewMode('2d');
onStoreChange();
