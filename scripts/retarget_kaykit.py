"""إعادة استهداف حركات KayKit (Rig_Medium) إلى هيكل Mixamo (mixamorig8).

الطريقة: World-Space Retargeting — لكل عظم نأخذ دورانه العالمي في KayKit عند
كل إطار، نحسب الدلتا العالمية من وضع الراحة (T-Pose)، ثم نطبّقها على دوران
الراحة العالمي لنفس العظم في Mixamo، ونحوّل الناتج إلى دوران محلي بترتيب
هرمي من الجذر نحو الأطراف. تُكتب النتيجة كملف GLB واحد بحركات مخبوزة
بمعدل 30fps على أسماء عظام Mixamo ليلتقطها AnimationMixer في Three.js مباشرة.

الاستعمال:
  python scripts/retarget_kaykit.py \
    --target incoming-mixamo/glb-test/Louise-opt.glb \
    --output public/models/kaykit-anims.glb \
    incoming-mixamo/kaykit/Rig_Medium_General.glb ...
"""

import argparse
import json
import math
import struct

FPS = 30

# خريطة عظام KayKit -> الاسم المنطقي في Mixamo (يُسبق بـ mixamorig8: في الملفات الفعلية)
BONE_MAP = {
    "hips": "Hips",
    "spine": "Spine",
    "chest": "Spine2",
    "head": "Head",
    "upperarm.l": "LeftArm",
    "lowerarm.l": "LeftForeArm",
    "wrist.l": "LeftHand",
    "upperarm.r": "RightArm",
    "lowerarm.r": "RightForeArm",
    "wrist.r": "RightHand",
    "upperleg.l": "LeftUpLeg",
    "lowerleg.l": "LeftLeg",
    "foot.l": "LeftFoot",
    "toes.l": "LeftToeBase",
    "upperleg.r": "RightUpLeg",
    "lowerleg.r": "RightLeg",
    "foot.r": "RightFoot",
    "toes.r": "RightToeBase",
}

IDENT = (0.0, 0.0, 0.0, 1.0)


def qmul(a, b):
    ax, ay, az, aw = a
    bx, by, bz, bw = b
    return (
        aw * bx + ax * bw + ay * bz - az * by,
        aw * by - ax * bz + ay * bw + az * bx,
        aw * bz + ax * by - ay * bx + az * bw,
        aw * bw - ax * bx - ay * by - az * bz,
    )


def qinv(q):
    x, y, z, w = q
    n = x * x + y * y + z * z + w * w
    return (-x / n, -y / n, -z / n, w / n) if n > 0 else IDENT


def qnorm(q):
    x, y, z, w = q
    n = math.sqrt(x * x + y * y + z * z + w * w)
    return (x / n, y / n, z / n, w / n) if n > 0 else IDENT


def slerp(a, b, t):
    dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
    if dot < 0:
        b = (-b[0], -b[1], -b[2], -b[3])
        dot = -dot
    if dot > 0.9995:
        return qnorm(tuple(a[i] + t * (b[i] - a[i]) for i in range(4)))
    theta = math.acos(max(-1.0, min(1.0, dot)))
    sin_t = math.sin(theta)
    wa = math.sin((1 - t) * theta) / sin_t
    wb = math.sin(t * theta) / sin_t
    return tuple(wa * a[i] + wb * b[i] for i in range(4))


class GLB:
    def __init__(self, path):
        with open(path, "rb") as f:
            data = f.read()
        if data[:4] != b"glTF":
            raise ValueError(f"not a GLB: {path}")
        jlen = struct.unpack_from("<I", data, 12)[0]
        self.json = json.loads(data[20 : 20 + jlen])
        off = 20 + jlen
        self.bin = b""
        if off + 8 <= len(data):
            blen = struct.unpack_from("<I", data, off)[0]
            self.bin = data[off + 8 : off + 8 + blen]

    def accessor(self, idx):
        acc = self.json["accessors"][idx]
        bv = self.json["bufferViews"][acc["bufferView"]]
        comp = {5120: ("b", 1), 5121: ("B", 1), 5122: ("h", 2), 5123: ("H", 2), 5125: ("I", 4), 5126: ("f", 4)}[acc["componentType"]]
        ncomp = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[acc["type"]]
        stride = bv.get("byteStride", comp[1] * ncomp)
        start = bv.get("byteOffset", 0) + acc.get("byteOffset", 0)
        out = []
        for i in range(acc["count"]):
            vals = struct.unpack_from("<" + comp[0] * ncomp, self.bin, start + i * stride)
            out.append(vals[0] if ncomp == 1 else vals)
        return out

    def node_local_rot(self, idx):
        r = self.json["nodes"][idx].get("rotation")
        return tuple(r) if r else IDENT

    def hierarchy_order(self):
        order = []
        roots = self.json["scenes"][self.json.get("scene", 0)]["nodes"]

        def visit(i):
            order.append(i)
            for c in self.json["nodes"][i].get("children", []):
                visit(c)

        for r in roots:
            visit(r)
        return order

    def parent_map(self):
        parent = {}
        for i, n in enumerate(self.json["nodes"]):
            for c in n.get("children", []):
                parent[c] = i
        return parent

    def rest_world_quats(self):
        parent = self.parent_map()
        world = {}

        def compute(i):
            if i in world:
                return world[i]
            local = self.node_local_rot(i)
            p = parent.get(i)
            w = qmul(compute(p), local) if p is not None else local
            world[i] = w
            return w

        for i in range(len(self.json["nodes"])):
            compute(i)
        return world


