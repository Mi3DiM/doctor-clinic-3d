// ── شخصيات Low-Poly إجرائية متناسقة (طبيبة + مرضى) مع تحريك خوارزمي ────────
// كل شخصية: جذع ورأس وذراعان بساعدين وساقان بمفصلات Groups، فتتحرك بمشي/جلوس/فحص
// كأنها Rig مبسط. الجهاز الممسوك يُلصق بـ handR.

import * as THREE from 'three';

export interface HumanOptions {
  skin: number;
  hair: number;
  hijab?: number | null;
  top: number;
  bottom: number;
  coat?: boolean; // مئزر أبيض (الدكتورة)
  female?: boolean;
  beard?: boolean;
}

export interface Human {
  group: THREE.Group;
  handR: THREE.Object3D;
  head: THREE.Object3D;
  setPose: (pose: 'idle' | 'walk' | 'sit' | 'use' | 'cough' | 'talk', t: number, intensity?: number) => void;
}

const mat = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true });

function limb(r1: number, r2: number, len: number, color: number): THREE.Group {
  // مفصل في الأعلى، العضو يمتد نحو الأسفل (-Y)
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(r2, r1, len, 8);
  geo.translate(0, -len / 2, 0);
  const m = new THREE.Mesh(geo, mat(color));
  m.castShadow = true;
  g.add(m);
  return g;
}

