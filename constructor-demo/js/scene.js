import * as THREE from '../vendor/three.module.min.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { getWallMaterial, getFloorMaterial } from './textures.js';
import { getRoomPolygon, getRoomDimensions } from './presets.js';
import { buildRoomFurniture } from './furniture.js';

const FLOOR_TOP = 0.025;
const SLAB_DEPTH = 0.18;
const WALL_THICK = 0.11;

export class ConstructorScene {
  constructor(container, { onSelectRoom }) {
    this.container = container;
    this.onSelectRoom = onSelectRoom;
    this.rooms = [];
    this.selectedRoomId = null;
    this.wallsCut = true;
    this.focusedRoomId = null;
    this.lightPreset = 'day';
    this.showLabels = true;
    this.roomPickMeshes = [];

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#F2EFE9');

    const w = Math.max(container.clientWidth, 300);
    const h = Math.max(container.clientHeight, 300);
    const aspect = w / h;
    this.frustumSize = 14;

    this.camera = new THREE.OrthographicCamera(
      (-this.frustumSize * aspect) / 2,
      (this.frustumSize * aspect) / 2,
      this.frustumSize / 2,
      -this.frustumSize / 2,
      -60,
      120
    );
    this.camera.position.set(14, 14, 14);
    this.camera.zoom = 1.0;
    this.camera.updateProjectionMatrix();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.maxPolarAngle = Math.PI / 2.12;
    this.controls.minPolarAngle = 0.15;
    this.controls.minZoom = 0.55;
    this.controls.maxZoom = 3.8;
    this.controls.enablePan = true;

    this.rootGroup = new THREE.Group();
    this.scene.add(this.rootGroup);

    this.labelGroup = new THREE.Group();
    this.scene.add(this.labelGroup);

    this._initLights();
    this._initGround();
    this._initEvents();

    this.matSlab = new THREE.MeshStandardMaterial({ color: 0x262A33, roughness: 0.85, metalness: 0.05 });
    this.matWallCore = new THREE.MeshStandardMaterial({ color: 0xE2DFD7, roughness: 0.85, metalness: 0.02 });
    this.matWallCap = new THREE.MeshStandardMaterial({ color: 0x2C313C, roughness: 0.75, metalness: 0.05 });
    this.matBaseboard = new THREE.MeshStandardMaterial({ color: 0xF5F3EE, roughness: 0.65, metalness: 0.02 });
    this.matWinFrame = new THREE.MeshStandardMaterial({ color: 0xFAF9F6, roughness: 0.4, metalness: 0.08 });
    this.matWinGlass = new THREE.MeshStandardMaterial({ color: 0xC8E2F2, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.62 });
    this.matHighlight = new THREE.LineBasicMaterial({ color: 0xB4532A });

    this.camLerp = null;
    this._frames = 0;
    this._fps = 60;
    this._lastFpsTime = performance.now();
    this._animate();
  }

  _initLights() {
    this.hemi = new THREE.HemisphereLight(0xFFFDF8, 0xD5CFC4, 0.9);
    this.scene.add(this.hemi);

    this.dirLight = new THREE.DirectionalLight(0xFFF8EE, 1.35);
    this.dirLight.position.set(14, 22, 12);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 60;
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
    this.warmPoint.position.set(0, 3.2, 0);
    this.scene.add(this.warmPoint);
  }

