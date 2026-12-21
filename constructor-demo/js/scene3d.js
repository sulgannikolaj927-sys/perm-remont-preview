import * as THREE from '../vendor/three.module.min.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { getWallMaterial, getFloorMaterial } from './textures.js';
import { getWallEndpoints } from './geometry.js';
import { buildItem3D } from './catalog.js';

const FLOOR_TOP = 0.025;
const SLAB_DEPTH = 0.16;

export class Scene3D {
  constructor(container, store) {
    this.container = container;
    this.store = store;
    this.wallsCut = true;
    this.pickMeshes = [];

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#F2EFE9');

    const w = Math.max(container.clientWidth, 260);
    const h = Math.max(container.clientHeight, 260);
    this.frustumSize = 14;
    const aspect = w / h;

    this.camera = new THREE.OrthographicCamera(
      (-this.frustumSize * aspect) / 2,
      (this.frustumSize * aspect) / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      -60,
      120
    );
    this.camera.position.set(14, 14, 14);
    this.camera.updateProjectionMatrix();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2.12;
    this.controls.minZoom = 0.55;
    this.controls.maxZoom = 3.8;

    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);

    this._initLights();
    this._initGround();
    this._initPick();

    this.matSlab = new THREE.MeshStandardMaterial({ color: 0x262A33, roughness: 0.85 });
    this.matWallDefault = new THREE.MeshStandardMaterial({ color: 0xEFECE6, roughness: 0.88 });
    this.matWallCap = new THREE.MeshStandardMaterial({ color: 0x2C313C, roughness: 0.75 });
    this.matFrame = new THREE.MeshStandardMaterial({ color: 0xFAF9F6, roughness: 0.4 });
    this.matDoorLeaf = new THREE.MeshStandardMaterial({ color: 0xC9A882, roughness: 0.6 });
    this.matGlass = new THREE.MeshStandardMaterial({ color: 0xC5E2F5, roughness: 0.12, transparent: true, opacity: 0.55 });
    this.matSelectLine = new THREE.LineBasicMaterial({ color: 0xB4532A });

