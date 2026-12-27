// ── نماذج الأجهزة الطبية: إجرائية Low-Poly متناسقة ─────────────────────────
// السماعة وميزان الحرارة يستعملان نسخاً GLB جاهزة من Poly Pizza عند تحميلها
// (انظر docs/ASSETS.md) مع هذه النماذج الإجرائية كبديل فوري موثوق.

import * as THREE from 'three';
import { DEVICE_COLORS, type DeviceId } from './cases';

const mat = (c: number, e = 0) =>
  new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: e ? 0.1 : 0, flatShading: true, emissive: e ? c : 0x000000, emissiveIntensity: e });

function add(parent: THREE.Object3D, mesh: THREE.Mesh, x = 0, y = 0, z = 0) {
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** نموذج جهاز بحجم تقريبي 0.3–0.5م، أصله في مركزه */
export function makeDeviceProp(id: DeviceId): THREE.Group {
  const g = new THREE.Group();
  const accent = DEVICE_COLORS[id];
  switch (id) {
    case 'stethoscope': {
      const tube = add(g, new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 8, 24, Math.PI * 1.6), mat(0xe63946)));
      tube.rotation.z = Math.PI * 0.7;
      const ym = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 8), mat(0x9aa0a6, 1));
      add(g, ym, 0.1, -0.12, 0);
      const chest = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.035, 14), mat(0xc0c6cc, 1)));
      chest.position.set(0.1, -0.22, 0);
      chest.rotation.x = Math.PI / 2;
      for (const s of [-1, 1]) {
        const ear = add(g, new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), mat(0x333333)), s * 0.1, 0.14, 0);
        ear.position.y = 0.13;
      }
      break;
    }
    case 'thermo': {
      const body = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.3, 10), mat(0xf8f9fa)));
      body.rotation.z = Math.PI / 2.3;
      const tip = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.006, 0.07, 10), mat(0xe63946)));
      tip.rotation.z = Math.PI / 2.3;
      tip.position.set(0.16, -0.09, 0);
      const bulb = add(g, new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), mat(0xe63946)), -0.13, 0.1, 0);
      bulb.scale.y = 1.4;
      break;
    }
    case 'bp': {
      const cuff = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.13, 14, 1, true), mat(0x1d3557)));
      cuff.material = mat(0x1d3557);
      const strap = add(g, new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.016, 8, 20), mat(accent)));
      strap.rotation.x = Math.PI / 2;
      const bulb = add(g, new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), mat(0xe63946)), 0.18, -0.02, 0.06);
      bulb.scale.set(1.3, 0.8, 0.8);
      const tube = add(g, new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.011, 8, 20, Math.PI), mat(0x2a9d8f)), 0.05, -0.05, 0.02);
      tube.rotation.z = -0.6;
      const gauge = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.025, 16), mat(0xf8f9fa)));
      gauge.rotation.x = Math.PI / 2.6;
      gauge.position.set(-0.16, 0.05, 0.04);
      break;
    }
    case 'otoscope': {
      const handle = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.22, 10), mat(0x22223b)));
      handle.rotation.z = 0.7;
      const head = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.04, 0.11, 12), mat(0xc0c6cc, 1)));
      head.rotation.z = 0.7;
      head.position.set(0.11, 0.09, 0);
      const tip = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.014, 0.04, 10), mat(0xf8f9fa)));
      tip.rotation.z = 0.7;
      tip.position.set(0.16, 0.14, 0);
      break;
    }
    case 'hammer': {
      const handle = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.26, 8), mat(0x8d5524)));
      handle.rotation.z = 1.1;
      const head = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.11, 12), mat(0x222222)));
      head.rotation.z = 1.1 + Math.PI / 2;
      head.position.set(0.11, 0.1, 0);
      for (const s of [-1, 1]) {
        const cap = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 12), mat(0x7209b7)), 0.11 + s * 0.0, 0.1, s * 0.055);
        cap.rotation.x = Math.PI / 2;
        cap.rotation.z = 1.1;
      }
      break;
    }
    case 'lamp': {
      const base = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.03, 14), mat(0xffbe0b)));
      base.position.y = -0.16;
      const arm1 = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 8), mat(0x6c757d, 1)));
      arm1.rotation.z = -0.5;
      arm1.position.set(0.05, -0.03, 0);
      const arm2 = add(g, new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 8), mat(0x6c757d, 1)));
      arm2.rotation.z = 0.9;
      arm2.position.set(0.17, 0.08, 0);
      const shade = add(g, new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.1, 16, 1, true), mat(0xffd60a)));
      shade.rotation.z = 2.4;
      shade.position.set(0.26, 0.13, 0);
      const bulb = add(g, new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), mat(0xfff3b0, 1)), 0.29, 0.1, 0);
      bulb.material = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffec99, emissiveIntensity: 2.2 });
      break;
    }
  }
  return g;
}
