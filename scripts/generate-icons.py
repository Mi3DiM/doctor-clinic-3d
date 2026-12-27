"""توليد أيقونات اللعبة (هلال أحمر داخل دائرة بيضاء) للويب وأندرويد.

الاستعمال: python scripts/generate-icons.py
يُنشئ:
  public/icons/icon-192.png, icon-512.png, apple-touch-icon.png (180)
وإن وُجد مشروع أندرويد (Capacitor): أيقونات mipmap بكل الأحجام.
"""
import math
import os

from PIL import Image, ImageDraw

BG = (255, 255, 255)       # أبيض — الدائرة البيضاء المحيطة بالهلال
CRESCENT = (230, 57, 70)   # هلال أحمر


def star_points(cx, cy, r_out, r_in, rotation=-math.pi / 2):
    pts = []
    for i in range(10):
        r = r_out if i % 2 == 0 else r_in
        a = rotation + i * math.pi / 5
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


def draw_icon(size: int) -> Image.Image:
    ss = 4  # supersampling
    s = size * ss
    img = Image.new("RGBA", (s, s), BG + (255,))
    d = ImageDraw.Draw(img)
    # الهلال: دائرة حمراء ثم قصّ بدائرة بلون الخلفية مزاحة لأعلى اليمين
    cx, cy, r = s * 0.46, s * 0.52, s * 0.30
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=CRESCENT + (255,))
    ox, oy, orr = cx + s * 0.13, cy - s * 0.11, r * 0.84
    d.ellipse([ox - orr, oy - orr, ox + orr, oy + orr], fill=BG + (255,))
    # نجمة صغيرة في فتحة الهلال
    sx, sy = s * 0.69, s * 0.30
    d.polygon(star_points(sx, sy, s * 0.075, s * 0.032), fill=CRESCENT + (255,))
    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    icons_dir = os.path.join(root, "public", "icons")
    os.makedirs(icons_dir, exist_ok=True)
    for name, size in [("icon-512.png", 512), ("icon-192.png", 192), ("apple-touch-icon.png", 180)]:
        draw_icon(size).save(os.path.join(icons_dir, name))
        print("wrote", name)

    res = os.path.join(root, "android", "app", "src", "main", "res")
    if os.path.isdir(res):
        density = {
            "mipmap-mdpi": 48,
            "mipmap-hdpi": 72,
            "mipmap-xhdpi": 96,
            "mipmap-xxhdpi": 144,
            "mipmap-xxxhdpi": 192,
        }
        for folder, size in density.items():
            out = os.path.join(res, folder)
            os.makedirs(out, exist_ok=True)
            base = draw_icon(size)
            # نسخة مستديرة بقصّ دائري وشفافية خارجية
            rnd = Image.new("RGBA", (size, size), (0, 0, 0, 0))
            mask = Image.new("L", (size, size), 0)
            ImageDraw.Draw(mask).ellipse([0, 0, size, size], fill=255)
            rnd.paste(base, (0, 0), mask)
            base.save(os.path.join(out, "ic_launcher.png"))
            rnd.save(os.path.join(out, "ic_launcher_round.png"))
            # طبقة أمامية للأيقونة التكيفية (نفس التصميم الكامل)
            base.save(os.path.join(out, "ic_launcher_foreground.png"))
            print("android", folder, size)
        # شاشات البداية: خلفية فيروزية بشعار الهلال في المنتصف
        import glob as _glob
        for splash_path in _glob.glob(os.path.join(res, "**", "splash.png"), recursive=True):
            with Image.open(splash_path) as existing:
                w, h = existing.size
            canvas = Image.new("RGBA", (w, h), BG + (255,))
            side = int(min(w, h) * 0.42)
            logo = draw_icon(side)
            canvas.paste(logo, ((w - side) // 2, (h - side) // 2), logo)
            canvas.save(splash_path)
            print("splash", os.path.relpath(splash_path, res), f"{w}x{h}")


if __name__ == "__main__":
    main()
