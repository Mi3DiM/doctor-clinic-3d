// ── بناء العيادة ثلاثية الأبعاد: غرفة انتظار + مكتب فحص ────────────────────
// جدران وأثاث إجرائي موحد الألوان والخامات (ضمان الاتساق)، مع نماذج GLB جاهزة
// للمحقنة والكرسي المتحرك. حدود التصادم AABB بسيطة وسريعة.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DEVICES, DEVICE_COLORS, type DeviceId } from './cases';
import { makeDeviceProp } from './devices';

export interface Collider { minX: number; maxX: number; minZ: number; maxZ: number }
export interface SeatSpot { x: number; z: number; y: number; rotY: number }
export interface DeviceStation {
  id: DeviceId;
  pos: THREE.Vector3; // موضع الجهاز على الرف
  anchor: THREE.Group; // يُبدَّل محتواه عند تحميل GLB أو عند الإمساك
  ring: THREE.Mesh; // حلقة توجيه نابضة
}

export interface ClinicWorld {
  colliders: Collider[];
  waitingSeats: SeatSpot[];
  examSeat: SeatSpot;
  examStand: THREE.Vector3;
  deskFront: THREE.Vector3;
  doorGap: THREE.Vector3;
  entrance: THREE.Vector3;
  exitPoint: THREE.Vector3;
  stations: DeviceStation[];
  update: (t: number) => void;
}

const C = {
  wall: 0xeafaf1,
  wallLow: 0x2a9d8f,
  floor: 0xf1faee,
  teal: 0x219ebc,
  tealDark: 0x126782,
  wood: 0xb08968,
  woodDark: 0x7f5539,
  white: 0xffffff,
  grey: 0xadb5bd,
  chair: 0xffb703,
  cushion: 0x06d6a0,
};

function std(color: number, rough = 0.9) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, flatShading: true });
}

function box(parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, color: number, rough = 0.9) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), std(color, rough));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** تحميل GLB وتطبيعه على الحجم المطلوب (أكبر بُعد = target) مع قاعدة عند y=0 */
export async function loadNormalizedGLB(url: string, target: number): Promise<THREE.Group | null> {
  try {
    const gltf = await new GLTFLoader().loadAsync(url);
    const inner = gltf.scene;
    const bb = new THREE.Box3().setFromObject(inner);
    const size = new THREE.Vector3();
    bb.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
    const s = target / maxDim;
    inner.scale.setScalar(s);
    const bb2 = new THREE.Box3().setFromObject(inner);
    const center = new THREE.Vector3();
    bb2.getCenter(center);
    inner.position.set(-center.x, -bb2.min.y, -center.z);
    inner.traverse((m) => { if ((m as THREE.Mesh).isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    const wrap = new THREE.Group();
    wrap.add(inner);
    return wrap;
  } catch {
    return null;
  }
}

function floorTexture(): THREE.Texture {
  const tex = canvasTexture(512, 512, (c) => {
    const n = 4, s = 512 / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      c.fillStyle = (i + j) % 2 === 0 ? '#f4fbf7' : '#d9efe6';
      c.fillRect(i * s, j * s, s, s);
    }
    c.strokeStyle = 'rgba(18,103,130,0.25)';
    c.lineWidth = 3;
    for (let i = 0; i <= n; i++) {
      c.beginPath(); c.moveTo(i * s, 0); c.lineTo(i * s, 512); c.stroke();
      c.beginPath(); c.moveTo(0, i * s); c.lineTo(512, i * s); c.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}

function makeChair(parent: THREE.Object3D, x: number, z: number, rotY: number, color: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  parent.add(g);
  box(g, 0.52, 0.07, 0.5, 0, 0.46, 0, color); // المقعد
  const back = box(g, 0.52, 0.55, 0.07, 0, 0.78, -0.24, color);
  back.rotation.x = -0.08;
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    box(g, 0.05, 0.46, 0.05, sx * 0.22, 0.23, sz * 0.2, 0x5a5a5a);
  return g;
}

function makePlant(parent: THREE.Object3D, x: number, z: number) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  parent.add(g);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.26, 10), std(0xc96f4a));
  pot.position.y = 0.13; pot.castShadow = true;
  g.add(pot);
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), std(i % 2 ? 0x2d9d5f : 0x40916c));
    const a = (i / 5) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.12, 0.48 + (i % 2) * 0.14, Math.sin(a) * 0.12);
    leaf.scale.set(1, 1.35, 1);
    leaf.castShadow = true;
    g.add(leaf);
  }
}