    this._frames = 0;
    this._fps = 60;
    this._lastFps = performance.now();
    this._animate();
  }

  _initLights() {
    this.hemi = new THREE.HemisphereLight(0xFFFDF8, 0xD5CFC4, 0.92);
    this.scene.add(this.hemi);

    this.dirLight = new THREE.DirectionalLight(0xFFF8EE, 1.3);
    this.dirLight.position.set(14, 22, 12);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    const d = 14;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);

    this.fillLight = new THREE.DirectionalLight(0xDCE8F5, 0.45);
    this.fillLight.position.set(-12, 10, -10);
    this.scene.add(this.fillLight);

    this.warmPoint = new THREE.PointLight(0xFFBD78, 0, 18);
    this.warmPoint.position.set(0, 3.4, 0);
    this.scene.add(this.warmPoint);
  }

  _initGround() {
    const grid = new THREE.GridHelper(36, 36, 0xD8D3C8, 0xE6E2D9);
    grid.position.y = -SLAB_DEPTH - 0.005;
    this.scene.add(grid);
  }

  _initPick() {
    const ray = new THREE.Raycaster();
    const ptr = new THREE.Vector2();
    let dx = 0, dy = 0;
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => { dx = e.clientX; dy = e.clientY; });
    dom.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - dx, e.clientY - dy) > 6) return;
      const rect = dom.getBoundingClientRect();
      ptr.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      ptr.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      ray.setFromCamera(ptr, this.camera);
      const hits = ray.intersectObjects(this.pickMeshes, true);
      if (hits.length) {
        let obj = hits[0].object;
        while (obj && !obj.userData?.sel) obj = obj.parent;
        if (obj?.userData?.sel) this.store.setSelection(obj.userData.sel);
      }
    });
  }

  resize() {
    const w = Math.max(this.container.clientWidth, 260);
    const h = Math.max(this.container.clientHeight, 260);
    const aspect = w / h;
    this.camera.left = (-this.frustumSize * aspect) / 2;
    this.camera.right = (this.frustumSize * aspect) / 2;
    this.camera.top = this.frustumSize / 2;
    this.camera.bottom = -this.frustumSize / 2;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  setLightPreset(preset) {
    if (preset === 'evening') {
      this.scene.background = new THREE.Color('#23262E');
      this.hemi.intensity = 0.45;
      this.dirLight.intensity = 0.55;
      this.warmPoint.intensity = 16;
    } else if (preset === 'studio') {
      this.scene.background = new THREE.Color('#F7F6F3');
      this.hemi.intensity = 1.15;
      this.dirLight.intensity = 1.45;
      this.warmPoint.intensity = 0;
    } else {
      this.scene.background = new THREE.Color('#F2EFE9');
      this.hemi.intensity = 0.92;
      this.dirLight.intensity = 1.3;
      this.warmPoint.intensity = 0;
    }
  }

  setWallsCut(cut) {
    this.wallsCut = cut;
    this.rebuild(false);
  }

  fitCamera() {
    const nodes = this.store.data.nodes;
    if (!nodes.length) return;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x);
      minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y);
    }
    const span = Math.max(maxX - minX, maxY - minY, 6);
    const aspect = this.container.clientWidth / Math.max(this.container.clientHeight, 260);
    const factor = aspect < 1.1 ? aspect * 0.85 : 1.0;
    this.camera.position.set(14, 13.5, 14);
    this.controls.target.set(0, 0.8, 0);
    this.camera.zoom = Math.max(0.6, Math.min(1.6, (10.8 / span) * factor));
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  rebuild(recenter = false) {
    while (this.rootGroup.children.length) {
      this.rootGroup.remove(this.rootGroup.children.pop());
    }
    this.pickMeshes = [];

    const { nodes, walls, openings, items, ceilingH, lightPreset } = this.store.data;
    const rooms = this.store.rooms;
    this.setLightPreset(lightPreset || 'day');
    if (!nodes.length) return;

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x);
      minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y);
    }
    const cx = (minX + maxX) / 2;
    const cz = (minY + maxY) / 2;
    this.rootGroup.position.set(-cx, 0, -cz);

    const nodeMap = new Map(nodes.map(n => [n.id, n]));
    const sel = this.store.selection;

    // 1. Полы и цоколь комнат
    for (const r of rooms) {
      const shape = new THREE.Shape();
      r.poly.forEach((p, idx) => {
        if (idx === 0) shape.moveTo(p.x, -p.y);
        else shape.lineTo(p.x, -p.y);
      });
      shape.closePath();

      const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: SLAB_DEPTH, bevelEnabled: false });
      slabGeo.rotateX(-Math.PI / 2);
      const slab = new THREE.Mesh(slabGeo, this.matSlab);
      slab.position.y = -SLAB_DEPTH;
      slab.receiveShadow = true;
      this.rootGroup.add(slab);

      const floorGeo = new THREE.ExtrudeGeometry(shape, { depth: FLOOR_TOP, bevelEnabled: false });
      floorGeo.rotateX(-Math.PI / 2);
      const floor = new THREE.Mesh(floorGeo, getFloorMaterial(r.floor, 0.55, 0.55));
      floor.receiveShadow = true;
      floor.userData.sel = { type: 'room', id: r.key };
      this.rootGroup.add(floor);
      this.pickMeshes.push(floor);

      if (sel?.type === 'room' && sel.id === r.key) {
        const lpts = r.poly.map(p => new THREE.Vector3(p.x, FLOOR_TOP + 0.02, p.y));
        lpts.push(lpts[0].clone());
        this.rootGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(lpts), this.matSelectLine));
      }
    }

    // Привязка материала стены к комнате (если стена принадлежит комнате)
    const wallFinishMap = new Map();
    for (const r of rooms) {
      for (const wid of (r.wallIds || [])) {
        if (!wallFinishMap.has(wid)) wallFinishMap.set(wid, r.wall);
      }
    }

    // 2. Стены с настоящими вырезами под двери и окна
    const wallHFull = +(ceilingH || 2.7);
    for (const w of walls) {
      const ep = getWallEndpoints(w, nodeMap);
      if (!ep || ep.len < 0.05) continue;

      // Проверяем, передняя ли это внешняя стена (для режима разреза)
      const midX = (ep.a.x + ep.b.x) / 2;
      const midY = (ep.a.y + ep.b.y) / 2;
      const isFrontOuter = this.wallsCut && (
        Math.abs(midY - maxY) < 0.25 && Math.abs(ep.dy) < 0.25 ||
        Math.abs(midX - maxX) < 0.25 && Math.abs(ep.dx) < 0.25
      );
      const wallH = isFrontOuter ? 0.52 : wallHFull;
      const th = w.thickness || 0.14;

      const finishId = wallFinishMap.get(w.id) || 'paint-warm-white';
      const wallMat = getWallMaterial(finishId, Math.max(1, ep.len / 2), wallH / 2.4);

      const wallGroup = new THREE.Group();
      wallGroup.position.set(ep.a.x, 0, ep.a.y);
      wallGroup.rotation.y = -ep.angle;
      wallGroup.userData.sel = { type: 'wall', id: w.id };

      // Проёмы на этой стене, отсортированные по позиции вдоль стены
      const wOps = openings
        .filter(o => o.wallId === w.id)
        .map(o => {
          const center = o.t * ep.len;
          const half = Math.min(o.width / 2, ep.len * 0.44);
          return { op: o, start: Math.max(0.06, center - half), end: Math.min(ep.len - 0.06, center + half) };
        })
        .filter(x => x.end > x.start + 0.1)
        .sort((a, b) => a.start - b.start);

      const addWallBox = (x0, x1, y0, y1) => {
        const segW = x1 - x0;
        const segH = y1 - y0;
        if (segW < 0.02 || segH < 0.02) return;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(segW, segH, th), wallMat);
        mesh.position.set((x0 + x1) / 2, y0 + segH / 2, 0);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        wallGroup.add(mesh);
      };

      let cursor = 0;
      for (const { op, start, end } of wOps) {
        if (start > cursor) addWallBox(cursor, start, 0, wallH);

        const opW = end - start;
        const opCx = (start + end) / 2;
        const sill = Math.min(wallH, op.type === 'window' ? (op.sillHeight ?? 0.85) : 0);
        const top = Math.min(wallH, sill + (op.height ?? (op.type === 'window' ? 1.35 : 2.1)));

        // Подоконная часть и перемычка сверху
        if (sill > 0.02) addWallBox(start, end, 0, sill);
        if (wallH > top + 0.02) addWallBox(start, end, top, wallH);

        // Вставка коробки окна или двери прямо в проём
        if (op.type === 'window' && top > sill + 0.15) {
          const wh = top - sill;
          const glass = new THREE.Mesh(new THREE.BoxGeometry(opW - 0.06, wh - 0.06, 0.03), this.matGlass);
          glass.position.set(opCx, sill + wh / 2, 0);
          wallGroup.add(glass);
          // Рама + импост + подоконник
          const fTop = new THREE.Mesh(new THREE.BoxGeometry(opW, 0.05, th + 0.02), this.matFrame);
          fTop.position.set(opCx, top - 0.025, 0); wallGroup.add(fTop);
          const fBot = new THREE.Mesh(new THREE.BoxGeometry(opW + 0.12, 0.05, th + 0.1), this.matFrame);
          fBot.position.set(opCx, sill + 0.025, 0); wallGroup.add(fBot);
          const imp = new THREE.Mesh(new THREE.BoxGeometry(0.05, wh, th + 0.02), this.matFrame);
          imp.position.set(opCx, sill + wh / 2, 0); wallGroup.add(imp);
        } else if (op.type === 'door' && top > 0.4) {
          const dh = Math.min(top, wallH);
          // Коробка
          const jL = new THREE.Mesh(new THREE.BoxGeometry(0.05, dh, th + 0.02), this.matFrame);
          jL.position.set(start + 0.025, dh / 2, 0); wallGroup.add(jL);
          const jR = new THREE.Mesh(new THREE.BoxGeometry(0.05, dh, th + 0.02), this.matFrame);
          jR.position.set(end - 0.025, dh / 2, 0); wallGroup.add(jR);
          // Приоткрытое полотно двери
          const pivot = new THREE.Group();
          const fl = op.flip || 1;
          pivot.position.set(fl > 0 ? start + 0.04 : end - 0.04, 0, 0);
          pivot.rotation.y = (op.swing || 1) * fl * 0.6;
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(opW - 0.08, dh - 0.04, 0.04), this.matDoorLeaf);
          leaf.position.set(fl > 0 ? (opW - 0.08) / 2 : -(opW - 0.08) / 2, (dh - 0.04) / 2 + FLOOR_TOP, 0);
          leaf.castShadow = true;
          pivot.add(leaf);
          wallGroup.add(pivot);
        } else if (op.type === 'sliding' && top > 0.4) {
          const dh = Math.min(top, wallH);
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(opW * 0.55, dh - 0.04, 0.04), this.matDoorLeaf);
          leaf.position.set(start + opW * 0.3, dh / 2, th * 0.25);
          wallGroup.add(leaf);
        }

        cursor = end;
      }

      if (cursor < ep.len) addWallBox(cursor, ep.len, 0, wallH);

      // Верхний тёмный архитектурный срез стены
      const cap = new THREE.Mesh(new THREE.BoxGeometry(ep.len + th, 0.025, th + 0.008), this.matWallCap);
      cap.position.set(ep.len / 2, wallH + 0.0125, 0);
      wallGroup.add(cap);

      this.rootGroup.add(wallGroup);
      this.pickMeshes.push(wallGroup);
    }

    // 3. Мебель из каталога
    for (const it of items) {
      const m = buildItem3D(it);
      m.position.set(it.x, FLOOR_TOP, it.y);
      m.rotation.y = -(it.rot || 0);
      m.userData.sel = { type: 'item', id: it.id };
      this.rootGroup.add(m);
      this.pickMeshes.push(m);
    }

    if (recenter) this.fitCamera();
  }

  getFps() {
    return this._fps;
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    this._frames++;
    const now = performance.now();
    if (now - this._lastFps >= 500) {
      this._fps = Math.round((this._frames * 1000) / (now - this._lastFps));
      this._frames = 0;
      this._lastFps = now;
    }
  }
}
