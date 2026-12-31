# مصادر النماذج والتراخيص (Asset Manifest)

كل النماذج الجاهزة المستعملة في اللعبة موثّقة هنا بمصدرها وترخيصها. بقية المشهد (الجدران، الأثاث، الشخصيات، وبعض الأجهزة) مبني إجرائياً بالكود بنفس أسلوب Low-Poly، فلا حقوق إضافية عليه.

## النماذج الجاهزة (Poly Pizza — static.poly.pizza, GLB)

| الملف في `public/models/` | النموذج | المؤلف | الترخيص | الاستعمال في اللعبة | الرابط |
|---|---|---|---|---|---|
| `stethoscope-poly.glb` | Stethoscope | Poly by Google | CC-BY 3.0 | الجهاز الممسوك + نسخة الرفّ | https://poly.pizza/m/aFuTGPz2uyL |
| `thermometer-poly.glb` | Food Thermometer | MilkAndBanana | CC0 1.0 | الجهاز الممسوك + نسخة الرفّ | https://poly.pizza/m/TlbiZ7hiBa |
| `wheelchair-poly.glb` | Wheelchair | Poly by Google | CC-BY 3.0 | ديكور غرفة الانتظار | https://poly.pizza/m/0gb5yuNcwbg |
| `syringe-poly.glb` | Syringe | J-Toastie | CC-BY 3.0 | ديكور على طاولة الأدوات | https://poly.pizza/m/MURJ8NK4N9 |

تراخيص CC-BY تتطلب نسبة العمل إلى مؤلفه — تتم هذه النسبة في هذا الملف وفي شاشة اعتمادات اللعبة.

## شخصيات Mixamo الواقعية (GLB مهيأة)
الشخصيات الرئيسية في `public/models/characters/` (Adam للطبيب، وJames وAdam للمرضى — طاقم رجال بالكامل بقرار المستخدم) مصدرها Mixamo (FBX) حُوّلت إلى GLB مضغوطة (Meshopt + خامات 1024p) عبر خط التحويل في `scripts/`. ترخيص Mixamo: مجاني للاستخدام التجاري داخل المشاريع والمنتجات المنشورة، ولا يجوز إعادة توزيع الأصول منفردة كما هي — اللعبة تدمجها معدّلة (تطبيع ارتفاع وتلوين ملابس) داخل العمل التفاعلي. نماذج نسائية إضافية (Louise/Megan/Kate) موجودة محلياً في `incoming-mixamo/` غير المنشورة عند الحاجة.

## حركات KayKit المعاد استهدافها (CC0)
الحركات في `public/models/kaykit-anims.glb` (Idle/Walk/Run/Sit/Wave/Interact...) مصدرها حزمة **KayKit Character Animations** برخصة CC0 (Kay Lousberg)، جُلبت عبر مرآة GitHub مفتوحة المصدر (NoLimitNexus/game-models) وأُعيد استهدافها إلى هياكل Mixamo بـ `scripts/retarget_kaykit.py` (World-Space Retargeting مع تصحيح إبعاد الذراعين).

## نماذج قُيّمت واستُبعدت
- **Doctor** (jeremy, CC-BY 3.0, https://poly.pizza/m/0N-0gZmlVOb): شبكة واحدة بلا Rig ولا حركات، فلا تناسب شخصية لاعب متحركة؛ استُبدلت بشخصية إجرائية بمفصلات في `src/characters.ts`.

## مصادر بحث مستقبلية (عند التوسع)
- **Kenney** (kenney.nl) — حزم Furniture وغيرها برخصة CC0.
- **Quaternius** (quaternius.com) — شخصيات متحركة ومبانٍ CC0.
- **KayKit** — شخصيات وحركات CC0 (يتطلب حساب Itch/GitHub للتحميل).
- أي نموذج جديد يُضاف هنا أولاً (الاسم/المؤلف/الترخيص/الرابط) قبل إدخاله اللعبة.
