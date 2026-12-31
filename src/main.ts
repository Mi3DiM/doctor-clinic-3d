// ── عيادة الدكتورة 3D — نقطة الدخول ومنطق اللعبة ───────────────────────────
// طبيبة بتحكم شخص ثالث تتجول في العيادة، تمسك الأجهزة الطبية وتستعملها على
// المرضى، تكتب الوصفة في الحاسوب، وتدير طابور الانتظار. 4 لغات (RTL/LTR).

import * as THREE from 'three';
import './style.css';
import { CASES, DEVICES, DEVICE_COLORS, DIAGNOSES, LANGS, LANG_DIR, MEDS, PATIENT_NAMES, type CaseDef, type DeviceId, type Lang, type MedId } from './cases';
import { DICT, type DictKey } from './i18n';
import { makeHuman, SKIN_TONES, HAIR_COLORS, CLOTHES, type Human } from './characters';
import { loadRiggedAssets, makeRiggedHuman } from './rigged';
import { makeDeviceProp } from './devices';
import { buildClinic, loadNormalizedGLB, resolveCollisions, type ClinicWorld, type SeatSpot } from './world';
import { GameAudio } from './audio';

// ── الترجمة ──
let lang: Lang = (localStorage.getItem('clinic-lang') as Lang) || 'dz';
if (!LANGS.includes(lang)) lang = 'dz';
const t = (k: DictKey) => DICT[lang][k];
const LOCALES: Record<Lang, string> = { dz: 'ar-DZ', ar: 'ar-DZ', en: 'en-US', fr: 'fr-FR' };
const CURRENCY: Record<Lang, string> = { dz: 'دج', ar: 'دج', en: 'DZD', fr: 'DA' };
const DEVICE_ICON: Record<DeviceId, string> = {
  stethoscope: '🩺', thermo: '🌡️', bp: '🩸', otoscope: '👂', hammer: '🔨', lamp: '🔦',
};
const fmt = (n: number) => n.toLocaleString(LOCALES[lang]);

// ── المشهد ──
const container = document.getElementById('scene')!;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd8e8);
scene.fog = new THREE.Fog(0x9fd8e8, 26, 55);

const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 120);

scene.add(new THREE.HemisphereLight(0xffffff, 0x8fb8a5, 0.95));
const sun = new THREE.DirectionalLight(0xfff2d8, 1.7);
sun.position.set(-7, 12, -6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -12; sun.shadow.camera.right = 12;
sun.shadow.camera.top = 10; sun.shadow.camera.bottom = -10;
sun.shadow.bias = -0.0004;
scene.add(sun);
const warm = new THREE.PointLight(0xffe3b3, 18, 9, 1.8);
warm.position.set(5.2, 2.3, 0.6);
scene.add(warm);

// خارج العيادة: أرضية خضراء وطريق وأشجار (إطلالة من الأعلى)
{
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshStandardMaterial({ color: 0x7fc97f, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.12;
  ground.receiveShadow = true;
  scene.add(ground);
  const path = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 6), new THREE.MeshStandardMaterial({ color: 0xd9c7a5, roughness: 1 }));
  path.position.set(-6.8, -0.08, 8.6);
  scene.add(path);
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x7f5539, roughness: 1, flatShading: true });
  const leafM = new THREE.MeshStandardMaterial({ color: 0x2d9d5f, roughness: 1, flatShading: true });
  for (const [tx, tz, s] of [[-11, -3.5, 1.2], [-10.5, 4, 0.9], [12, -5.5, 1.1], [12, 5.5, 1.25], [3, -9, 1.0]] as const) {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    tree.scale.setScalar(s);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.4, 8), trunkM);
    trunk.position.y = 0.7; trunk.castShadow = true;
    tree.add(trunk);
    for (let i = 0; i < 3; i++) {
      const blob = new THREE.Mesh(new THREE.SphereGeometry(0.85 - i * 0.16, 8, 6), leafM);
      blob.position.set((i % 2 ? 0.3 : -0.25), 1.7 + i * 0.45, (i % 2 ? -0.2 : 0.25));
      blob.castShadow = true;
      tree.add(blob);
    }
    scene.add(tree);
  }
}

const world: ClinicWorld = buildClinic(scene);
const audio = new GameAudio();
const IS_TOUCH = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

// ── الطبيب: نموذج Mixamo واقعي (Adam بملابس فاتحة + سماعة صدر) ──
let riggedReady = false;
let doctor: Human;
try {
  riggedReady = await loadRiggedAssets();
  if (!riggedReady) throw new Error('rigged assets unavailable');
  doctor = makeRiggedHuman({ base: 'Chad', doctor: true });
} catch (e) {
  console.warn('[rigged] doctor rigged creation failed, procedural fallback', e);
  riggedReady = false;
  doctor = makeHuman({ skin: 0xf2c79b, hair: 0x2b2118, hijab: 0x0e7c86, top: 0x219ebc, bottom: 0x126782, coat: true, female: true });
}
doctor.group.position.set(5.3, 0, 3.1);
doctor.group.rotation.y = Math.PI;
scene.add(doctor.group);
const heldHolder = new THREE.Group();
doctor.handR.add(heldHolder);