export function buildClinic(scene: THREE.Scene): ClinicWorld {
  const colliders: Collider[] = [];
  const root = new THREE.Group();
  scene.add(root);
  const col = (cx: number, cz: number, w: number, d: number) =>
    colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });

  // ── الأرضية ──
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(17.4, 0.1, 11.4),
    new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.95 }),
  );
  floor.position.y = -0.05;
  floor.receiveShadow = true;
  root.add(floor);
  // سجادة غرفة الانتظار وسجادة المكتب
  const rug1 = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.02, 3.4), std(0x90e0c8, 1));
  rug1.position.set(-3.6, 0.011, -3.4); rug1.receiveShadow = true; root.add(rug1);
  const rug2 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.02, 3.8), std(0xa9d6e5, 1));
  rug2.position.set(5.4, 0.011, 1.4); rug2.receiveShadow = true; root.add(rug2);

  // ── الجدران المحيطية ──
  const H = 2.7, T = 0.18;
  const wallRun = (x: number, z: number, w: number, d: number) => {
    box(root, w, H, d, x, H / 2, z, C.wall);
    box(root, w === T ? w + 0.02 : w, 0.85, d === T ? d + 0.02 : d, x, 0.42, z, C.wallLow); // شريط سفلي ملوّن
  };
  wallRun(0, -5.6, 17.4, T); // شمال
  wallRun(-8.6, 0, T, 11.4); // غرب
  wallRun(8.6, 0, T, 11.4); // شرق
  // جنوب مع فتحة باب المدخل عند x∈[-7.5,-6.1]
  wallRun(-2.85, 5.6, 11.3, T);
  wallRun(6.45, 5.6, 4.3, T);
  box(root, 1.4, 0.5, T, -6.8, 2.45, 5.6, C.wall); // فوق الباب
  // باب مفتوح
  const door = box(root, 1.3, 2.2, 0.07, -6.15, 1.1, 5.05, C.wood);
  door.rotation.y = -0.9;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), std(0xffd60a, 0.4));
  knob.position.set(-0.5, 0, 0.07); door.add(knob);

  // ── الفاصل بين الانتظار والمكتب مع باب في المنتصف ──
  wallRun(1.2, -3.2, T, 4.8);
  wallRun(1.2, 3.2, T, 4.8);
  box(root, T, 0.45, 1.7, 1.2, 2.48, 0, C.wall);
  // إطار الباب الداخلي
  box(root, 0.1, 2.3, 0.12, 1.2, 1.15, -0.88, C.woodDark);
  box(root, 0.1, 2.3, 0.12, 1.2, 1.15, 0.88, C.woodDark);

  // ── نوافذ الشمال ──
  for (const wx of [-5.5, -1.5, 4.5]) {
    const win = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 1.3),
      new THREE.MeshStandardMaterial({ color: 0xbde0fe, emissive: 0x9ecfff, emissiveIntensity: 0.55, roughness: 0.2 }),
    );
    win.position.set(wx, 1.75, -5.49);
    root.add(win);
    box(root, 2.34, 0.08, 0.06, wx, 2.42, -5.47, C.white);
    box(root, 2.34, 0.08, 0.06, wx, 1.08, -5.47, C.white);
    box(root, 0.08, 1.4, 0.06, wx - 1.13, 1.75, -5.47, C.white);
    box(root, 0.08, 1.4, 0.06, wx + 1.13, 1.75, -5.47, C.white);
    box(root, 0.06, 1.3, 0.05, wx, 1.75, -5.47, C.white);
  }

  // ── غرفة الانتظار: 5 كراسٍ في صف شمالي ──
  const waitingSeats: SeatSpot[] = [];
  const seatColor = [C.chair, 0xfb8500, 0x219ebc, 0x06d6a0, 0xef476f];
  [-6.4, -4.9, -3.4, -1.9, -0.4].forEach((sx, i) => {
    makeChair(root, sx, -4.55, 0, seatColor[i]);
    waitingSeats.push({ x: sx, z: -4.5, y: 0.5 - 0.96 + 0.06, rotY: 0 });
  });
  col(-3.4, -4.55, 7.2, 0.7);
  // كراسٍ إضافية جنوبية (ديكور)
  makeChair(root, -4.2, 4.7, Math.PI, 0x219ebc);
  makeChair(root, -2.8, 4.7, Math.PI, 0x06d6a0);
  col(-3.5, 4.7, 1.8, 0.7);

  // مكتب الاستقبال + جرس
  const rec = new THREE.Group();
  rec.position.set(0.1, 0, 2.9);
  root.add(rec);
  box(rec, 0.8, 1.05, 2.6, 0, 0.52, 0, C.wood);
  box(rec, 0.95, 0.07, 2.75, 0, 1.08, 0, C.white);
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xffd60a, metalness: 0.85, roughness: 0.25 }));
  bell.position.set(-0.25, 1.11, -0.9); bell.castShadow = true; rec.add(bell);
  box(rec, 0.34, 0.03, 0.46, 0.05, 1.13, 0.4, C.white); // أوراق
  col(0.1, 2.9, 1.0, 2.7);
  makePlant(root, -7.9, -5.0);
  col(-7.9, -5.0, 0.45, 0.45);
  makePlant(root, 0.55, 5.0);
  col(0.55, 5.0, 0.45, 0.45);

  // ملصق الصليب الأحمر في الانتظار
  const posterTex = canvasTexture(256, 320, (c) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 320);
    // الهلال الأحمر
    c.fillStyle = '#e63946';
    c.beginPath(); c.arc(128, 112, 64, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath(); c.arc(152, 94, 54, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#126782';
    for (let i = 0; i < 4; i++) c.fillRect(38, 220 + i * 22, 180 - i * 25, 10);
  });
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.05),
    new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.9 }));
  poster.position.set(-3.4, 1.8, -5.49);
  root.add(poster);
  box(root, 0.95, 1.15, 0.04, -3.4, 1.8, -5.52, C.woodDark);

  // ساعة حائط على الفاصل (جهة المكتب)
  const clockTex = canvasTexture(256, 256, (c) => {
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(128, 128, 120, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#126782'; c.lineWidth = 10; c.stroke();
    c.lineWidth = 8; c.lineCap = 'round';
    c.beginPath(); c.moveTo(128, 128); c.lineTo(128, 55); c.stroke();
    c.beginPath(); c.moveTo(128, 128); c.lineTo(175, 150); c.stroke();
    c.fillStyle = '#e63946'; c.beginPath(); c.arc(128, 128, 10, 0, Math.PI * 2); c.fill();
  });
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.32, 24),
    new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.8 }));
  clock.position.set(1.32, 2.05, -2.6);
  clock.rotation.y = Math.PI / 2;
  root.add(clock);

  // ── المكتب: رفّ الأجهزة على الجدار الشمالي ──
  const shelf = new THREE.Group();
  shelf.position.set(5.1, 0, -5.05);
  root.add(shelf);
  box(shelf, 6.2, 0.95, 0.62, 0, 0.47, 0, C.white);
  box(shelf, 6.35, 0.07, 0.75, 0, 0.99, 0.03, C.teal);
  for (let i = 0; i < 6; i++) box(shelf, 0.06, 0.8, 0.66, -2.6 + i * 1.04, 0.48, 0, C.tealDark);
  col(5.1, -5.05, 6.4, 0.85);

  const stations: DeviceStation[] = [];
  const stationX = [2.85, 3.85, 4.85, 5.85, 6.85, 7.8];
  DEVICES.forEach((id, i) => {
    const x = stationX[i];
    // قاعدة ملوّنة بلون الجهاز
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.07, 16), std(DEVICE_COLORS[id]));
    base.position.set(x, 1.06, -5.0);
    base.castShadow = true; base.receiveShadow = true;
    root.add(base);
    const anchor = new THREE.Group();
    anchor.position.set(x, 1.32, -5.0);
    root.add(anchor);
    const prop = makeDeviceProp(id);
    prop.scale.setScalar(1.4);
    prop.rotation.y = 0.5;
    anchor.add(prop);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.34, 0.022, 8, 32),
      new THREE.MeshBasicMaterial({ color: DEVICE_COLORS[id], transparent: true, opacity: 0.85 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 1.04, -4.95);
    ring.visible = false;
    root.add(ring);
    stations.push({ id, pos: new THREE.Vector3(x, 1.32, -5.0), anchor, ring });
  });

  // ── كرسي الفحص ──
  const exam = new THREE.Group();
  exam.position.set(5.2, 0, 0.1);
  root.add(exam);
  box(exam, 0.62, 0.1, 0.62, 0, 0.57, 0, C.cushion); // مقعد
  const backr = box(exam, 0.62, 0.85, 0.1, 0, 0.98, -0.3, C.cushion);
  backr.rotation.x = -0.14;
  box(exam, 0.16, 0.5, 0.16, 0, 0.26, 0, C.grey); // عمود
  box(exam, 0.55, 0.06, 0.55, 0, 0.03, 0, C.tealDark); // قاعدة
  box(exam, 0.5, 0.06, 0.22, 0, 0.62, 0.42, C.tealDark); // مسند أقدام
  for (const s of [-1, 1]) box(exam, 0.07, 0.05, 0.5, s * 0.36, 0.82, 0.02, C.teal);
  col(5.2, 0.1, 0.9, 1.0);

  // طاولة صينية بأدوات (محقنة GLB تُوضع عليها لاحقاً)
  const trayPos = new THREE.Vector3(6.35, 0.95, 0.55);
  const tray = new THREE.Group();
  tray.position.set(6.35, 0, 0.55);
  root.add(tray);
  box(tray, 0.62, 0.04, 0.42, 0, trayPos.y, 0, 0xdfe7ec, 0.35);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    box(tray, 0.04, trayPos.y, 0.04, sx * 0.27, trayPos.y / 2, sz * 0.17, C.grey);
  box(tray, 0.16, 0.05, 0.24, -0.15, trayPos.y + 0.045, 0, 0xffffff); // علبة منديل
  col(6.35, 0.55, 0.75, 0.55);

  // ── مكتب الطبيبة (جنوب شرقي) + حاسوب ──
  const desk = new THREE.Group();
  desk.position.set(6.9, 0, 4.35);
  root.add(desk);
  box(desk, 2.2, 0.08, 0.95, 0, 0.78, 0, C.wood);
  box(desk, 0.08, 0.74, 0.85, -1.0, 0.37, 0, C.woodDark);
  box(desk, 0.08, 0.74, 0.85, 1.0, 0.37, 0, C.woodDark);
  box(desk, 0.6, 0.5, 0.8, -0.7, 0.45, 0, C.tealDark); // أدراج
  // الشاشة
  const screenTex = canvasTexture(512, 320, (c) => {
    c.fillStyle = '#062a33'; c.fillRect(0, 0, 512, 320);
    c.strokeStyle = '#06d6a0'; c.lineWidth = 5; c.beginPath();
    c.moveTo(0, 170);
    const pts = [60, 170, 90, 120, 120, 215, 150, 170, 230, 170, 260, 115, 290, 220, 320, 170, 400, 170, 430, 120, 460, 215, 512, 170];
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.stroke();
    c.fillStyle = '#90e0c8'; c.font = 'bold 34px sans-serif';
    c.fillText('ECG  ♥ 72', 24, 48);
    c.font = '22px sans-serif'; c.fillStyle = '#a9d6e5';
    c.fillText('CLINIC SYSTEM', 24, 292);
  });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.5, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 }));
  screen.position.set(-0.25, 1.18, -0.12);
  screen.rotation.y = 0.35;
  desk.add(screen);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.44),
    new THREE.MeshBasicMaterial({ map: screenTex }));
  face.position.set(0, 0, 0.025);
  screen.add(face);
  box(desk, 0.07, 0.18, 0.07, -0.25, 0.92, -0.12, 0x333333);
  box(desk, 0.62, 0.03, 0.22, -0.1, 0.84, 0.28, 0xe9ecef); // لوحة مفاتيح
  box(desk, 0.42, 0.015, 0.3, 0.55, 0.83, 0.05, C.white); // ورقة وصفة
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), std(0x4361ee));
  pen.rotation.z = Math.PI / 2.2; pen.position.set(0.6, 0.86, 0.22); desk.add(pen);
  // كرسي المكتب
  makeChair(desk, 0.3, 0.85, Math.PI, 0x4361ee);
  col(6.9, 4.35, 2.4, 1.1);

  // رفّ كتب على الجدار الشرقي
  const books = new THREE.Group();
  books.position.set(8.25, 0, -1.6);
  books.rotation.y = -Math.PI / 2;
  root.add(books);
  box(books, 2.2, 2.0, 0.32, 0, 1.0, 0, C.wood);
  const bookCols = [0xe63946, 0x4361ee, 0x06d6a0, 0xffb703, 0x7209b7, 0xfb8500];
  for (let r = 0; r < 3; r++) {
    box(books, 2.1, 0.05, 0.36, 0, 0.55 + r * 0.55, 0.02, C.woodDark);
    let bx = -0.95;
    while (bx < 0.9) {
      const bw = 0.07 + Math.random() * 0.05;
      box(books, bw, 0.34 + Math.random() * 0.08, 0.22, bx + bw / 2, 0.75 + r * 0.55, 0.04, bookCols[Math.floor(Math.random() * bookCols.length)]);
      bx += bw + 0.02;
    }
  }
  col(8.25, -1.6, 0.6, 2.3);
  makePlant(root, 8.0, 3.4);
  col(8.0, 3.4, 0.45, 0.45);
  makePlant(root, 2.0, -5.0);
  col(2.0, -5.0, 0.45, 0.45);

  // ── نماذج GLB جاهزة: المحقنة على الطاولة، الكرسي المتحرك في الانتظار ──
  void loadNormalizedGLB('models/syringe-poly.glb', 0.24).then((g) => {
    if (!g) return;
    g.position.set(trayPos.x + 0.12, trayPos.y + 0.01, trayPos.z - 0.06);
    g.rotation.set(Math.PI / 2, 0, 0.6);
    root.add(g);
  });
  void loadNormalizedGLB('models/wheelchair-poly.glb', 0.95).then((g) => {
    if (!g) return;
    g.position.set(-7.3, 0, 3.4);
    g.rotation.y = 0.7;
    root.add(g);
  });

  const stationsById = new Map(stations.map((s) => [s.id, s]));
  void stationsById; // تُستخدم لاحقاً في main عبر stations

  return {
    colliders,
    waitingSeats,
    examSeat: { x: 5.2, z: 0.1, y: 0.62 - 0.96 + 0.06, rotY: 0 },
    examStand: new THREE.Vector3(5.2, 0, 1.3),
    deskFront: new THREE.Vector3(6.9, 0, 3.3),
    doorGap: new THREE.Vector3(1.2, 0, 0),
    entrance: new THREE.Vector3(-6.8, 0, 4.7),
    exitPoint: new THREE.Vector3(-6.8, 0, 5.9),
    stations,
    update: (t: number) => {
      for (const st of stations) {
        if (st.ring.visible) {
          const s = 1 + Math.sin(t * 4) * 0.12;
          st.ring.scale.set(s, s, 1);
          (st.ring.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(t * 4) * 0.35;
          st.ring.position.y = 1.04 + Math.sin(t * 2.4) * 0.015;
        }
      }
    },
  };
}

/** حلّ اصطدام دائري (نصف قطر r) مع قائمة AABB — إزاحة على المحور الأصغر */
export function resolveCollisions(pos: THREE.Vector3, r: number, colliders: Collider[]) {
  pos.x = THREE.MathUtils.clamp(pos.x, -8.3 + r, 8.3 - r);
  pos.z = THREE.MathUtils.clamp(pos.z, -5.3 + r, 5.3 - r);
  for (const c of colliders) {
    if (pos.x > c.minX - r && pos.x < c.maxX + r && pos.z > c.minZ - r && pos.z < c.maxZ + r) {
      const dxl = pos.x - (c.minX - r), dxr = (c.maxX + r) - pos.x;
      const dzl = pos.z - (c.minZ - r), dzr = (c.maxZ + r) - pos.z;
      const m = Math.min(dxl, dxr, dzl, dzr);
      if (m === dxl) pos.x = c.minX - r;
      else if (m === dxr) pos.x = c.maxX + r;
      else if (m === dzl) pos.z = c.minZ - r;
      else pos.z = c.maxZ + r;
    }
  }
}
