// ── شخصيات Mixamo الواقعية (GLB مهيأة) + حركات KayKit مُعادة الاستهداف ────
// نفس واجهة Human في characters.ts: group عند القدمين، handR للجهاز الممسوك،
// setPose بنفس الوضعيات — فتبقى منطق اللعبة دون تغيير. عند غياب الأصول يقع
// البرنامج تلقائياً على الشخصيات الإجرائية (Fallback) في main.ts.

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
// @ts-ignore - لا توجد تعريفات نوع لهذا المسار في @types/three الحالية
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import type { Human } from './characters';

export const RIGGED_BASES = ['Chad', 'Brian', 'Alex', 'Josh'] as const;
export type RiggedBase = (typeof RIGGED_BASES)[number];

const baseCache = new Map<string, THREE.Group>();
const rawClips = new Map<string, THREE.AnimationClip>();
let assetsLoaded = false;

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);

export async function loadRiggedAssets(): Promise<boolean> {
  if (assetsLoaded) return true;
  try {
    const animsP = loader.loadAsync('models/kaykit-anims.glb');
    const basePs = RIGGED_BASES.map(async (b) => {
      const g = await loader.loadAsync(`models/characters/${b}.glb`);
      baseCache.set(b, g.scene);
    });
    const anims = await animsP;
    await Promise.all(basePs);
    for (const clip of anims.animations) rawClips.set(clip.name, clip);
    assetsLoaded = true;
    return true;
  } catch (e) {
    console.error('[rigged] asset load failed', e);
    return false;
  }
}

function findBone(root: THREE.Object3D, logical: string): THREE.Object3D | null {
  // ملاحظة: GLTFLoader في Three يزيل ':' من أسماء العظام (mixamorig8Head بلا نقطتين)
  let found: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (!found && (o.name === logical || o.name.endsWith(logical))) found = o;
  });
  return found;
}

function bonePrefix(root: THREE.Object3D): string {
  const hips = findBone(root, 'Hips');
  if (hips) return hips.name.slice(0, hips.name.length - 'Hips'.length);
  return 'mixamorig';
}

function tintOf(hex: number): [number, number, number] {
  const c = new THREE.Color(hex);
  // تحويل لون الواجهة إلى عامل مضاعِف حول خامة FBX (أساسها 0.8)
  return [Math.min(1.6, c.r * 1.7), Math.min(1.6, c.g * 1.7), Math.min(1.6, c.b * 1.7)];
}

function applyTint(meshes: THREE.Mesh[], factor: [number, number, number]) {
  for (const m of meshes) {
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mt of mats) {
      const std = mt as THREE.MeshStandardMaterial;
      if (std && std.color) std.color.setRGB(0.8 * factor[0], 0.8 * factor[1], 0.8 * factor[2]);
    }
  }
}

// إعادة تلوين النسيج: البذلة الكحلية -> أبيض طبي مع الحفاظ على التظليل
let whiteCoatTex: THREE.Texture | null = null;
function getWhiteCoatTexture(src: THREE.Texture): THREE.Texture {
  if (whiteCoatTex) return whiteCoatTex;
  const img = src.image as HTMLImageElement | HTMLCanvasElement | undefined;
  const w = (img as HTMLImageElement)?.naturalWidth || (src as THREE.Texture).image?.width || 1024;
  const h = (img as HTMLImageElement)?.naturalHeight || (src as THREE.Texture).image?.height || 1024;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d')!;
  ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (b > r + 16 && b > g + 6 && lum < 135) {
      const v = Math.min(255, 205 + lum * 0.45);
      px[i] = v; px[i + 1] = v * 0.995; px[i + 2] = v * 0.97;
    }
  }
  ctx.putImageData(data, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.flipY = false;
  tex.anisotropy = 4;
  whiteCoatTex = tex;
  return tex;
}

function stdMat(color: number, rough = 0.9): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, flatShading: false });
}

/** حجاب شرعي كامل: غطاء رأس + ستر رقبة/صدر يلتصق بعظم الرأس ويتبع حركته */
function buildHijab(color: number): THREE.Group {
  const g = new THREE.Group();
  const mat = stdMat(color);
  const matDS = stdMat(color);
  matDS.side = THREE.DoubleSide;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.135, 24, 18), mat);
  cap.scale.set(1.06, 1.14, 1.1);
  cap.position.set(0, 0.088, -0.042);
  cap.castShadow = true;
  g.add(cap);
  const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.21, 0.3, 24, 1, true), matDS);
  drape.position.set(0, -0.1, -0.028);
  drape.castShadow = true;
  g.add(drape);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.024, 10, 24), mat);
  band.rotation.x = 1.18;
  band.position.set(0, 0.032, 0.026);
  g.add(band);
  return g;
}

export interface RiggedOptions {
  base: RiggedBase;
  skinTint?: [number, number, number];
  topTint?: [number, number, number] | number;
  bottomTint?: [number, number, number] | number;
  hijab?: number | null;
  doctor?: boolean;
  sleeves?: number | null; // لون أكمام طويلة مضافة (Megan)
  scaleMul?: number;
}