// ── نماذج GLB الحقيقية للأجهزة (مع بدائل إجرائية فورية) ──
const glbCache = new Map<DeviceId, THREE.Group>();
function stationVisual(id: DeviceId): THREE.Object3D {
  const cached = glbCache.get(id);
  if (cached) {
    const c = cached.clone(true);
    c.scale.setScalar(1.3);
    c.position.y = -0.17;
    c.rotation.y = 0.6;
    if (id === 'thermo') c.rotation.z = 0.85;
    return c;
  }
  const p = makeDeviceProp(id);
  p.scale.setScalar(1.4);
  p.rotation.y = 0.5;
  return p;
}
function heldVisual(id: DeviceId): THREE.Object3D {
  const cached = glbCache.get(id);
  const v = cached ? cached.clone(true) : makeDeviceProp(id);
  if (cached && id === 'thermo') v.scale.setScalar(1.3);
  v.position.set(0, -0.03, 0.07);
  v.rotation.set(0.5, 0.2, 0.15);
  return v;
}
function refreshHeldVisual() {
  heldHolder.clear();
  if (held) heldHolder.add(heldVisual(held));
}
async function loadDeviceGLB(id: DeviceId, url: string, target: number) {
  const g = await loadNormalizedGLB(url, target);
  if (!g) return;
  glbCache.set(id, g);
  const st = world.stations.find((s) => s.id === id);
  if (st && held !== id) {
    st.anchor.clear();
    st.anchor.add(stationVisual(id));
  }
  if (held === id) refreshHeldVisual();
}
void loadDeviceGLB('stethoscope', 'models/stethoscope-poly.glb', 0.46);
void loadDeviceGLB('thermo', 'models/thermometer-poly.glb', 0.34);

// ── حالة اللعبة ──
let day = 1;
let money = 0;
let score = 0;
let servedTotal = 0;
let servedToday = 0;
let dayMoney = 0;
let held: DeviceId | null = null;
let started = false;
let examining: { device: DeviceId; patient: Patient; progress: number; tickAt: number } | null = null;
let daySummaryShown = false;

interface Patient {
  id: number;
  num: number;
  name: string;
  caseDef: CaseDef;
  human: Human;
  state: 'waiting' | 'entering' | 'exam' | 'leaving' | 'gone';
  seatIdx: number;
  talked: boolean;
  examined: Set<DeviceId>;
  findingsOrder: DeviceId[];
  visitedAt: number;
  path: THREE.Vector3[];
  pathIdx: number;
  bubble: THREE.Sprite;
  moodSprite: THREE.Sprite | null;
}

const patients: Patient[] = [];
let activePatient: Patient | null = null;
let nextPatientId = 1;
let nextQueueNum = 1;

const nameDeck = [...PATIENT_NAMES].sort(() => Math.random() - 0.5);
let caseDeck: CaseDef[] = [...CASES].sort(() => Math.random() - 0.5);
function nextName() {
  if (!nameDeck.length) nameDeck.push(...PATIENT_NAMES.filter((n) => !patients.some((p) => p.name === n)).sort(() => Math.random() - 0.5));
  return nameDeck.pop()!;
}
function nextCase() {
  if (!caseDeck.length) caseDeck = [...CASES].sort(() => Math.random() - 0.5);
  return caseDeck.pop()!;
}

function textSprite(draw: (c: CanvasRenderingContext2D) => void, w = 160, h = 160) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(0.42, 0.42, 1);
  return sp;
}
function numberBubble(n: number) {
  return textSprite((c) => {
    c.fillStyle = '#0e7c86';
    c.beginPath(); c.arc(80, 80, 62, 0, Math.PI * 2); c.fill();
    c.lineWidth = 8; c.strokeStyle = '#ffffff'; c.stroke();
    c.fillStyle = '#ffffff';
    c.font = '900 72px Cairo, sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(n), 80, 84);
  });
}
function moodBubble(emoji: string) {
  const sp = textSprite((c) => {
    c.font = '96px serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(emoji, 80, 88);
  });
  sp.scale.set(0.55, 0.55, 1);
  return sp;
}

const randomOf = <T,>(arr: readonly T[]) => arr[Math.floor(Math.random() * arr.length)];

function spawnPatient() {
  const usedSeats = new Set(patients.filter((p) => p.state === 'waiting' && p.seatIdx >= 0).map((p) => p.seatIdx));
  const freeIdx = world.waitingSeats.findIndex((_, i) => !usedSeats.has(i));
  if (freeIdx < 0) return;
  const seat: SeatSpot = world.waitingSeats[freeIdx];
  const makeProcedural = (): Human => makeHuman({
    skin: randomOf(SKIN_TONES),
    hair: randomOf(HAIR_COLORS),
    hijab: null,
    top: randomOf(CLOTHES),
    bottom: randomOf([0x33566e, 0x5a4a3a, 0x2d3142, 0x6b705c, 0x9a3412]),
    female: false,
    beard: Math.random() < 0.35,
  });
  let human: Human;
  if (riggedReady) {
    try {
      const skinTints: [number, number, number][] = [[1, 1, 1], [0.94, 0.82, 0.74], [1.06, 0.96, 0.88], [0.86, 0.72, 0.64]];
      human = makeRiggedHuman({
        base: randomOf(['Brian', 'Alex', 'Josh'] as const),
        skinTint: randomOf(skinTints),
        topTint: randomOf(CLOTHES),
        bottomTint: randomOf(CLOTHES),
        scaleMul: 0.98 + Math.random() * 0.07,
      });
    } catch {
      human = makeProcedural();
    }
  } else {
    human = makeProcedural();
  }
  human.group.position.set(seat.x, seat.y, seat.z);
  human.group.rotation.y = seat.rotY;
  scene.add(human.group);
  const bubble = numberBubble(nextQueueNum);
  bubble.position.set(0, 2.15, 0);
  human.group.add(bubble);
  const MALE_NAMES = ['Amine', 'Sofiane', 'Karim', 'Walid', 'Omar', 'Ramy', 'Yacine', 'Bilal', 'Mohamed', 'Ali', 'Hamza', 'Anis', 'Idir', 'Yusuf', 'Redouane', 'Massinissa'];
  const freeMaleNames = MALE_NAMES.filter((n) => !patients.some((x) => x.name === n));
  const patientName = freeMaleNames.length ? randomOf(freeMaleNames) : randomOf(MALE_NAMES);
  const p: Patient = {
    id: nextPatientId++, num: nextQueueNum++, name: patientName, caseDef: nextCase(),
    human, state: 'waiting', seatIdx: freeIdx, talked: false,
    examined: new Set(), findingsOrder: [], visitedAt: performance.now(),
    path: [], pathIdx: 0, bubble, moodSprite: null,
  };
  patients.push(p);
  refreshQueue();
  if (started) showToast(`#${p.num} ${p.name} — ${t('toast_new_patient')}`);
}