export function makeHuman(o: HumanOptions): Human {
  const g = new THREE.Group();
  const skin = mat(o.skin);

  // ── الجذع ──
  const torso = new THREE.Group();
  torso.position.y = 0.98;
  g.add(torso);
  const chestGeo = new THREE.CylinderGeometry(o.female ? 0.17 : 0.19, 0.15, 0.52, 10);
  const chest = new THREE.Mesh(chestGeo, mat(o.top));
  chest.position.y = 0.26;
  chest.castShadow = true;
  torso.add(chest);
  if (o.coat) {
    // مئزر أبيض يغطي الجذع ويمتد أسفل الخصر من الخلف والأمام
    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.23, 0.78, 10, 1, true), mat(0xffffff));
    coat.position.y = 0.12;
    coat.castShadow = true;
    torso.add(coat);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.05), mat(0xffffff));
    collar.position.set(0, 0.44, 0.17);
    torso.add(collar);
    // سماعة حول الرقبة كعلامة بصرية للطبيبة
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.018, 8, 20, Math.PI * 1.5), mat(0xe63946));
    loop.position.set(0, 0.46, 0.1);
    loop.rotation.set(0.5, 0, Math.PI * 0.75);
    torso.add(loop);
  }

  // ── الرأس ──
  const head = new THREE.Group();
  head.position.y = 1.62;
  g.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), skin);
  skull.castShadow = true;
  head.add(skull);
  // عينان (الأمام +Z)
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), mat(0x1a1a1a));
    eye.position.set(sx * 0.055, 0.01, 0.145);
    head.add(eye);
  }
  if (o.hijab != null) {
    // حجاب: كرة أكبر مزاحة للخلف فيظهر الوجه من الأمام
    const hj = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 12), mat(o.hijab));
    hj.position.set(0, 0.035, -0.045);
    hj.castShadow = true;
    head.add(hj);
    // شريط أمامي
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.025, 8, 20), mat(o.hijab));
    band.rotation.x = Math.PI / 2.4;
    band.position.set(0, 0.05, -0.01);
    head.add(band);
  } else {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.162, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(o.hair));
    hair.position.y = 0.015;
    hair.castShadow = true;
    head.add(hair);
    if (o.female) {
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.09), mat(o.hair));
      back.position.set(0, -0.14, -0.12);
      head.add(back);
    }
    if (o.beard) {
      const beard = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), mat(o.hair));
      beard.scale.set(1, 0.7, 0.6);
      beard.position.set(0, -0.09, 0.08);
      head.add(beard);
    }
  }

  // ── الذراعان ──
  const mkArm = (side: 1 | -1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.24, 1.44, 0);
    g.add(shoulder);
    const upper = limb(0.05, 0.042, 0.3, o.coat ? 0xffffff : o.top);
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    shoulder.add(elbow);
    const fore = limb(0.042, 0.035, 0.27, o.coat ? 0xffffff : skin.color.getHex());
    elbow.add(fore);
    const hand = new THREE.Group();
    hand.position.y = -0.28;
    elbow.add(hand);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), skin);
    palm.castShadow = true;
    hand.add(palm);
    return { shoulder, elbow, hand };
  };
  const armL = mkArm(-1);
  const armR = mkArm(1);

  // ── الساقان ──
  const mkLeg = (side: 1 | -1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.1, 0.96, 0);
    g.add(hip);
    const thigh = limb(0.065, 0.05, 0.44, o.bottom);
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.44;
    hip.add(knee);
    const shin = limb(0.05, 0.04, 0.42, o.bottom);
    knee.add(shin);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.2), mat(0x333333));
    shoe.position.set(0, -0.45, 0.045);
    shoe.castShadow = true;
    knee.add(shoe);
    return { hip, knee };
  };
  const legL = mkLeg(-1);
  const legR = mkLeg(1);

  let phase = 0;
  const setPose: Human['setPose'] = (pose, t, intensity = 1) => {
    if (pose === 'walk') {
      phase += 0.16 * intensity;
      const s = Math.sin(phase) * 0.65 * intensity;
      legL.hip.rotation.x = s;
      legR.hip.rotation.x = -s;
      legL.knee.rotation.x = Math.max(0, -Math.sin(phase)) * 0.7 * intensity;
      legR.knee.rotation.x = Math.max(0, Math.sin(phase)) * 0.7 * intensity;
      armL.shoulder.rotation.x = -s * 0.7;
      armR.shoulder.rotation.x = s * 0.7;
      armL.elbow.rotation.x = -0.3;
      armR.elbow.rotation.x = -0.3;
      torso.position.y = 0.98 + Math.abs(Math.sin(phase)) * 0.03;
    } else if (pose === 'sit') {
      legL.hip.rotation.x = legR.hip.rotation.x = -Math.PI / 2;
      legL.knee.rotation.x = legR.knee.rotation.x = Math.PI / 2;
      armL.shoulder.rotation.x = -0.25;
      armR.shoulder.rotation.x = -0.25;
      armL.elbow.rotation.x = armR.elbow.rotation.x = -0.9;
      head.rotation.x = Math.sin(t * 0.8) * 0.04;
      torso.position.y = 0.98;
    } else if (pose === 'use') {
      // ذراع يمين ممدودة نحو الأمام (استعمال الجهاز)، يسار تستند
      const bob = Math.sin(t * 5) * 0.08;
      armR.shoulder.rotation.x = -1.15 + bob;
      armR.elbow.rotation.x = -0.35;
      armL.shoulder.rotation.x = -0.55;
      armL.elbow.rotation.x = -0.7;
      head.rotation.x = 0.35;
      legL.hip.rotation.x = legR.hip.rotation.x = legL.knee.rotation.x = legR.knee.rotation.x = 0;
      torso.position.y = 0.98;
    } else if (pose === 'cough') {
      const c = Math.max(0, Math.sin(t * 6)) * 0.35;
      head.rotation.x = c;
      torso.rotation.x = c * 0.5;
      legL.hip.rotation.x = legR.hip.rotation.x = legL.knee.rotation.x = legR.knee.rotation.x = 0;
      armL.shoulder.rotation.x = armR.shoulder.rotation.x = -0.6;
      armL.elbow.rotation.x = armR.elbow.rotation.x = -1.2;
    } else if (pose === 'talk') {
      // إيماء رأس أثناء الحوار مع وضعية قاعدية مسترخية
      armL.shoulder.rotation.x = armR.shoulder.rotation.x = -0.3;
      armL.elbow.rotation.x = armR.elbow.rotation.x = -0.8;
      legL.hip.rotation.x = legR.hip.rotation.x = legL.knee.rotation.x = legR.knee.rotation.x = 0;
      head.rotation.x = 0.14 + Math.sin(t * 2.3) * 0.07;
      head.rotation.y = Math.sin(t * 1.6) * 0.12;
      torso.position.y = 0.98;
    } else {
      // idle: تنفس خفيف وتمايل
      const b = Math.sin(t * 1.6) * 0.03;
      armL.shoulder.rotation.x = b;
      armR.shoulder.rotation.x = -b;
      armL.elbow.rotation.x = armR.elbow.rotation.x = -0.15;
      legL.hip.rotation.x = legR.hip.rotation.x = legL.knee.rotation.x = legR.knee.rotation.x = 0;
      head.rotation.x = Math.sin(t * 0.7) * 0.05;
      torso.rotation.x = 0;
      torso.position.y = 0.98 + Math.sin(t * 1.6) * 0.008;
    }
    if (pose !== 'cough') torso.rotation.x = 0;
    if (pose !== 'use' && pose !== 'cough' && pose !== 'talk') head.rotation.x = Math.sin(t * 0.7) * 0.05;
  };
  return { group: g, handR: armR.hand, head, setPose };
}

export const SKIN_TONES = [0xf2c79b, 0xe0ac84, 0xc68642, 0x8d5524, 0xffdbac];
export const HAIR_COLORS = [0x2b2118, 0x4a2f1d, 0x191919, 0x6b4423, 0x888888];
export const CLOTHES = [0xef476f, 0x118ab2, 0xffd166, 0x06d6a0, 0x9b5de5, 0xf15bb5, 0x00bbf9, 0xfee440];