def sample_track(times, values, t):
    if t <= times[0]:
        return values[0]
    if t >= times[-1]:
        return values[-1]
    lo, hi = 0, len(times) - 1
    while hi - lo > 1:
        mid = (lo + hi) // 2
        if times[mid] <= t:
            lo = mid
        else:
            hi = mid
    span = times[hi] - times[lo]
    f = 0.0 if span <= 0 else (t - times[lo]) / span
    return slerp(values[lo], values[hi], f)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--target", required=True, help="ملف شخصية Mixamo (GLB) لاستخراج العظام والراحة")
    ap.add_argument("--output", required=True)
    ap.add_argument("inputs", nargs="+")
    args = ap.parse_args()

    target = GLB(args.target)
    t_nodes = target.json["nodes"]
    t_names = [n.get("name", "") for n in t_nodes]

    def find_target_node(logical):
        for i, nm in enumerate(t_names):
            if nm == logical or nm.endswith(":" + logical):
                return i
        return None

    # خريطة: اسم KayKit -> (مؤشر عقدة Mixamo, الاسم الفعلي في Mixamo)
    bone_map_idx = {}
    for kay_name, logical in BONE_MAP.items():
        ti = find_target_node(logical)
        if ti is not None:
            bone_map_idx[kay_name] = ti

    t_order = target.hierarchy_order()
    t_parent = target.parent_map()
    t_rest_world = target.rest_world_quats()

    out_anims = []
    out_nodes = []  # أسماء العظام بالترتيب النهائي
    node_index_of_target = {}
    for kay_name, ti in bone_map_idx.items():
        if ti not in node_index_of_target:
            node_index_of_target[ti] = len(out_nodes)
            out_nodes.append(t_names[ti])

    buffer = bytearray()
    buffer_views = []
    accessors = []

    def add_accessor(data_bytes, count, type_, minmax=None):
        # محاذاة 4 بايت
        while len(buffer) % 4:
            buffer.append(0)
        offset = len(buffer)
        buffer.extend(data_bytes)
        bv_idx = len(buffer_views)
        buffer_views.append({"buffer": 0, "byteOffset": offset, "byteLength": len(data_bytes)})
        acc = {"bufferView": bv_idx, "componentType": 5126, "count": count, "type": type_}
        if minmax:
            acc["min"], acc["max"] = minmax
        accessors.append(acc)
        return len(accessors) - 1

    for path in args.inputs:
        src = GLB(path)
        s_nodes = src.json["nodes"]
        s_names = [n.get("name", "") for n in s_nodes]
        s_order = src.hierarchy_order()
        s_parent = src.parent_map()
        s_rest_world = src.rest_world_quats()
        name_to_idx = {nm: i for i, nm in enumerate(s_names)}

        for anim in src.json.get("animations", []):
            aname = anim.get("name", "")
            if not aname or aname == "T-Pose":
                continue
            # قنوات الدوران لكل عقدة
            rot_tracks = {}
            duration = 0.0
            for ch in anim.get("channels", []):
                if ch["target"]["path"] != "rotation":
                    continue
                samp = anim["samplers"][ch["sampler"]]
                times = src.accessor(samp["input"])
                values = [tuple(v) for v in src.accessor(samp["output"])]
                rot_tracks[ch["target"]["node"]] = (times, values)
                duration = max(duration, times[-1] if times else 0.0)
            if not rot_tracks or duration <= 0:
                continue

            def kay_world_at(t):
                world = {}
                for i in s_order:
                    if i in rot_tracks:
                        times, values = rot_tracks[i]
                        local = sample_track(times, values, t)
                    else:
                        local = src.node_local_rot(i)
                    p = s_parent.get(i)
                    world[i] = qmul(world[p], local) if p is not None and p in world else local
                return world

            # دلتا الراحة لكل عظم مُعاد استهدافه
            frames = int(duration * FPS) + 1
            sample_times = [min(i / FPS, duration) for i in range(frames)]
            if sample_times[-1] < duration:
                sample_times.append(duration)

            # تجميع قيم كل عظم هدف عبر الإطارات
            per_bone_values = {ti: [] for ti in bone_map_idx.values()}
            for t in sample_times:
                kay_world = kay_world_at(t)
                # مرور علوي-سفلي على هيكل Mixamo
                mix_world = {}
                for ti in t_order:
                    # العظم الهدف المقابل في KayKit
                    kay_name = next((k for k, v in bone_map_idx.items() if v == ti), None)
                    if kay_name is not None and kay_name in name_to_idx:
                        ki = name_to_idx[kay_name]
                        delta = qmul(kay_world[ki], qinv(s_rest_world[ki]))
                        target_world = qmul(delta, t_rest_world[ti])
                        # تصحيح إبعاد الذراعين: وضعا الراحة متماثلان (T-Pose) لكن
                        # حركات KayKit تُبقي الذراعين مبتعدتين ~60-75° عن الجذع؛
                        # ندوّر الهدف حول المحور الأمامي (Z) لينزل الذراع طبيعياً.
                        logical = t_names[ti].split(":")[-1]
                        if logical in ("LeftArm", "LeftForeArm", "RightArm", "RightForeArm"):
                            if aname.startswith(("Walking_", "Running_")):
                                deg = 75.0
                            elif aname.startswith("Sit_"):
                                deg = 55.0
                            elif aname.startswith("Idle_"):
                                deg = 35.0
                            else:
                                deg = 0.0
                            if deg:
                                side = -1.0 if logical.startswith("Left") else 1.0
                                half = math.radians(deg * side) / 2.0
                                corr = (0.0, 0.0, math.sin(half), math.cos(half))
                                corrected_rest = qmul(corr, t_rest_world[ti])
                                target_world = qmul(delta, corrected_rest)
                                # تخفيف أرجحة الذراعين في المشي/الجري حتى لا ترجع اليدان خلف الظهر
                                if aname.startswith(("Walking_", "Running_")):
                                    target_world = slerp(corrected_rest, target_world, 0.55)
                    else:
                        target_world = t_rest_world[ti]
                    p = t_parent.get(ti)
                    if p is not None and p in mix_world:
                        local = qmul(qinv(mix_world[p]), target_world)
                    else:
                        local = target_world
                    mix_world[ti] = target_world
                    if ti in per_bone_values:
                        per_bone_values[ti].append(qnorm(local))

            # بناء قنوات الإخراج
            times_bytes = b"".join(struct.pack("<f", t) for t in sample_times)
            times_acc = add_accessor(
                times_bytes, len(sample_times), "SCALAR",
                minmax=[[sample_times[0]], [sample_times[-1]]],
            )
            channels = []
            samplers = []
            for ti, values in per_bone_values.items():
                if not values:
                    continue
                # استمرارية الإشارة
                fixed = []
                prev = None
                for q in values:
                    if prev is not None and (q[0] * prev[0] + q[1] * prev[1] + q[2] * prev[2] + q[3] * prev[3]) < 0:
                        q = (-q[0], -q[1], -q[2], -q[3])
                    fixed.append(q)
                    prev = q
                flat = b"".join(struct.pack("<ffff", *q) for q in fixed)
                out_acc = add_accessor(flat, len(fixed), "VEC4")
                s_idx = len(samplers)
                samplers.append({"input": times_acc, "output": out_acc, "interpolation": "LINEAR"})
                channels.append({
                    "sampler": s_idx,
                    "target": {"node": node_index_of_target[ti], "path": "rotation"},
                })
            if channels:
                out_anims.append({"name": aname, "channels": channels, "samplers": samplers})
                print(f"{aname}: {len(channels)} tracks, {duration:.2f}s")

    gltf = {
        "asset": {"version": "2.0", "generator": "retarget_kaykit.py"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(out_nodes)))}],
        "nodes": [{"name": nm} for nm in out_nodes],
        "animations": out_anims,
        "buffers": [{"byteLength": len(buffer)}],
        "bufferViews": buffer_views,
        "accessors": accessors,
    }
    json_bytes = json.dumps(gltf, separators=(",", ":")).encode()
    while len(json_bytes) % 4:
        json_bytes += b" "
    while len(buffer) % 4:
        buffer.append(0)
    gltf["buffers"][0]["byteLength"] = len(buffer)
    json_bytes = json.dumps(gltf, separators=(",", ":")).encode()
    while len(json_bytes) % 4:
        json_bytes += b" "
    total = 12 + 8 + len(json_bytes) + 8 + len(buffer)
    with open(args.output, "wb") as f:
        f.write(struct.pack("<4sII", b"glTF", 2, total))
        f.write(struct.pack("<I4s", len(json_bytes), b"JSON"))
        f.write(json_bytes)
        f.write(struct.pack("<I4s", len(buffer), b"BIN\x00"))
        f.write(bytes(buffer))
    print(f"wrote {args.output}: {len(out_anims)} animations, {len(buffer)} bytes buffer")


if __name__ == "__main__":
    main()