function callNextPatient() {
  if (activePatient) { toastObjective(); return; }
  const p = patients.find((x) => x.state === 'waiting');
  if (!p) { showToast(t('queue_empty')); return; }
  audio.bell();
  p.state = 'entering';
  p.seatIdx = -1;
  const seat = world.waitingSeats.find(() => false); // (لا شيء — أعدنا استخدام المسار فقط)
  void seat;
  p.path = [
    new THREE.Vector3(p.human.group.position.x, 0, -2.9),
    new THREE.Vector3(1.2, 0, 0).add(new THREE.Vector3(0, 0, 0)),
    new THREE.Vector3(5.2, 0, 1.35),
    new THREE.Vector3(world.examSeat.x, world.examSeat.y, world.examSeat.z),
  ];
  p.pathIdx = 0;
  refreshAll();
}

function sendPatientHome(p: Patient, happy: boolean) {
  p.state = 'leaving';
  const mood = moodBubble(happy ? '😊' : '😟');
  mood.position.set(0, 2.3, 0);
  p.human.group.add(mood);
  p.moodSprite = mood;
  p.path = [
    new THREE.Vector3(world.examStand.x, 0, world.examStand.z),
    new THREE.Vector3(world.doorGap.x, 0, 0),
    new THREE.Vector3(world.entrance.x, 0, world.entrance.z),
    new THREE.Vector3(world.exitPoint.x, 0, world.exitPoint.z + 0.6),
  ];
  p.pathIdx = 0;
  p.human.group.position.y = 0;
  if (activePatient === p) activePatient = null;
  refreshAll();
}

// ── عناصر الواجهة ──
const $ = (id: string) => document.getElementById(id)!;
const els = {
  title: $('ui-title'), subtitle: $('ui-subtitle'), langSelect: $('lang-select') as HTMLSelectElement,
  statDay: $('stat-day'), statMoney: $('stat-money'), statScore: $('stat-score'), statServed: $('stat-served'),
  objective: $('objective-text'), objectiveWrap: document.querySelector('.objective') as HTMLElement,
  queueList: $('queue-list'), queueEmpty: $('queue-empty'),
  currentWrap: $('current-wrap'), currentTitle: $('current-title'), diagChips: $('diag-chips'),
  queueRail: $('queue-rail'), patientBar: $('patient-bar'), pbName: $('pb-name'), pbChips: $('pb-chips'),
  btnCall: $('btn-call'), btnLangCycle: $('btn-lang-cycle'),
  touchInteract: $('btn-touch-interact'), touchInteractIcon: $('touch-interact-icon'), touchInteractLabel: $('touch-interact-label'),
  heldBadge: $('held-badge'), btnTouchPutback: $('btn-touch-putback'),
  heldText: $('held-text'), heldIcon: $('held-icon'), btnPutback: $('btn-putback'),
  prompt: $('prompt'), promptText: $('prompt-text'),
  examProgress: $('exam-progress'), examBar: $('exam-bar'), examLabel: $('exam-label'),
  dialogue: $('dialogue'), dlgSpeaker: $('dlg-speaker'), dlgText: $('dlg-text'),
  findingCard: $('finding-card'), findingTitle: $('finding-title'), findingText: $('finding-text'),
  toast: $('toast'), controlsHint: $('controls-hint'),
  welcome: $('welcome-modal'), welcomeTitle: $('welcome-title'), welcomeBody: $('welcome-body'),
  help: $('help-modal'), helpText: $('help-text'),
  rxModal: $('rx-modal'), rxPatientLine: $('rx-patient-line'), rxComplaint: $('rx-complaint'),
  rxFindings: $('rx-findings'), rxDiagnosis: $('rx-diagnosis') as HTMLSelectElement,
  rxMeds: $('rx-meds'), rxDose: $('rx-dose') as HTMLSelectElement, rxDuration: $('rx-duration') as HTMLSelectElement,
  rxDaysSuffix: $('rx-days-suffix'), rxForm: $('rx-form'), rxResult: $('rx-result'),
  rxStars: $('rx-stars'), rxEarnedLine: $('rx-earned-line'), rxCorrect: $('rx-correct-answer'), rxFeedback: $('rx-feedback'),
  dayModal: $('day-modal'), sumPatients: $('sum-patients'), sumMoney: $('sum-money'), sumScore: $('sum-score'),
};

let toastTimer: number | undefined;
function showToast(msg: string, ms = 3200) {
  els.toast.textContent = msg;
  els.toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { els.toast.hidden = true; }, ms);
}
function toastObjective() { showToast(els.objective.textContent || ''); }

function refreshStatic() {
  document.documentElement.lang = lang;
  document.documentElement.dir = LANG_DIR[lang];
  els.title.textContent = t('title');
  els.subtitle.textContent = t('subtitle');
  els.langSelect.value = lang;
  els.helpText.textContent = IS_TOUCH ? t('help_body_touch') : t('help_body');
  els.welcomeTitle.textContent = t('welcome_title');
  els.welcomeBody.textContent = t('welcome_body');
  els.rxDaysSuffix.textContent = t('rx_days_suffix');
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.getAttribute('data-i18n') as DictKey);
  });
  $('btn-sound').textContent = audio.enabled ? '🔊' : '🔇';
}

function neededRemaining(p: Patient) {
  return p.caseDef.neededDevices.filter((d) => !p.examined.has(d)).length;
}