function toFactor(v: [number, number, number] | number | undefined): [number, number, number] {
  if (v === undefined) return [1, 1, 1];
  if (typeof v === 'number') return tintOf(v);
  return v;
}

export function makeRiggedHuman(opts: RiggedOptions): Human {
  const template = baseCache.get(opts.base);
  if (!template) throw new Error(`rigged base not loaded: ${opts.base}`);
  const root = skeletonClone(template) as unknown as THREE.Group;

  // تطبيع الارتفاع إلى 1.70م مع قاعدة عند القدمين
  const bbox = new THREE.Box3().setFromObject(root);
  const height = Math.max(0.2, bbox.max.y - bbox.min.y);
  const s = (1.7 / height) * (opts.scaleMul ?? 1);
  root.scale.setScalar(s);
  const cx = (bbox.min.x + bbox.max.x) / 2;
  const cz = (bbox.min.z + bbox.max.z) / 2;
  root.position.set(-cx * s, -bbox.min.y * s, -cz * s);
  const group = new THREE.Group();
  group.add(root);
  root.updateMatrixWorld(true);

  // تصنيف الشبكات ونسخ الخامات للتلوين المستقل
  const hairMeshes: THREE.Mesh[] = [];
  const topMeshes: THREE.Mesh[] = [];
  const bottomMeshes: THREE.Mesh[] = [];
  const bodyMeshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const mesh = o as THREE.Mesh;
    mesh.castShadow = true;
    const cloned = Array.isArray(mesh.material) ? mesh.material.map((m) => (m as THREE.Material).clone()) : (mesh.material as THREE.Material).clone();
    mesh.material = cloned;
    const nm = (mesh.name || '').toLowerCase();
    if (nm.includes('hair') || nm.includes('eyelash')) hairMeshes.push(mesh);
    else if (/(shirt|suit|top|hoodie|jacket|dress)/.test(nm)) topMeshes.push(mesh);
    else if (/(pants|trouser|jeans|shorts|skirt)/.test(nm)) bottomMeshes.push(mesh);
    else bodyMeshes.push(mesh);
  });
  applyTint(bodyMeshes, opts.skinTint ?? [1, 1, 1]);
  applyTint(topMeshes, toFactor(opts.topTint));
  applyTint(bottomMeshes, toFactor(opts.bottomTint));

  const headBone = findBone(root, 'Head');
  const spine2Bone = findBone(root, 'Spine2') || findBone(root, 'Spine');
  const handRBone = findBone(root, 'RightHand');

  if (opts.doctor) {
    // مئزر أبيض: إعادة تلوين نسيج البذلة الكحلية
    const recolor = (meshes: THREE.Mesh[]) => {
      for (const m of meshes) {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mt of mats) {
          const std = mt as THREE.MeshStandardMaterial;
          if (std && std.map) std.map = getWhiteCoatTexture(std.map);
          if (std && std.color) std.color.setRGB(0.95, 0.95, 0.95);
        }
      }
    };
    recolor(topMeshes);
    recolor(bottomMeshes);
    // لا نخفي القبعة/القناع: حذفهما يترك فجوة مجوفة في الرأس (شبكة القبعة تغطي قمة الجمجمة)
  }

  if (opts.hijab != null) {
    for (const m of hairMeshes) {
      if (!(m.name || '').toLowerCase().includes('eyelash')) m.visible = false;
    }
    if (headBone) {
      const hg = buildHijab(opts.hijab);
      headBone.add(hg);
    }
  }

  if (opts.sleeves != null) {
    const sleeveMat = stdMat(opts.sleeves);
    const addSleeve = (fromName: string, toName: string, radius: number) => {
      const a = findBone(root, fromName);
      const b = findBone(root, toName);
      if (!a || !b) return;
      const pa = new THREE.Vector3();
      const pb = new THREE.Vector3();
      a.getWorldPosition(pa);
      b.getWorldPosition(pb);
      const dir = pb.clone().sub(pa);
      const len = dir.length() * 1.3;
      if (len < 0.01) return;
      const geo = new THREE.CylinderGeometry(radius * 0.92, radius, len, 12);
      const mesh = new THREE.Mesh(geo, sleeveMat);
      mesh.castShadow = true;
      mesh.position.copy(pa).add(pb).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      group.add(mesh);
      a.attach(mesh);
    };
    addSleeve('LeftArm', 'LeftForeArm', 0.058);
    addSleeve('LeftForeArm', 'LeftHand', 0.05);
    addSleeve('RightArm', 'RightForeArm', 0.058);
    addSleeve('RightForeArm', 'RightHand', 0.05);
  }

  // ── الحركات ──
  const prefix = bonePrefix(root);
  const mixer = new THREE.AnimationMixer(root);
  const LOGICAL_BONES = ['LeftToeBase', 'RightToeBase', 'LeftForeArm', 'RightForeArm', 'LeftUpLeg', 'RightUpLeg', 'LeftHand', 'RightHand', 'LeftArm', 'RightArm', 'LeftLeg', 'RightLeg', 'LeftFoot', 'RightFoot', 'Spine2', 'Spine', 'Hips', 'Head'];
  const clipFor = (kayName: string): THREE.AnimationClip | null => {
    const raw = rawClips.get(kayName);
    if (!raw) return null;
    const clip = raw.clone();
    for (const track of clip.tracks) {
      const dot = track.name.lastIndexOf('.');
      if (dot <= 0) continue;
      const nodePart = track.name.slice(0, dot);
      const prop = track.name.slice(dot);
      for (const logical of LOGICAL_BONES) {
        if (nodePart === logical || nodePart.endsWith(logical)) {
          track.name = prefix + logical + prop;
          break;
        }
      }
    }
    return clip;
  };
  const mkAction = (kayName: string, loop = THREE.LoopRepeat) => {
    const clip = clipFor(kayName);
    if (!clip) return null;
    const act = mixer.clipAction(clip);
    act.setLoop(loop, Infinity);
    return act;
  };
  const actions: Record<string, THREE.AnimationAction | null> = {
    idle: mkAction('Idle_A') || mkAction('Idle_B'),
    walk: mkAction('Walking_A'),
    run: mkAction('Running_A'),
    sit: mkAction('Sit_Chair_Idle'),
    talk: mkAction('Idle_A'),
    use: mkAction('Interact') || mkAction('Use_Item'),
    wave: mkAction('Waving'),
  };
  let current = 'idle';
  for (const a of Object.values(actions)) {
    if (a) { a.setEffectiveWeight(0); a.play(); }
  }
  if (actions.idle) actions.idle.setEffectiveWeight(1);

  const leftArm = findBone(root, 'LeftArm');
  const rightArm = findBone(root, 'RightArm');
  const rightFore = findBone(root, 'RightForeArm');
  const spine2 = spine2Bone;
  const head = headBone;
  const _biasQ = new THREE.Quaternion();
  const _tmpQ = new THREE.Quaternion();
  const _tmpQ2 = new THREE.Quaternion();
  const _xAxis = new THREE.Vector3(1, 0, 0);
  let lastT = 0;
  let lastPose = '';

  const setPose: Human['setPose'] = (pose, t, intensity = 1) => {
    const dt = THREE.MathUtils.clamp(t - lastT, 0, 0.06);
    lastT = t;
    let target: string = pose;
    if (pose === 'walk') target = (opts.doctor) ? (intensity > 1.3 ? 'run' : 'walk') : 'walk';
    if (pose === 'cough') target = current === 'sit' ? 'sit' : 'idle';
    if (pose === 'talk') target = 'talk';
    if (target !== lastPose) {
      const prev = actions[current];
      const next = actions[target] || actions.idle;
      if (next) {
        if (prev && prev !== next) prev.fadeOut(0.28);
        // ملاحظة: reset() في Three r180 لا يعيد الوزن إلى 1 — نضبطه صراحة قبل التلاشي
        next.reset();
        next.setEffectiveWeight(1);
        next.fadeIn(0.28);
        next.play();
        next.setEffectiveTimeScale(
          target === 'walk' ? (opts.doctor ? 1.5 : 1.15) :
          (pose === 'walk' && intensity > 1.3) ? 1.6 :
          target === 'talk' ? 0.9 : 1,
        );
        current = target;
      }
      lastPose = target;
    }
    mixer.update(dt);

    // انحياز أمامي للذراعين: اليدان تبقيان بجانب الجسم للأمام قليلاً ولا ترجعان خلف الظهر
    if (pose !== 'use') {
      for (const arm of [leftArm, rightArm]) {
        if (!arm || !arm.parent) continue;
        arm.parent.getWorldQuaternion(_tmpQ2);
        arm.getWorldQuaternion(_tmpQ);
        _biasQ.setFromAxisAngle(_xAxis, -0.32);
        _biasQ.multiply(_tmpQ);
        _tmpQ2.invert().multiply(_biasQ);
        arm.quaternion.copy(_tmpQ2);
      }
    }

    // طبقات إضافية فوق الحركات (سعال/كلام/فحص)
    const eul = new THREE.Euler();
    const q = new THREE.Quaternion();
    if (pose === 'cough' && spine2 && head) {
      const pulse = Math.pow(Math.max(0, Math.sin(t * 5.2)), 3) * 0.5;
      eul.set(pulse, 0, 0); q.setFromEuler(eul);
      spine2.quaternion.multiply(q);
      head.quaternion.multiply(q);
    } else if (pose === 'talk' && head) {
      eul.set(Math.sin(t * 2.3) * 0.07, Math.sin(t * 1.6) * 0.11, 0); q.setFromEuler(eul);
      head.quaternion.multiply(q);
    }
    if (pose === 'use') {
      if (rightArm) {
        eul.set(-1.05, 0, -0.18); q.setFromEuler(eul);
        rightArm.quaternion.multiply(q);
      }
      if (rightFore) {
        eul.set(-0.35, 0, 0); q.setFromEuler(eul);
        rightFore.quaternion.multiply(q);
      }
    }
  };
  setPose('idle', 0);

  if (!headBone || !handRBone) throw new Error('missing bones in rigged model');
  return { group, handR: handRBone, head: headBone, setPose };
}