  _initGround() {
    const grid = new THREE.GridHelper(36, 36, 0xD8D3C8, 0xE6E2D9);
    grid.position.y = -SLAB_DEPTH - 0.005;
    this.scene.add(grid);

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(50, 50),
      new THREE.ShadowMaterial({ opacity: 0.14 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -SLAB_DEPTH;
    shadowPlane.receiveShadow = true;
    this.scene.add(shadowPlane);
  }

  _initEvents() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    let downX = 0, downY = 0;

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', (e) => {
      downX = e.clientX;
      downY = e.clientY;
    });
    dom.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.roomPickMeshes, false);
      if (hits.length > 0 && hits[0].object.userData.roomId) {
        this.onSelectRoom(hits[0].object.userData.roomId);
      }
    });

    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
  }

  resize() {
    const w = Math.max(this.container.clientWidth, 280);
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
    this.lightPreset = preset;
    if (preset === 'evening') {
      this.scene.background = new THREE.Color('#23262E');
      this.hemi.intensity = 0.45;
      this.hemi.color.setHex(0xFFD9B0);
      this.dirLight.intensity = 0.55;
      this.dirLight.color.setHex(0xFFBE82);
      this.fillLight.intensity = 0.25;
      this.warmPoint.intensity = 16;
      this.renderer.toneMappingExposure = 1.02;
    } else if (preset === 'studio') {
      this.scene.background = new THREE.Color('#F7F6F3');
      this.hemi.intensity = 1.15;
      this.hemi.color.setHex(0xFFFFFF);
      this.dirLight.intensity = 1.45;
      this.dirLight.color.setHex(0xFFFFFF);
      this.fillLight.intensity = 0.65;
      this.warmPoint.intensity = 0;
      this.renderer.toneMappingExposure = 1.14;
    } else {
      this.scene.background = new THREE.Color('#F2EFE9');
      this.hemi.intensity = 0.9;
      this.hemi.color.setHex(0xFFFDF8);
      this.dirLight.intensity = 1.35;
      this.dirLight.color.setHex(0xFFF8EE);
      this.fillLight.intensity = 0.45;
      this.warmPoint.intensity = 0;
      this.renderer.toneMappingExposure = 1.08;
    }
  }

  setWallsCut(cut) {
    this.wallsCut = cut;
    this.rebuild(this.rooms, this.selectedRoomId, false);
  }

  _hasNeighborAcross(room, mx, mz, outX, outZ) {
    const px = mx + outX * 0.25;
    const pz = mz + outZ * 0.25;
    for (const other of this.rooms) {
      if (other.id === room.id) continue;
      if (px >= other.x - 0.05 && px <= other.x + other.w + 0.05 &&
          pz >= other.z - 0.05 && pz <= other.z + other.d + 0.05) {
        return true;
      }
    }
    return false;
  }

  _makeLabelSprite(text) {
    const c = document.createElement('canvas');
    c.width = 420;
    c.height = 76;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(22, 25, 32, 0.86)';
    ctx.beginPath();
    ctx.roundRect(6, 8, 408, 60, 30);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 23px Montserrat, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 210, 39);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(2.35, 0.42, 1);
    sp.renderOrder = 10;
    return sp;
  }

  rebuild(rooms, selectedRoomId, recenter = false) {
    this.rooms = rooms;
    this.selectedRoomId = selectedRoomId;
    this.roomPickMeshes = [];

    while (this.rootGroup.children.length) {
      this.rootGroup.remove(this.rootGroup.children.pop());
    }
    while (this.labelGroup.children.length) {
      this.labelGroup.remove(this.labelGroup.children.pop());
    }

    if (!rooms.length) return;

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const r of rooms) {
      minX = Math.min(minX, r.x);
      maxX = Math.max(maxX, r.x + r.w);
      minZ = Math.min(minZ, r.z);
      maxZ = Math.max(maxZ, r.z + r.d);
    }
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    this.bounds = { minX, maxX, minZ, maxZ, cx, cz, spanX: maxX - minX, spanZ: maxZ - minZ };
    this.rootGroup.position.set(-cx, 0, -cz);
    this.labelGroup.position.set(-cx, 0, -cz);
    this.warmPoint.position.set(0, 3.6, 0);

    for (const room of rooms) {
      this._buildRoom(room, room.id === selectedRoomId);
    }

    if (recenter) {
      this.setViewIso(true);
    }
  }

  _buildRoom(room, isSelected) {
    const pts = getRoomPolygon(room);
    const dims = getRoomDimensions(room);
    const wallFullH = dims.h;

    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], -pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      shape.lineTo(pts[i][0], -pts[i][1]);
    }
    shape.closePath();

    // 1. Цоколь
    const slabGeo = new THREE.ExtrudeGeometry(shape, { depth: SLAB_DEPTH, bevelEnabled: false });
    slabGeo.rotateX(-Math.PI / 2);
    const slab = new THREE.Mesh(slabGeo, this.matSlab);
    slab.position.y = -SLAB_DEPTH;
    slab.receiveShadow = true;
    slab.castShadow = true;
    this.rootGroup.add(slab);

    // 2. Пол
    const floorGeo = new THREE.ExtrudeGeometry(shape, { depth: FLOOR_TOP, bevelEnabled: false });
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = getFloorMaterial(room.floor, 0.55, 0.55);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    floorMesh.userData.roomId = room.id;
    this.rootGroup.add(floorMesh);
    this.roomPickMeshes.push(floorMesh);

    if (isSelected) {
      const linePts = pts.map(([px, pz]) => new THREE.Vector3(px, FLOOR_TOP + 0.018, pz));
      linePts.push(linePts[0].clone());
      const border = new THREE.Line(new THREE.BufferGeometry().setFromPoints(linePts), this.matHighlight);
      this.rootGroup.add(border);
    }

    // 3. Стены
    for (let i = 0; i < pts.length; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % pts.length];
      const dx = p2[0] - p1[0];
      const dz = p2[1] - p1[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;

      const mx = (p1[0] + p2[0]) / 2;
      const mz = (p1[1] + p2[1]) / 2;
      const nx = -dz / len;
      const nz = dx / len;
      const outX = -nx;
      const outZ = -nz;

      const hasNeighbor = this._hasNeighborAcross(room, mx, mz, outX, outZ);
      const isFrontSide = (outZ > 0.5 || outX > 0.5);
      const isFrontOuter = !hasNeighbor && isFrontSide;

      let wallH = wallFullH;
      if (this.wallsCut) {
        if (isFrontOuter) {
          wallH = 0.42;
        } else if (this.focusedRoomId && room.id === this.focusedRoomId && isFrontSide) {
          wallH = 0.36;
        } else if (this.focusedRoomId && room.id !== this.focusedRoomId) {
          wallH = 0.48;
        } else if (hasNeighbor) {
          wallH = 1.25;
        }
      } else if (hasNeighbor) {
        wallH = Math.max(2.1, wallFullH - 0.12);
      }

      const angle = Math.atan2(-dz, dx);

      const coreMesh = new THREE.Mesh(
        new THREE.BoxGeometry(len + WALL_THICK, wallH, WALL_THICK),
        this.matWallCore
      );
      coreMesh.position.set(mx, wallH / 2, mz);
      coreMesh.rotation.y = angle;
      coreMesh.castShadow = true;
      coreMesh.receiveShadow = true;
      coreMesh.userData.roomId = room.id;
      this.rootGroup.add(coreMesh);
      this.roomPickMeshes.push(coreMesh);

      const capMesh = new THREE.Mesh(
        new THREE.BoxGeometry(len + WALL_THICK + 0.004, 0.025, WALL_THICK + 0.004),
        this.matWallCap
      );
      capMesh.position.set(mx, wallH + 0.0125, mz);
      capMesh.rotation.y = angle;
      this.rootGroup.add(capMesh);

      const innerLen = Math.max(0.2, len - WALL_THICK);
      const innerH = Math.max(0.2, wallH - FLOOR_TOP - 0.08);
      const wallMat = getWallMaterial(room.wall, Math.max(1, innerLen / 1.8), Math.max(0.5, innerH / 2.2));
      const innerPanel = new THREE.Mesh(new THREE.PlaneGeometry(innerLen, innerH), wallMat);
      const offset = WALL_THICK / 2 + 0.006;
      innerPanel.position.set(mx + nx * offset, FLOOR_TOP + 0.08 + innerH / 2, mz + nz * offset);
      innerPanel.rotation.y = Math.atan2(nx, nz);
      innerPanel.receiveShadow = true;
      innerPanel.userData.roomId = room.id;
      this.rootGroup.add(innerPanel);
      this.roomPickMeshes.push(innerPanel);

      const baseboard = new THREE.Mesh(
        new THREE.BoxGeometry(innerLen, 0.08, 0.016),
        this.matBaseboard
      );
      baseboard.position.set(mx + nx * (WALL_THICK / 2 + 0.008), FLOOR_TOP + 0.04, mz + nz * (WALL_THICK / 2 + 0.008));
      baseboard.rotation.y = Math.atan2(nx, nz);
      this.rootGroup.add(baseboard);

      // Окна на задних внешних стенах полной высоты
      if (!hasNeighbor && !isFrontSide && len >= 2.2 && wallH >= 2.15 && room.type !== 'bath' && room.type !== 'storage') {
        const winW = Math.min(1.45, len * 0.44);
        const winH = Math.min(1.25, wallH - 1.15);
        const winY = 0.92 + winH / 2;
        const winGroup = new THREE.Group();
        winGroup.add(new THREE.Mesh(new THREE.BoxGeometry(winW + 0.1, winH + 0.1, WALL_THICK + 0.04), this.matWinFrame));
        winGroup.add(new THREE.Mesh(new THREE.BoxGeometry(winW - 0.08, winH - 0.08, WALL_THICK + 0.05), this.matWinGlass));
        winGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, winH, WALL_THICK + 0.06), this.matWinFrame));
        const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.18, 0.04, 0.14), this.matWinFrame);
        sill.position.set(0, -winH / 2 - 0.04, WALL_THICK / 2 + 0.04);
        winGroup.add(sill);

        winGroup.position.set(mx, winY, mz);
        winGroup.rotation.y = Math.atan2(nx, nz);
        this.rootGroup.add(winGroup);
      }
    }

    // 4. Внутренняя перегородка
    if (room.partition) {
      const partH = this.wallsCut ? 1.45 : Math.max(2.0, wallFullH - 0.16);
      const maxD = room.shape === 'L' ? Math.max(1.2, room.d - (room.cutD ?? room.d * 0.42)) : room.d;
      const partLen = Math.max(1.1, maxD * 0.64);
      const px = room.x + room.w * 0.56;
      const pz = room.z + WALL_THICK / 2 + partLen / 2;

      const partCore = new THREE.Mesh(new THREE.BoxGeometry(0.09, partH, partLen), this.matWallCore);
      partCore.position.set(px, FLOOR_TOP + partH / 2, pz);
      partCore.castShadow = true;
      partCore.receiveShadow = true;
      this.rootGroup.add(partCore);

      const partCap = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.024, partLen + 0.004), this.matWallCap);
      partCap.position.set(px, FLOOR_TOP + partH + 0.012, pz);
      this.rootGroup.add(partCap);

      const partMat = getWallMaterial(room.wall, Math.max(1, partLen / 1.8), partH / 2.2);
      for (const side of [-1, 1]) {
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(partLen - 0.04, partH - 0.08), partMat);
        panel.position.set(px + side * 0.049, FLOOR_TOP + 0.08 + (partH - 0.08) / 2, pz);
        panel.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        this.rootGroup.add(panel);
      }
    }

    // 5. Мебель
    const furn = buildRoomFurniture(room, FLOOR_TOP);
    if (furn) {
      this.rootGroup.add(furn);
    }

    // 6. Подпись комнаты
    if (this.showLabels) {
      const sp = this._makeLabelSprite(`${room.name} · ${dims.floorArea} м²`);
      const lx = room.x + (room.shape === 'L' ? room.w * 0.38 : room.w * 0.5);
      const lz = room.z + (room.shape === 'L' ? room.d * 0.38 : room.d * 0.5);
      sp.position.set(lx, wallFullH + 0.35, lz);
      this.labelGroup.add(sp);
    }
  }

  _lerpCamera(pos, target, zoom, immediate = false) {
    if (immediate) {
      this.camera.position.copy(pos);
      this.controls.target.copy(target);
      this.camera.zoom = zoom;
      this.camera.updateProjectionMatrix();
      this.controls.update();
      this.camLerp = null;
      return;
    }
    this.camLerp = { pos: pos.clone(), target: target.clone(), zoom };
  }

  setViewIso(immediate = false) {
    const needRebuild = this.focusedRoomId !== null;
    this.focusedRoomId = null;
    this.showLabels = true;
    this.labelGroup.visible = true;
    if (needRebuild) this.rebuild(this.rooms, this.selectedRoomId, false);
    const span = this.bounds ? Math.max(this.bounds.spanX, this.bounds.spanZ, 6) : 10;
    const aspect = this.container.clientWidth / Math.max(this.container.clientHeight, 260);
    const aspectFactor = aspect < 1.1 ? aspect * 0.82 : 1.0;
    const zoom = Math.max(0.62, Math.min(1.55, (10.8 / span) * aspectFactor));
    this._lerpCamera(new THREE.Vector3(14, 13.5, 14), new THREE.Vector3(0, 0.8, 0), zoom, immediate);
  }

  setViewTop(immediate = false) {
    const needRebuild = this.focusedRoomId !== null;
    this.focusedRoomId = null;
    this.showLabels = true;
    this.labelGroup.visible = true;
    if (needRebuild) this.rebuild(this.rooms, this.selectedRoomId, false);
    const span = this.bounds ? Math.max(this.bounds.spanX, this.bounds.spanZ, 6) : 10;
    const aspect = this.container.clientWidth / Math.max(this.container.clientHeight, 260);
    const aspectFactor = aspect < 1.1 ? aspect * 0.86 : 1.0;
    const zoom = Math.max(0.62, Math.min(1.6, (11.2 / span) * aspectFactor));
    this._lerpCamera(new THREE.Vector3(0.01, 22, 0.01), new THREE.Vector3(0, 0, 0), zoom, immediate);
  }

  focusRoom(roomId, immediate = false) {
    const r = this.rooms.find(item => item.id === roomId);
    if (!r || !this.bounds) return;
    this.focusedRoomId = roomId;
    this.showLabels = false;
    this.rebuild(this.rooms, this.selectedRoomId, false);
    this.labelGroup.visible = false;
    const rx = r.x + r.w / 2 - this.bounds.cx;
    const rz = r.z + r.d / 2 - this.bounds.cz;
    const span = Math.max(r.w, r.d, 3.0);
    const aspect = this.container.clientWidth / Math.max(this.container.clientHeight, 260);
    const aspectFactor = aspect < 1.1 ? aspect * 0.9 : 1.0;
    const zoom = Math.max(1.5, Math.min(3.1, (10.5 / span) * aspectFactor));
    this._lerpCamera(
      new THREE.Vector3(rx + 10, 9.2, rz + 10),
      new THREE.Vector3(rx, 0.85, rz),
      zoom,
      immediate
    );
  }

  getFps() {
    return this._fps;
  }

  _animate() {
    requestAnimationFrame(() => this._animate());

    if (this.camLerp) {
      this.camera.position.lerp(this.camLerp.pos, 0.14);
      this.controls.target.lerp(this.camLerp.target, 0.14);
      this.camera.zoom += (this.camLerp.zoom - this.camera.zoom) * 0.14;
      this.camera.updateProjectionMatrix();
      if (this.camera.position.distanceTo(this.camLerp.pos) < 0.06 &&
          Math.abs(this.camera.zoom - this.camLerp.zoom) < 0.01) {
        this.camLerp = null;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);

    this._frames++;
    const now = performance.now();
    if (now - this._lastFpsTime >= 500) {
      this._fps = Math.round((this._frames * 1000) / (now - this._lastFpsTime));
      this._frames = 0;
      this._lastFpsTime = now;
    }
  }
}