function refreshObjective() {
  els.btnCall.classList.toggle('glow', started && !activePatient);
  let key: DictKey;
  if (examining) key = 'examining';
  else if (!activePatient) key = 'objective_call';
  else if (!activePatient.talked) key = 'objective_talk';
  else if (neededRemaining(activePatient) > 0) key = 'objective_examine';
  else if (activePatient.talked && activePatient.examined.size > 0) key = 'objective_prescription';
  else key = 'objective_free';
  // على اللمس لا نذكر حرف E (لا لوحة مفاتيح) — نستبدله بعبارة زر التفاعل
  let objText = t(key);
  if (IS_TOUCH) {
    const w = t('tap_button');
    objText = objText.replace(/\(E\)/g, `(${w})`).replace(/(\s)E(\s)/g, `$1${w}$2`);
  }
  els.objective.textContent = objText;
}

function refreshQueue() {
  els.queueList.innerHTML = '';
  const visible = patients.filter((p) => p.state !== 'gone');
  for (const p of visible) {
    const li = document.createElement('li');
    if (p === activePatient) li.className = 'active';
    const statusKey: DictKey = p.state === 'exam' || p.state === 'entering' ? 'status_exam' : p.state === 'leaving' ? 'status_done' : 'status_waiting';
    li.innerHTML = `<span>#${p.num} ${p.name}</span><span class="st">${t(statusKey)}</span>`;
    els.queueList.appendChild(li);
  }
  els.queueEmpty.hidden = visible.length > 0;
  if (!visible.length) els.queueEmpty.textContent = t('queue_empty');

  if (activePatient) {
    els.currentWrap.hidden = false;
    els.currentTitle.textContent = `${t('current_patient')}: #${activePatient.num} ${activePatient.name}`;
    els.diagChips.innerHTML = '';
    const talkChip = document.createElement('span');
    talkChip.className = 'chip ' + (activePatient.talked ? 'done' : 'todo');
    talkChip.textContent = `${activePatient.talked ? '✓' : '…'} ${t('talked_label')}`;
    els.diagChips.appendChild(talkChip);
    for (const d of activePatient.caseDef.neededDevices) {
      const chip = document.createElement('span');
      const done = activePatient.examined.has(d);
      chip.className = 'chip ' + (done ? 'done' : 'todo');
      chip.textContent = `${done ? '✓' : DEVICE_ICON[d]} ${t(('device_' + d) as DictKey)}`;
      els.diagChips.appendChild(chip);
    }
  } else {
    els.currentWrap.hidden = true;
  }

  // ── وضع الهاتف: سكة جانبية مرقمة + شريط مريض مدمج بأيقونات ──
  els.queueRail.innerHTML = '';
  for (const p of visible) {
    const dot = document.createElement('div');
    dot.className = 'queue-dot' + (p === activePatient ? ' active' : p.state === 'leaving' ? ' leaving' : '');
    dot.textContent = String(p.num);
    dot.title = `#${p.num} ${p.name}`;
    els.queueRail.appendChild(dot);
  }
  if (activePatient) {
    els.pbName.textContent = `#${activePatient.num} ${activePatient.name}`;
    els.pbChips.innerHTML = '';
    const talk = document.createElement('span');
    talk.className = 'pb-chip talk ' + (activePatient.talked ? 'done' : 'todo');
    talk.textContent = activePatient.talked ? '💬✓' : '💬';
    els.pbChips.appendChild(talk);
    for (const d of activePatient.caseDef.neededDevices) {
      const chip = document.createElement('span');
      const done = activePatient.examined.has(d);
      chip.className = 'pb-chip ' + (done ? 'done' : 'todo');
      chip.textContent = done ? '✓' : DEVICE_ICON[d];
      chip.title = t(('device_' + d) as DictKey);
      els.pbChips.appendChild(chip);
    }
  }
}

function refreshHeld() {
  els.btnTouchPutback.hidden = !held;
  if (held) {
    els.heldBadge.hidden = false;
    els.heldBadge.textContent = DEVICE_ICON[held];
    els.heldBadge.style.background = '#' + DEVICE_COLORS[held].toString(16).padStart(6, '0');
    els.heldIcon.textContent = DEVICE_ICON[held];
    els.heldIcon.style.color = '#' + DEVICE_COLORS[held].toString(16).padStart(6, '0');
    els.heldText.textContent = `${t('holding')}: ${t(('device_' + held) as DictKey)}`;
    els.btnPutback.hidden = false;
  } else {
    els.heldBadge.hidden = true;
    els.heldIcon.textContent = '✋';
    els.heldIcon.style.color = '';
    els.heldText.textContent = t('held_nothing');
    els.btnPutback.hidden = true;
  }
  refreshRings();
}

function refreshRings() {
  for (const st of world.stations) {
    st.ring.visible = !!activePatient && activePatient.talked
      && activePatient.caseDef.neededDevices.includes(st.id)
      && !activePatient.examined.has(st.id)
      && held !== st.id;
  }
}

function refreshStats() {
  els.statDay.textContent = fmt(day);
  els.statMoney.textContent = `${fmt(money)} ${CURRENCY[lang]}`;
  els.statScore.textContent = fmt(score);
  els.statServed.textContent = fmt(servedTotal);
}

function refreshAll() {
  refreshObjective();
  refreshQueue();
  refreshHeld();
  refreshStats();
}

// ── التفاعلات ──
type Interact =
  | { kind: 'patient-talk' }
  | { kind: 'patient-examine'; device: DeviceId }
  | { kind: 'pickup'; device: DeviceId }
  | { kind: 'putback' }
  | { kind: 'desk-rx' }
  | { kind: 'desk-call' };

function modalOpen() {
  return !els.welcome.hidden || !els.help.hidden || !els.rxModal.hidden || !els.dayModal.hidden;
}

