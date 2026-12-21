import {
  OBJECT_TYPES,
  PRESETS,
  ROOM_TYPE_NAMES,
  getRoomDimensions,
  getTotalMetrics,
  resolveOverlaps,
  findFreeSlot
} from './presets.js';
import {
  WALL_OPTIONS,
  FLOOR_OPTIONS,
  FURNITURE_STYLES,
  LIGHT_PRESETS,
  getWallPreviewUrl,
  getFloorPreviewUrl
} from './textures.js';
import { ConstructorScene } from './scene.js';

const state = {
  step: 1,
  objectType: 'apartment',
  presetId: 'apt-2k',
  rooms: PRESETS.apartment.find(p => p.id === 'apt-2k').rooms(),
  selectedRoomId: 'r1',
  lightPreset: 'day',
  wallsCut: true,
  nextId: 100
};

const el = (id) => document.getElementById(id);

const scene = new ConstructorScene(el('canvas-wrap'), {
  onSelectRoom: (roomId) => {
    selectRoom(roomId);
  }
});

function getSelectedRoom() {
  return state.rooms.find(r => r.id === state.selectedRoomId) || state.rooms[0];
}

function setStep(stepNum) {
  state.step = stepNum;
  document.querySelectorAll('[data-step-tab]').forEach(btn => {
    const active = Number(btn.dataset.stepTab) === stepNum;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('[data-step-panel]').forEach(panel => {
    panel.classList.toggle('is-active', Number(panel.dataset.stepPanel) === stepNum);
  });
  if (stepNum === 3) renderSummary();
}

function selectRoom(roomId) {
  state.selectedRoomId = roomId;
  scene.rebuild(state.rooms, state.selectedRoomId, false);
  renderAllUI();
}

function loadPreset(objType, presetId) {
  state.objectType = objType;
  const list = PRESETS[objType];
  const preset = list.find(p => p.id === presetId) || list[0];
  state.presetId = preset.id;
  state.rooms = preset.rooms();
  state.selectedRoomId = state.rooms[0]?.id || null;
  scene.focusedRoomId = null;
  scene.rebuild(state.rooms, state.selectedRoomId, true);
  renderAllUI();
}

function renderObjectTypes() {
  const wrap = el('obj-type-grid');
  wrap.innerHTML = '';
  for (const obj of OBJECT_TYPES) {
    const btn = document.createElement('button');
    btn.className = 'seg-btn' + (state.objectType === obj.id ? ' is-active' : '');
    btn.textContent = obj.name;
    btn.addEventListener('click', () => loadPreset(obj.id, PRESETS[obj.id][0].id));
    wrap.appendChild(btn);
  }
}

function renderPresets() {
  const wrap = el('preset-list');
  wrap.innerHTML = '';
  for (const p of PRESETS[state.objectType]) {
    const btn = document.createElement('button');
    btn.className = 'preset-btn' + (state.presetId === p.id ? ' is-active' : '');
    btn.innerHTML = `<span class="preset-btn__name">${p.name}</span><span class="preset-btn__meta">${p.meta}</span>`;
    btn.addEventListener('click', () => loadPreset(state.objectType, p.id));
    wrap.appendChild(btn);
  }
}

function renderRoomChips(containerId) {
  const wrap = el(containerId);
  wrap.innerHTML = '';
  for (const r of state.rooms) {
    const d = getRoomDimensions(r);
    const btn = document.createElement('button');
    btn.className = 'room-chip' + (r.id === state.selectedRoomId ? ' is-active' : '');
    btn.textContent = `${r.name} · ${d.floorArea} м²`;
    btn.addEventListener('click', () => selectRoom(r.id));
    wrap.appendChild(btn);
  }
}

function renderRoomEditor() {
  const r = getSelectedRoom();
  if (!r) return;
  const dims = getRoomDimensions(r);
  const total = getTotalMetrics(state.rooms);

  el('rooms-count').textContent = String(total.count);
  el('total-area-label').textContent = `Общая: ${total.floorArea} м²`;
  el('hud-metrics').textContent = window.innerWidth <= 960
    ? `${total.count} комн. · ${total.floorArea} м²`
    : `${total.count} комн. · Пол ${total.floorArea} м² · Стены ${total.wallArea} м²`;
  el('selected-pill-text').textContent = `${r.name} · ${dims.floorArea} м²`;
  el('edit-room-name').textContent = r.name;
  el('edit-room-area').textContent = `${dims.floorArea} м²`;
  el('step2-room-title').textContent = r.name;

  el('btn-shape-rect').classList.toggle('is-active', r.shape === 'rect');
  el('btn-shape-L').classList.toggle('is-active', r.shape === 'L');
  el('chk-partition').checked = !!r.partition;
  el('btn-remove-room').disabled = state.rooms.length <= 1;

  el('inp-dim-w').value = String(dims.w);
  el('inp-dim-d').value = String(dims.d);
  el('inp-dim-area').value = String(dims.floorArea);
  el('inp-dim-h').value = String(dims.h);

  const lBox = el('dim-L-box');
  if (r.shape === 'L') {
    lBox.hidden = false;
    el('lbl-dim-w').textContent = 'Общая длина, м';
    el('lbl-dim-d').textContent = 'Общая ширина, м';
    el('inp-dim-w2').value = String(dims.w2);
    el('inp-dim-d2').value = String(dims.d2);
    el('dim-L-info').textContent =
      `Часть 1: ${dims.w}×${dims.d1} м (${dims.area1} м²) + Часть 2: ${dims.w2}×${dims.d2} м (${dims.area2} м²)`;
  } else {
    lBox.hidden = true;
    el('lbl-dim-w').textContent = 'Длина, м';
    el('lbl-dim-d').textContent = 'Ширина, м';
  }

  el('dim-summary-line').textContent = `Пол: ${dims.floorArea} м² · Стены: ${dims.wallArea} м² (потолок ${dims.h} м)`;
}

function renderFinishes() {
  const r = getSelectedRoom();
  if (!r) return;

  const paintWrap = el('wall-paint-grid');
  paintWrap.innerHTML = '';
  for (const opt of WALL_OPTIONS.filter(o => o.kind === 'paint')) {
    const btn = document.createElement('button');
    btn.className = 'swatch-btn' + (r.wall === opt.id ? ' is-active' : '');
    btn.innerHTML = `<span class="swatch-preview" style="background:${opt.color}"></span><span class="swatch-name">${opt.name}</span>`;
    btn.addEventListener('click', () => {
      r.wall = opt.id;
      scene.rebuild(state.rooms, state.selectedRoomId, false);
      renderFinishes();
    });
    paintWrap.appendChild(btn);
  }

  const paperWrap = el('wall-paper-grid');
  paperWrap.innerHTML = '';
  for (const opt of WALL_OPTIONS.filter(o => o.kind === 'wallpaper')) {
    const url = getWallPreviewUrl(opt.id);
    const btn = document.createElement('button');
    btn.className = 'swatch-btn' + (r.wall === opt.id ? ' is-active' : '');
    btn.innerHTML = `<span class="swatch-preview" style="background-image:url('${url}')"></span><span class="swatch-name">${opt.name}</span>`;
    btn.addEventListener('click', () => {
      r.wall = opt.id;
      scene.rebuild(state.rooms, state.selectedRoomId, false);
      renderFinishes();
    });
    paperWrap.appendChild(btn);
  }

  const floorWrap = el('floor-grid');
  floorWrap.innerHTML = '';
  for (const opt of FLOOR_OPTIONS) {
    const url = getFloorPreviewUrl(opt.id);
    const btn = document.createElement('button');
    btn.className = 'swatch-btn' + (r.floor === opt.id ? ' is-active' : '');
    btn.innerHTML = `<span class="swatch-preview" style="background-image:url('${url}')"></span><span class="swatch-name">${opt.name}</span>`;
    btn.addEventListener('click', () => {
      r.floor = opt.id;
      scene.rebuild(state.rooms, state.selectedRoomId, false);
      renderFinishes();
    });
    floorWrap.appendChild(btn);
  }

  const furnWrap = el('furniture-style-grid');
  furnWrap.innerHTML = '';
  for (const st of FURNITURE_STYLES) {
    const btn = document.createElement('button');
    btn.className = 'seg-btn' + (r.furniture === st.id ? ' is-active' : '');
    btn.textContent = st.name;
    btn.addEventListener('click', () => {
      r.furniture = st.id;
      scene.rebuild(state.rooms, state.selectedRoomId, false);
      renderFinishes();
    });
    furnWrap.appendChild(btn);
  }

  const lightWrap = el('light-preset-grid');
  lightWrap.innerHTML = '';
  for (const lp of LIGHT_PRESETS) {
    const btn = document.createElement('button');
    btn.className = 'seg-btn' + (state.lightPreset === lp.id ? ' is-active' : '');
    btn.textContent = lp.name;
    btn.addEventListener('click', () => {
      setLight(lp.id);
      renderFinishes();
    });
    lightWrap.appendChild(btn);
  }
}

function setLight(presetId) {
  state.lightPreset = presetId;
  scene.setLightPreset(presetId);
  const label = LIGHT_PRESETS.find(l => l.id === presetId)?.name || 'Дневной';
  el('btn-light-cycle').textContent = `Свет: ${label}`;
}

function buildSummaryText() {
  const objName = OBJECT_TYPES.find(o => o.id === state.objectType)?.name || '';
  const presetName = PRESETS[state.objectType].find(p => p.id === state.presetId)?.name || '';
  const total = getTotalMetrics(state.rooms);
  const lines = [
    `Объект: ${objName} (${presetName})`,
    `Комнат: ${total.count} · Общая площадь пола: ${total.floorArea} м² · Общая площадь стен: ${total.wallArea} м²`,
    ''
  ];
  for (const r of state.rooms) {
    const d = getRoomDimensions(r);
    const wName = WALL_OPTIONS.find(o => o.id === r.wall)?.name || r.wall;
    const fName = FLOOR_OPTIONS.find(o => o.id === r.floor)?.name || r.floor;
    const mName = FURNITURE_STYLES.find(o => o.id === r.furniture)?.name || r.furniture;
    const geom = r.shape === 'L'
      ? `Г-образная (часть 1: ${d.w}×${d.d1} м, часть 2: ${d.w2}×${d.d2} м)`
      : `Прямоугольная (${d.w}×${d.d} м)`;
    lines.push(
      `• ${r.name}: ${geom}, потолок ${d.h} м${r.partition ? ', перегородка' : ''} | Пол: ${d.floorArea} м², Стены: ${d.wallArea} м² | Стены: ${wName}; Пол: ${fName}; Мебель: ${mName}`
    );
  }
  return lines.join('\n');
}

function renderSummary() {
  const objName = OBJECT_TYPES.find(o => o.id === state.objectType)?.name || '';
  const presetName = PRESETS[state.objectType].find(p => p.id === state.presetId)?.name || '';
  const total = getTotalMetrics(state.rooms);

  el('summary-meta').innerHTML = `
    <div><span class="summary-stat__label">Объект</span><span class="summary-stat__val">${objName}</span></div>
    <div><span class="summary-stat__label">Планировка</span><span class="summary-stat__val">${presetName} (${total.count} комн.)</span></div>
    <div><span class="summary-stat__label">Площадь пола (всего)</span><span class="summary-stat__val">${total.floorArea} м²</span></div>
    <div><span class="summary-stat__label">Площадь стен (всего)</span><span class="summary-stat__val">${total.wallArea} м²</span></div>
  `;

  const wrap = el('summary-rooms');
  wrap.innerHTML = '';
  for (const r of state.rooms) {
    const d = getRoomDimensions(r);
    const wName = WALL_OPTIONS.find(o => o.id === r.wall)?.name || r.wall;
    const fName = FLOOR_OPTIONS.find(o => o.id === r.floor)?.name || r.floor;
    const mName = FURNITURE_STYLES.find(o => o.id === r.furniture)?.name || r.furniture;
    const geom = r.shape === 'L'
      ? `Г-образная: ${d.w}×${d.d1} м + ${d.w2}×${d.d2} м`
      : `${d.w}×${d.d} м`;
    const div = document.createElement('div');
    div.className = 'summary-room-item';
    div.innerHTML = `
      <div class="summary-room-item__head">
        <span>${r.name}</span>
        <span>Пол ${d.floorArea} м² · Стены ${d.wallArea} м²</span>
      </div>
      <div class="summary-room-item__line">${geom} · потолок ${d.h} м${r.partition ? ' · перегородка' : ''}</div>
      <div class="summary-room-item__line">Стены: ${wName} · Пол: ${fName} · Мебель: ${mName}</div>
    `;
    wrap.appendChild(div);
  }
}

function renderAllUI() {
  renderObjectTypes();
  renderPresets();
  renderRoomChips('room-chips');
  renderRoomChips('room-chips-step2');
  renderRoomEditor();
  renderFinishes();
  if (state.step === 3) renderSummary();
}

document.querySelectorAll('[data-step-tab]').forEach(btn => {
  btn.addEventListener('click', () => setStep(Number(btn.dataset.stepTab)));
});

el('btn-goto-step2').addEventListener('click', () => setStep(2));
el('btn-back-step1').addEventListener('click', () => setStep(1));
el('btn-goto-step3').addEventListener('click', () => setStep(3));
el('btn-back-step2').addEventListener('click', () => setStep(2));

el('btn-shape-rect').addEventListener('click', () => {
  const r = getSelectedRoom();
  if (!r) return;
  r.shape = 'rect';
  scene.rebuild(state.rooms, state.selectedRoomId, false);
  renderAllUI();
});

el('btn-shape-L').addEventListener('click', () => {
  const r = getSelectedRoom();
  if (!r) return;
  r.shape = 'L';
  r.cutW = Math.min(Math.max(+(r.w * 0.4).toFixed(1), 0.9), +(r.w - 1.2).toFixed(1));
  r.cutD = Math.min(Math.max(+(r.d * 0.4).toFixed(1), 0.9), +(r.d - 1.2).toFixed(1));
  scene.rebuild(state.rooms, state.selectedRoomId, false);
  renderAllUI();
});

el('chk-partition').addEventListener('change', (e) => {
  const r = getSelectedRoom();
  if (!r) return;
  r.partition = e.target.checked;
  scene.rebuild(state.rooms, state.selectedRoomId, false);
  renderAllUI();
});

function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

el('inp-dim-w').addEventListener('change', (e) => {
  const r = getSelectedRoom();
  if (!r) return;
  r.w = +clamp(parseFloat(e.target.value) || r.w, 1.5, 12).toFixed(1);
  if (r.shape === 'L') r.cutW = Math.min(r.cutW, +(r.w - 1.2).toFixed(1));
  resolveOverlaps(state.rooms, r.id);
  scene.rebuild(state.rooms, state.selectedRoomId, false);
  renderAllUI();
});

el('inp-dim-d').addEventListener('change', (e) => {
  const r = getSelectedRoom();
  if (!r) return;
  r.d = +clamp(parseFloat(e.target.value) || r.d, 1.5, 12).toFixed(1);
  if (r.shape === 'L') r.cutD = Math.min(r.cutD, +(r.d - 1.2).toFixed(1));
  resolveOverlaps(state.rooms, r.id);
  scene.rebuild(state.rooms, state.selectedRoomId, false);
  renderAllUI();
});

el('inp-dim-area').addEventListener('change', (e) => {
  const r = getSelectedRoom();
  if (!r) return;
  const targetArea = clamp(parseFloat(e.target.value) || (r.w * r.d), 2.5, 120);
  if (r.shape === 'L') {
    const cutArea = (r.cutW || 0) * (r.cutD || 0);
    r.d = +clamp((targetArea + cutArea) / r.w, Math.max(2.2, (r.cutD || 0.8) + 1.2), 12).toFixed(1);
  } else {
    r.d = +clamp(targetArea / r.w, 1.5, 12).toFixed(1);
  }
  resolveOverlaps(state.rooms, r.id);
  scene.rebuild(state.rooms, state.selectedRoomId, false);
  renderAllUI();
});

el('inp-dim-h').addEventListener('change', (e) => {
  const r = getSelectedRoom();
  if (!r) return;
  r.ceilingH = +clamp(parseFloat(e.target.value) || 2.7, 2.1, 4.5).toFixed(1);
  scene.rebuild(state.rooms, state.selectedRoomId, false);
  renderAllUI();
});

el('inp-dim-w2').addEventListener('change', (e) => {
  const r = getSelectedRoom();
  if (!r || r.shape !== 'L') return;
  const w2 = clamp(parseFloat(e.target.value) || (r.w * 0.58), 1.0, +(r.w - 0.8).toFixed(1));
  r.cutW = +(r.w - w2).toFixed(1);
  scene.rebuild(state.rooms, state.selectedRoomId, false);
  renderAllUI();
});

el('inp-dim-d2').addEventListener('change', (e) => {
  const r = getSelectedRoom();
  if (!r || r.shape !== 'L') return;
  const d2 = clamp(parseFloat(e.target.value) || (r.d * 0.42), 0.8, +(r.d - 1.2).toFixed(1));
  r.cutD = +d2.toFixed(1);
  scene.rebuild(state.rooms, state.selectedRoomId, false);
  renderAllUI();
});

el('btn-add-room').addEventListener('click', () => {
  const type = el('add-room-type').value;
  const baseName = ROOM_TYPE_NAMES[type] || 'Комната';
  const countSame = state.rooms.filter(r => r.type === type).length;
  const w = type === 'bath' ? 2.4 : 3.6;
  const d = type === 'bath' ? 2.2 : 3.4;
  const slot = findFreeSlot(state.rooms, w, d);
  const newRoom = {
    id: 'r' + (++state.nextId),
    name: countSame ? `${baseName} ${countSame + 1}` : baseName,
    type,
    x: slot.x,
    z: slot.z,
    w,
    d,
    ceilingH: state.rooms[0]?.ceilingH ?? 2.7,
    shape: 'rect',
    cutW: +(w * 0.42).toFixed(1),
    cutD: +(d * 0.42).toFixed(1),
    partition: false,
    wall: type === 'bath' ? 'paint-warm-gray' : 'paint-warm-white',
    floor: type === 'bath' ? 'tile-marble' : 'laminate-light',
    furniture: 'modern'
  };
  state.rooms.push(newRoom);
  state.selectedRoomId = newRoom.id;
  scene.rebuild(state.rooms, state.selectedRoomId, true);
  renderAllUI();
});

el('btn-remove-room').addEventListener('click', () => {
  if (state.rooms.length <= 1) return;
  state.rooms = state.rooms.filter(r => r.id !== state.selectedRoomId);
  state.selectedRoomId = state.rooms[0].id;
  scene.rebuild(state.rooms, state.selectedRoomId, true);
  renderAllUI();
});

el('btn-apply-all').addEventListener('click', () => {
  const r = getSelectedRoom();
  if (!r) return;
  for (const item of state.rooms) {
    item.wall = r.wall;
    item.floor = r.floor;
    item.furniture = r.furniture;
  }
  scene.rebuild(state.rooms, state.selectedRoomId, false);
  renderAllUI();
});

function setActiveViewBtn(id) {
  ['btn-view-iso', 'btn-view-focus', 'btn-view-top'].forEach(bid => {
    el(bid).classList.toggle('is-active', bid === id);
  });
}

el('btn-view-iso').addEventListener('click', () => {
  setActiveViewBtn('btn-view-iso');
  scene.setViewIso(false);
});

el('btn-view-focus').addEventListener('click', () => {
  setActiveViewBtn('btn-view-focus');
  scene.focusRoom(state.selectedRoomId, false);
});

el('btn-view-top').addEventListener('click', () => {
  setActiveViewBtn('btn-view-top');
  scene.setViewTop(false);
});

el('btn-walls-cut').addEventListener('click', () => {
  state.wallsCut = !state.wallsCut;
  el('btn-walls-cut').classList.toggle('is-active', state.wallsCut);
  el('btn-walls-cut').textContent = state.wallsCut ? 'Разрез стен' : 'Полные стены';
  scene.setWallsCut(state.wallsCut);
});

el('btn-light-cycle').addEventListener('click', () => {
  const idx = LIGHT_PRESETS.findIndex(l => l.id === state.lightPreset);
  const next = LIGHT_PRESETS[(idx + 1) % LIGHT_PRESETS.length];
  setLight(next.id);
  renderFinishes();
});

el('demo-lead-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = (el('lead-name').value || '').trim() || 'не указано';
  const phone = (el('lead-phone').value || '').trim() || 'не указан';
  const total = getTotalMetrics(state.rooms);
  const box = el('demo-result');
  box.hidden = false;
  box.textContent = `Демо-режим: заявка не отправляется. Сводка собрана (${total.count} комн., пол ${total.floorArea} м², стены ${total.wallArea} м²; контакт: ${name}, ${phone}).`;
});

el('btn-copy-summary').addEventListener('click', async () => {
  const text = buildSummaryText();
  try {
    await navigator.clipboard.writeText(text);
    el('btn-copy-summary').textContent = 'Скопировано!';
    setTimeout(() => { el('btn-copy-summary').textContent = 'Скопировать сводку'; }, 1500);
  } catch {
    el('btn-copy-summary').textContent = 'Сводка готова';
  }
});

window.__CONSTRUCTOR__ = {
  loadPreset,
  selectRoom,
  setStep,
  focusRoom: (id) => { setActiveViewBtn('btn-view-focus'); scene.focusRoom(id || state.selectedRoomId, true); },
  setViewIso: () => { setActiveViewBtn('btn-view-iso'); scene.setViewIso(true); },
  setViewTop: () => { setActiveViewBtn('btn-view-top'); scene.setViewTop(true); },
  getFps: () => scene.getFps(),
  getState: () => ({
    objectType: state.objectType,
    presetId: state.presetId,
    selectedRoomId: state.selectedRoomId,
    roomsCount: state.rooms.length,
    metrics: getTotalMetrics(state.rooms)
  })
};

scene.rebuild(state.rooms, state.selectedRoomId, true);
renderAllUI();