function nearestInteract(): { act: Interact; label: string } | null {
  if (!started || examining || modalOpen()) return null;
  const dp = doctor.group.position;
  const candidates: { act: Interact; label: string; dist: number }[] = [];

  if (activePatient && activePatient.state === 'exam') {
    const d = Math.hypot(dp.x - world.examSeat.x, dp.z - world.examSeat.z);
    if (d < 2.4) {
      if (held) candidates.push({ act: { kind: 'patient-examine', device: held }, label: `${t('prompt_examine')} ${t(('device_' + held) as DictKey)}`, dist: d / 2.4 });
      else candidates.push({ act: { kind: 'patient-talk' }, label: t('prompt_talk'), dist: d / 2.4 });
    }
  }
  // الأجهزة من الرفوف
  for (const st of world.stations) {
    const d = Math.hypot(dp.x - st.pos.x, dp.z - (st.pos.z + 0.9));
    if (d < 1.8) {
      if (held === st.id) candidates.push({ act: { kind: 'putback' }, label: `${t('prompt_putback')} ${t(('device_' + st.id) as DictKey)}`, dist: d / 1.8 });
      else candidates.push({ act: { kind: 'pickup', device: st.id }, label: `${t('prompt_pickup')} ${t(('device_' + st.id) as DictKey)}`, dist: d / 1.8 });
    }
  }
  // المكتب / الحاسوب
  {
    const d = Math.hypot(dp.x - world.deskFront.x, dp.z - world.deskFront.z);
    if (d < 2.1) {
      if (activePatient) candidates.push({ act: { kind: 'desk-rx' }, label: t('prompt_desk_rx'), dist: d / 2.1 });
      else candidates.push({ act: { kind: 'desk-call' }, label: t('prompt_desk_call'), dist: d / 2.1 });
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => a.dist - b.dist);
  return candidates[0];
}

function doInteract() {
  if (!started || modalOpen() || examining) return;
  // زر اللمس يغلق الحوار/نتيجة الفحص أولاً (مثل E على لوحة المفاتيح)
  if (!els.findingCard.hidden) { els.findingCard.hidden = true; return; }
  if (!els.dialogue.hidden) { closeDialogue(); return; }
  const near = nearestInteract();
  if (!near) return;
  const act = near.act;
  switch (act.kind) {
    case 'patient-talk': if (activePatient) talkToPatient(activePatient); break;
    case 'patient-examine': if (activePatient) startExamining(activePatient, act.device); break;
    case 'pickup': pickupDevice(act.device); break;
    case 'putback': putBackDevice(); break;
    case 'desk-rx': openPrescription(); break;
    case 'desk-call': callNextPatient(); break;
  }
}

function pickupDevice(id: DeviceId) {
  if (held === id) { putBackDevice(); return; }
  // إرجاع الحالي إن وُجد، ثم إمساك الجديد
  held = null;
  const st = world.stations.find((s) => s.id === id)!;
  st.anchor.clear();
  held = id;
  refreshHeldVisual();
  audio.pickup();
  refreshAll();
}

function putBackDevice() {
  if (!held) return;
  const st = world.stations.find((s) => s.id === held)!;
  st.anchor.clear();
  st.anchor.add(stationVisual(held));
  held = null;
  refreshHeldVisual();
  audio.putback();
  refreshAll();
}

let dialoguePatient: Patient | null = null;
function talkToPatient(p: Patient) {
  p.talked = true;
  dialoguePatient = p;
  els.dlgSpeaker.textContent = `${t('speaker_patient')} — ${p.name} #${p.num}`;
  els.dlgText.textContent = p.caseDef.complaint[lang];
  els.dialogue.hidden = false;
  els.findingCard.hidden = true;
  audio.click();
  refreshAll();
}
function closeDialogue() {
  els.dialogue.hidden = true;
  dialoguePatient = null;
  refreshObjective();
}

function startExamining(p: Patient, device: DeviceId) {
  if (examining) return;
  examining = { device, patient: p, progress: 0, tickAt: 0 };
  els.examLabel.textContent = `${t('examining')} ${t(('device_' + device) as DictKey)}…`;
  els.examProgress.hidden = false;
  els.prompt.hidden = true;
  faceToward(doctor.group, world.examSeat.x, world.examSeat.z);
  audio.click();
}

let findingTimer: number | undefined;
function finishExamining() {
  if (!examining) return;
  const { device, patient } = examining;
  examining = null;
  els.examProgress.hidden = true;
  const isNew = !patient.examined.has(device);
  patient.examined.add(device);
  if (isNew) patient.findingsOrder.push(device);
  const specific = patient.caseDef.findings[device];
  els.findingTitle.textContent = `${DEVICE_ICON[device]} ${t(('device_' + device) as DictKey)}`;
  els.findingText.textContent = specific ? specific[lang] : t(('normal_' + device) as DictKey);
  els.findingCard.hidden = false;
  window.clearTimeout(findingTimer);
  findingTimer = window.setTimeout(() => { els.findingCard.hidden = true; }, 6000);
  els.dialogue.hidden = true;
  audio.success();
  refreshAll();
}

// ── الوصفة ──
function findingTextFor(p: Patient, device: DeviceId): string {
  const specific = p.caseDef.findings[device];
  return specific ? specific[lang] : t(('normal_' + device) as DictKey);
}

function openPrescription() {
  const p = activePatient;
  if (!p) return;
  audio.paper();
  els.rxPatientLine.textContent = `${t('rx_patient')}: #${p.num} ${p.name}`;
  els.rxComplaint.textContent = p.caseDef.complaint[lang];
  els.rxFindings.innerHTML = '';
  if (!p.findingsOrder.length) {
    const li = document.createElement('li');
    li.textContent = t('rx_no_findings');
    li.style.color = '#c1121f';
    els.rxFindings.appendChild(li);
  } else {
    for (const d of p.findingsOrder) {
      const li = document.createElement('li');
      li.textContent = `${DEVICE_ICON[d]} ${findingTextFor(p, d)}`;
      els.rxFindings.appendChild(li);
    }
  }
  els.rxDiagnosis.innerHTML = `<option value="" disabled selected>—</option>` +
    DIAGNOSES.map((d) => `<option value="${d}">${t(('diag_' + d) as DictKey)}</option>`).join('');
  els.rxMeds.innerHTML = '';
  for (const m of MEDS) {
    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.value = m;
    label.appendChild(cb);
    label.appendChild(document.createTextNode(t(('med_' + m) as DictKey)));
    els.rxMeds.appendChild(label);
  }
  els.rxDose.value = '1-0-1';
  els.rxDuration.value = '5';
  els.rxForm.hidden = false;
  els.rxResult.hidden = true;
  els.rxModal.hidden = false;
}

let pendingPatient: Patient | null = null;
function signPrescription() {
  const p = activePatient;
  if (!p) return;
  const diag = els.rxDiagnosis.value as '' | (typeof DIAGNOSES)[number];
  const meds = [...els.rxMeds.querySelectorAll<HTMLInputElement>('input:checked')].map((i) => i.value as MedId);
  if (!diag || !meds.length) {
    showToast(`${t('rx_diagnosis')} + ${t('rx_medicines')}`, 2000);
    audio.sad();
    return;
  }
  audio.paper();
  const feedback: string[] = [];
  let points = 0;
  const diagOk = diag === p.caseDef.id;
  if (diagOk) { points += 50; feedback.push(`✓ ${t('rx_diagnosis')}: ${t(('diag_' + diag) as DictKey)}`); }
  else feedback.push(`✗ ${t('rx_diagnosis')}: ${t(('diag_' + diag) as DictKey)}`);
  for (const m of meds) {
    if (p.caseDef.correctMeds.includes(m)) { points += 30; feedback.push(`✓ ${t(('med_' + m) as DictKey)}`); }
    else { points -= 20; feedback.push(`✗ ${t(('med_' + m) as DictKey)}`); }
  }
  const neededDone = p.caseDef.neededDevices.filter((d) => p.examined.has(d)).length;
  points += neededDone * 10;
  if (p.talked) points += 10;
  points = Math.max(0, points);
  const earned = Math.max(200, 400 + points * 8);
  const stars = points >= 110 ? 5 : points >= 80 ? 4 : points >= 50 ? 3 : points >= 20 ? 2 : 1;

  score += points;
  money += earned;
  dayMoney += earned;
  servedTotal++;
  servedToday++;

  els.rxFeedback.innerHTML = '';
  for (const line of feedback) {
    const li = document.createElement('li');
    li.textContent = line;
    li.style.color = line.startsWith('✓') ? '#1b7a4d' : '#c1121f';
    els.rxFeedback.appendChild(li);
  }
  els.rxCorrect.textContent =
    `${t(('diag_' + p.caseDef.id) as DictKey)} — ${p.caseDef.correctMeds.map((m) => t(('med_' + m) as DictKey)).join('، ')}`;
  els.rxStars.textContent = '★'.repeat(stars) + '☆'.repeat(5 - stars);
  els.rxStars.style.color = stars >= 3 ? '#ffb703' : '#adb5bd';
  els.rxEarnedLine.innerHTML = `${t('rx_earned')}: <strong>${fmt(earned)} ${CURRENCY[lang]}</strong> · ${t('rx_satisfaction')}: ${stars}/5`;
  els.rxForm.hidden = true;
  els.rxResult.hidden = false;
  pendingPatient = p;
  if (stars >= 3) audio.success(); else audio.sad();
  refreshStats();
}

function finishPrescription() {
  els.rxModal.hidden = true;
  const p = pendingPatient ?? activePatient;
  pendingPatient = null;
  if (p) {
    const happy = els.rxStars.textContent.startsWith('★★★') || els.rxStars.textContent.startsWith('★★★★');
    sendPatientHome(p, happy || els.rxStars.textContent.length >= 3);
    showToast(happy ? t('toast_patient_left_happy') : t('toast_patient_left_sad'), 3600);
  }
  refreshAll();
  checkDayEndSoon();
}

function checkDayEndSoon() {
  if (servedToday >= 5 && !daySummaryShown) {
    daySummaryShown = true;
    window.setTimeout(() => {
      els.sumPatients.textContent = fmt(servedToday);
      els.sumMoney.textContent = `${fmt(dayMoney)} ${CURRENCY[lang]}`;
      els.sumScore.textContent = fmt(score);
      els.dayModal.hidden = false;
    }, 1800);
  }
}

// ── الإدخال: لوحة مفاتيح + فأرة + لمس ──
const keys = new Set<string>();
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === 'KeyE') {
    if (!els.findingCard.hidden) { els.findingCard.hidden = true; return; }
    if (!els.dialogue.hidden) { closeDialogue(); return; }
    doInteract();
  }
  if (e.code === 'KeyF' && !modalOpen()) putBackDevice();
  if (e.code === 'Escape') {
    els.findingCard.hidden = true;
    closeDialogue();
    if (!els.help.hidden) els.help.hidden = true;
    if (!els.rxModal.hidden && els.rxForm.hidden === false) els.rxModal.hidden = true;
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));

let camYaw = 0.18;
let camPitch = 0.66;
let camDist = 7.0;
let dragging = false;
let lastPX = 0, lastPY = 0;
renderer.domElement.addEventListener('pointerdown', (e) => {
  dragging = true; lastPX = e.clientX; lastPY = e.clientY;
  renderer.domElement.setPointerCapture(e.pointerId);
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastPX, dy = e.clientY - lastPY;
  lastPX = e.clientX; lastPY = e.clientY;
  camYaw -= dx * 0.005;
  camPitch = THREE.MathUtils.clamp(camPitch + dy * 0.004, 0.15, 1.25);
});
renderer.domElement.addEventListener('pointerup', () => { dragging = false; });
renderer.domElement.addEventListener('wheel', (e) => {
  camDist = THREE.MathUtils.clamp(camDist + e.deltaY * 0.01, 3.2, 10);
}, { passive: true });

// عصا تحكم اللمس
const joy = { x: 0, y: 0, active: false, id: -1 };
const joyEl = $('joystick');
const knobEl = $('joystick-knob');
function joyHandle(e: PointerEvent) {
  const r = joyEl.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let dx = e.clientX - cx, dy = e.clientY - cy;
  const max = 42;
  const len = Math.hypot(dx, dy);
  if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
  joy.x = dx / max; joy.y = dy / max;
  knobEl.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
}
joyEl.addEventListener('pointerdown', (e) => { joy.active = true; joy.id = e.pointerId; joyEl.setPointerCapture(e.pointerId); joyHandle(e); });
joyEl.addEventListener('pointermove', (e) => { if (joy.active && e.pointerId === joy.id) joyHandle(e); });
const joyEnd = () => { joy.active = false; joy.x = 0; joy.y = 0; knobEl.style.transform = 'translate(-50%, -50%)'; };
joyEl.addEventListener('pointerup', joyEnd);
joyEl.addEventListener('pointercancel', joyEnd);
$('btn-touch-interact').addEventListener('pointerdown', (e) => { e.preventDefault(); doInteract(); });
if (IS_TOUCH) {
  $('touch-controls').hidden = false;
}

// ── أزرار الواجهة ──
const LANG_CYCLE_LABEL: Record<Lang, string> = { dz: 'دز', ar: 'ع', en: 'EN', fr: 'FR' };
function applyLang(newLang: Lang) {
  lang = newLang;
  localStorage.setItem('clinic-lang', lang);
  els.btnLangCycle.textContent = LANG_CYCLE_LABEL[lang];
  els.btnLangCycle.title = `${t('title')} · ${LANGS.map((l) => l.toUpperCase()).join('/')}`;
  if (!els.rxModal.hidden) els.rxModal.hidden = true;
  refreshStatic();
  refreshAll();
  if (dialoguePatient) {
    els.dlgSpeaker.textContent = `${t('speaker_patient')} — ${dialoguePatient.name} #${dialoguePatient.num}`;
    els.dlgText.textContent = dialoguePatient.caseDef.complaint[lang];
  }
}
els.langSelect.addEventListener('change', () => applyLang(els.langSelect.value as Lang));
els.btnLangCycle.addEventListener('click', () => {
  audio.click();
  const idx = LANGS.indexOf(lang);
  applyLang(LANGS[(idx + 1) % LANGS.length]);
});
els.btnTouchPutback.addEventListener('pointerdown', (e) => { e.preventDefault(); putBackDevice(); });
$('btn-call').addEventListener('click', () => { audio.click(); if (started && !modalOpen()) callNextPatient(); });
$('btn-help').addEventListener('click', () => { audio.click(); els.help.hidden = false; });
$('help-close').addEventListener('click', () => { els.help.hidden = true; });
$('btn-sound').addEventListener('click', () => {
  audio.enabled = !audio.enabled;
  $('btn-sound').textContent = audio.enabled ? '🔊' : '🔇';
  if (audio.enabled) audio.click();
});
els.btnPutback.addEventListener('click', () => putBackDevice());
$('dlg-close').addEventListener('click', closeDialogue);
$('finding-close').addEventListener('click', () => { window.clearTimeout(findingTimer); els.findingCard.hidden = true; });
$('rx-close').addEventListener('click', () => { els.rxModal.hidden = true; });
$('rx-sign').addEventListener('click', signPrescription);
$('rx-finish').addEventListener('click', finishPrescription);
$('btn-start').addEventListener('click', () => {
  started = true;
  els.welcome.hidden = true;
  audio.success();
  refreshAll();
});
$('day-continue').addEventListener('click', () => {
  els.dayModal.hidden = true;
  day++;
  servedToday = 0;
  dayMoney = 0;
  daySummaryShown = false;
  audio.bell();
  refreshAll();
  while (patients.filter((p) => p.state === 'waiting').length < 3) spawnPatient();
});

function faceToward(obj: THREE.Object3D, tx: number, tz: number) {
  const p = obj.position;
  const target = Math.atan2(tx - p.x, tz - p.z);
  let diff = target - obj.rotation.y;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  obj.rotation.y += diff * 0.18;
}

// ── تحديث المرضى ──
function updatePatient(p: Patient, tNow: number, dt: number) {
  const grp = p.human.group;
  if (p.state === 'waiting') {
    const coughing = (p.caseDef.id === 'flu' || p.caseDef.id === 'tonsillitis') && (tNow % 6) < 0.9;
    p.human.setPose(coughing ? 'cough' : 'sit', tNow);
    return;
  }
  if (p.state === 'exam') {
    p.human.setPose(dialoguePatient === p ? 'talk' : 'sit', tNow);
    return;
  }
  // entering / leaving: اتباع المسار
  if (p.pathIdx < p.path.length) {
    const target = p.path[p.pathIdx];
    const dx = target.x - grp.position.x;
    const dz = target.z - grp.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.18) {
      p.pathIdx++;
    } else {
      const speed = 1.7 * dt;
      grp.position.x += (dx / dist) * speed;
      grp.position.z += (dz / dist) * speed;
      faceToward(grp, target.x, target.z);
      p.human.setPose('walk', tNow, 1);
      return;
    }
  }
  if (p.state === 'entering') {
    // وصل إلى كرسي الفحص
    const seat = world.examSeat;
    grp.position.set(seat.x, seat.y, seat.z);
    grp.rotation.y = seat.rotY;
    p.state = 'exam';
    activePatient = p;
    // حرّر مقعد الانتظار لإفساح المجال لمريض جديد لاحقاً
    refreshAll();
    audio.bell();
  } else if (p.state === 'leaving') {
    p.state = 'gone';
    scene.remove(grp);
    // مريض جديد يصل بعد مغادرة الحالي بقليل
    window.setTimeout(() => { if (patients.filter((x) => x.state === 'waiting').length < 5) spawnPatient(); }, 2200);
    setTimeout(() => {
      const idx = patients.indexOf(p);
      if (idx >= 0) patients.splice(idx, 1);
      refreshQueue();
    }, 50);
    refreshQueue();
  }
}

// ── الحلقة الرئيسية ──
const clock = new THREE.Clock();
const camTarget = new THREE.Vector3();
let spawnCheckAt = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const tNow = clock.elapsedTime;

  // حركة الطبيبة
  const dp = doctor.group.position;
  let moving = false;
  let speedMul = 1;
  if (started && !modalOpen() && !examining) {
    const fwd = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const right = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
    const move = new THREE.Vector3();
    if (keys.has('ArrowUp')) move.add(fwd);
    if (keys.has('ArrowDown')) move.sub(fwd);
    if (keys.has('ArrowRight')) move.add(right);
    if (keys.has('ArrowLeft')) move.sub(right);
    if (joy.active || Math.abs(joy.x) > 0.08 || Math.abs(joy.y) > 0.08) {
      move.addScaledVector(fwd, -joy.y);
      move.addScaledVector(right, joy.x);
    }
    if (move.lengthSq() > 0.001) {
      move.normalize();
      const run = keys.has('ShiftLeft') || keys.has('ShiftRight');
      speedMul = run ? 1.65 : 1;
      const speed = 3.1 * speedMul * dt;
      dp.x += move.x * speed;
      dp.z += move.z * speed;
      resolveCollisions(dp, 0.34, world.colliders);
      faceToward(doctor.group, dp.x + move.x, dp.z + move.z);
      moving = true;
    }
  }

  // وضعية الطبيبة
  if (examining && activePatient) {
    doctor.setPose('use', tNow);
    faceToward(doctor.group, world.examSeat.x, world.examSeat.z);
    examining.progress += dt / 1.7;
    els.examBar.style.width = `${Math.min(100, examining.progress * 100)}%`;
    if (tNow - examining.tickAt > 0.28) {
      examining.tickAt = tNow;
      if (examining.device === 'stethoscope') audio.heartbeat(); else audio.tick();
    }
    if (examining.progress >= 1) finishExamining();
  } else if (moving) {
    doctor.setPose('walk', tNow, speedMul);
  } else {
    doctor.setPose('idle', tNow);
  }

  // المرضى
  for (const p of [...patients]) updatePatient(p, tNow, dt);

  // spawn دوري لملء الانتظار
  if (started && tNow > spawnCheckAt) {
    spawnCheckAt = tNow + 4;
    if (!daySummaryShown && patients.filter((p) => p.state === 'waiting').length < 3 && patients.length < 6) spawnPatient();
  }

  // الكاميرا
  camTarget.set(dp.x, dp.y + 1.45, dp.z);
  const cx = camTarget.x + Math.sin(camYaw) * Math.cos(camPitch) * camDist;
  const cy = camTarget.y + Math.sin(camPitch) * camDist;
  const cz = camTarget.z + Math.cos(camYaw) * Math.cos(camPitch) * camDist;
  camera.position.set(
    THREE.MathUtils.clamp(cx, -8.35, 8.35),
    Math.max(0.7, cy),
    THREE.MathUtils.clamp(cz, -5.35, 5.35),
  );
  if (examining) {
    // زوم خفيف على المريض أثناء الفحص
    const look = new THREE.Vector3(world.examSeat.x, 1.2, world.examSeat.z);
    camera.lookAt(look);
  } else {
    camera.lookAt(camTarget);
  }

  // موجه التفاعل (يختفي أثناء الحوار أو بطاقة نتيجة الفحص) + أيقونة زر اللمس السياقية
  const cardsOpen = !els.dialogue.hidden || !els.findingCard.hidden;
  const near = !examining && started && !modalOpen() && !cardsOpen ? nearestInteract() : null;
  if (near) {
    els.prompt.hidden = false;
    els.promptText.textContent = near.label;
  } else {
    els.prompt.hidden = true;
  }
  els.patientBar.hidden = !(activePatient && activePatient.state === 'exam' && !cardsOpen && !modalOpen());
  els.objectiveWrap.style.visibility = cardsOpen ? 'hidden' : 'visible';
  let touchIcon = '👆';
  let touchLabel = '';
  if (near) {
    switch (near.act.kind) {
      case 'patient-talk': touchIcon = '💬'; touchLabel = t('act_talk'); break;
      case 'patient-examine': touchIcon = DEVICE_ICON[near.act.device]; touchLabel = t('act_examine'); break;
      case 'pickup': touchIcon = DEVICE_ICON[near.act.device]; touchLabel = t('act_pickup'); break;
      case 'putback': touchIcon = '📥'; touchLabel = t('act_putback'); break;
      case 'desk-rx': touchIcon = '💊'; touchLabel = t('act_rx'); break;
      case 'desk-call': touchIcon = '🔔'; touchLabel = t('act_call'); break;
    }
  }
  if (els.touchInteractIcon.textContent !== touchIcon) els.touchInteractIcon.textContent = touchIcon;
  if (els.touchInteractLabel.textContent !== touchLabel) els.touchInteractLabel.textContent = touchLabel;

  // حلقات توجيه الأجهزة
  refreshRings();
  world.update(tNow);

  renderer.render(scene, camera);
}

function fitCamera() {
  camera.aspect = innerWidth / innerHeight;
  // إطار أوسع في الوضع العمودي للهاتف
  camera.fov = camera.aspect < 0.9 ? 72 : camera.aspect < 1.3 ? 62 : 52;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', fitCamera);
fitCamera();
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

// ── الإقلاع ──
// تسجيل Service Worker لدعم PWA (في المتصفح فقط، لا داخل تطبيق Capacitor)
if ('serviceWorker' in navigator && !((window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.())) {
  navigator.serviceWorker.register('sw.js').catch(() => undefined);
}
els.btnLangCycle.textContent = LANG_CYCLE_LABEL[lang];
refreshStatic();
refreshAll();
spawnPatient();
spawnPatient();
spawnPatient();
animate();
