// ── أنواع مشتركة + تعريف الحالات الطبية والأجهزة والأدوية ──────────────────
// كل الحالات Data-Driven: تغيير حالة = إضافة سجل هنا فقط، دون لمس منطق اللعبة.

export type Lang = 'dz' | 'ar' | 'en' | 'fr';
export type DeviceId = 'stethoscope' | 'thermo' | 'bp' | 'otoscope' | 'hammer' | 'lamp';
export type Localized = Record<Lang, string>;

export const LANGS: Lang[] = ['dz', 'ar', 'en', 'fr'];
export const LANG_DIR: Record<Lang, 'rtl' | 'ltr'> = { dz: 'rtl', ar: 'rtl', en: 'ltr', fr: 'ltr' };
export const LANG_LABEL: Record<Lang, string> = {
  dz: 'دارجة جزائرية',
  ar: 'العربية',
  en: 'English',
  fr: 'Français',
};

export const DEVICES: DeviceId[] = ['stethoscope', 'thermo', 'bp', 'otoscope', 'hammer', 'lamp'];

export const DEVICE_COLORS: Record<DeviceId, number> = {
  stethoscope: 0xe63946,
  thermo: 0xf4a259,
  bp: 0x2a9d8f,
  otoscope: 0x4361ee,
  hammer: 0x7209b7,
  lamp: 0xffbe0b,
};

export const MEDS = ['paracetamol', 'amoxicillin', 'cetirizine', 'ibuprofen', 'amlodipine', 'cough_syrup'] as const;
export type MedId = (typeof MEDS)[number];

export const DIAGNOSES = [
  'flu',
  'hypertension',
  'ear_infection',
  'allergy',
  'tonsillitis',
  'muscle_pain',
] as const;
export type DiagnosisId = (typeof DIAGNOSES)[number];

export interface CaseDef {
  id: DiagnosisId;
  neededDevices: DeviceId[];
  complaint: Localized;
  /** نتيجة خاصة لكل جهاز عند استعماله في هذه الحالة (غياب الجهاز = نتيجة طبيعية) */
  findings: Partial<Record<DeviceId, Localized>>;
  correctMeds: MedId[];
}

export const CASES: CaseDef[] = [
  {
    id: 'flu',
    neededDevices: ['thermo', 'stethoscope'],
    complaint: {
      dz: 'راني سخون بزاف يا دكتورة، راسي يوجعني وجسمي كامل مكسر، وما رانيش قادر نتحرك.',
      ar: 'أعاني من حرارة مرتفعة يا دكتورة، رأسي يؤلمني وجسمي متعب بالكامل.',
      en: 'I have a high fever, doctor. My head hurts and my whole body aches.',
      fr: 'J’ai une forte fièvre, docteure. J’ai mal à la tête et tout le corps me fait souffrir.',
    },
    findings: {
      thermo: {
        dz: 'الحرارة مرتفعة: 38.9° — سخونية قوية تاع أنفلونزا.',
        ar: 'درجة الحرارة مرتفعة: 38.9° — حمّى قوية.',
        en: 'Temperature is high: 38.9° — a strong fever.',
        fr: 'La température est élevée : 38,9° — forte fièvre.',
      },
      stethoscope: {
        dz: 'الصدر نقي، بصح النفس سريع شوية. ما كان حتى صوت غريب في الرئتين.',
        ar: 'الصدر سليم، لكن التنفس سريع قليلاً. لا أصوات غير طبيعية في الرئتين.',
        en: 'Chest is clear, breathing is a bit fast. No abnormal lung sounds.',
        fr: 'La poitrine est claire, respiration un peu rapide. Pas de bruit anormal.',
      },
    },
    correctMeds: ['paracetamol'],
  },
  {
    id: 'hypertension',
    neededDevices: ['bp', 'stethoscope'],
    complaint: {
      dz: 'راسي يدور بزاف وقلبي يخبط بقوة، نحس بالدوخة ملي فقت الصباح.',
      ar: 'أشعر بدوار شديد وخفقان في القلب منذ الصباح.',
      en: 'I feel very dizzy and my heart is pounding since this morning.',
      fr: 'J’ai de forts vertiges et le cœur qui bat très fort depuis ce matin.',
    },
    findings: {
      bp: {
        dz: 'الضغط طالع بزاف: 165/105 — لازم يتهبط.',
        ar: 'ضغط الدم مرتفع جداً: 165/105 — يحتاج إلى خفض.',
        en: 'Blood pressure is very high: 165/105 — it must come down.',
        fr: 'La tension est très élevée : 165/105 — il faut la faire baisser.',
      },
      stethoscope: {
        dz: 'القلب يخبط بسرعة وبقوة، والنبض قوي وواضح.',
        ar: 'نبض القلب سريع وقوي، وخفقانه واضح بالسماعة.',
        en: 'The heartbeat is fast and strong, very clear through the stethoscope.',
        fr: 'Le cœur bat vite et fort, très net au stéthoscope.',
      },
    },
    correctMeds: ['amlodipine'],
  },
  {
    id: 'ear_infection',
    neededDevices: ['otoscope', 'thermo'],
    complaint: {
      dz: 'ودني اليمنى توجعني بزاف، والسخونية طلعت، وحتى نسمع بالسيف.',
      ar: 'أذني اليمنى تؤلمني بشدة، ارتفعت حرارتي، وسمعي ضعيف.',
      en: 'My right ear hurts a lot, I have a fever, and I can barely hear.',
      fr: 'Mon oreille droite me fait très mal, j’ai de la fièvre et j’entends à peine.',
    },
    findings: {
      otoscope: {
        dz: 'طبلة الودن حمراء ومنتفخة — كاين التهاب واضح.',
        ar: 'طبلة الأذن حمراء ومنتفخة — التهاب واضح.',
        en: 'The eardrum is red and swollen — a clear infection.',
        fr: 'Le tympan est rouge et gonflé — infection évidente.',
      },
      thermo: {
        dz: 'الحرارة: 38.4° — سخونية مع الالتهاب.',
        ar: 'درجة الحرارة: 38.4° — حمّى مرافقة للالتهاب.',
        en: 'Temperature: 38.4° — fever accompanying the infection.',
        fr: 'Température : 38,4° — fièvre liée à l’infection.',
      },
    },
    correctMeds: ['amoxicillin'],
  },
  {
    id: 'allergy',
    neededDevices: ['lamp', 'stethoscope'],
    complaint: {
      dz: 'راني نعطس بزاف، عينيا يحرقوني ومنخاري مسدود، كامل النهار هكذا.',
      ar: 'أعطس كثيراً، عيناي تحرقانني وأنفي مسدود طوال اليوم.',
      en: 'I keep sneezing, my eyes burn and my nose is blocked all day.',
      fr: 'Je ne cesse d’éternuer, les yeux me brûlent et le nez est bouché, toute la journée.',
    },
    findings: {
      lamp: {
        dz: 'داخل المنخار منفوخ ووردي، والمخاط صافي — علامات حساسية.',
        ar: 'داخل الأنف متورم ووردي والمخاط صافي — علامات حساسية.',
        en: 'Inside the nose is swollen and pink with clear mucus — allergy signs.',
        fr: 'L’intérieur du nez est gonflé et rosé, mucus clair — signes d’allergie.',
      },
      stethoscope: {
        dz: 'الصدر نقي تماماً، النفس طبيعي — المشكل من الفوق برك.',
        ar: 'الصدر سليم تماماً والتنفس طبيعي — المشكلة في الأعلى فقط.',
        en: 'Chest is completely clear, breathing is normal — the problem is up top only.',
        fr: 'Poitrine bien claire, respiration normale — le problème est en haut seulement.',
      },
    },
    correctMeds: ['cetirizine'],
  },
  {
    id: 'tonsillitis',
    neededDevices: ['lamp', 'thermo'],
    complaint: {
      dz: 'حلقي يوجعني بزاف، نبلع بالسيف والسخونية طلعت عليا.',
      ar: 'حلقي يؤلمني بشدة، أبلع بصعوبة وارتفعت حرارتي.',
      en: 'My throat hurts a lot, swallowing is difficult and I have a fever.',
      fr: 'La gorge me fait très mal, j’avale difficilement et j’ai de la fièvre.',
    },
    findings: {
      lamp: {
        dz: 'اللوزتين حمرين ومنفوخين، وعليهم نقاط بيض — التهاب واضح.',
        ar: 'اللوزتان حمراوان ومتورمتان مع بقع بيضاء — التهاب واضح.',
        en: 'The tonsils are red and swollen with white spots — a clear infection.',
        fr: 'Les amygdales sont rouges et gonflées avec des points blancs — infection évidente.',
      },
      thermo: {
        dz: 'الحرارة: 38.6° — سخونية قوية مع التهاب الحلق.',
        ar: 'درجة الحرارة: 38.6° — حمّى قوية مع التهاب الحلق.',
        en: 'Temperature: 38.6° — strong fever with the throat infection.',
        fr: 'Température : 38,6° — forte fièvre avec l’angine.',
      },
    },
    correctMeds: ['amoxicillin'],
  },
  {
    id: 'muscle_pain',
    neededDevices: ['lamp', 'hammer'],
    complaint: {
      dz: 'ظهري يوجعني من النهار اللي هزيت حاجة ثقيلة، نحس بعضلاتي مشدودين.',
      ar: 'ظهري يؤلمني منذ أن حملت شيئاً ثقيلاً، أشعر بشدّ في العضلات.',
      en: 'My back has hurt since I lifted something heavy; my muscles feel tense.',
      fr: 'Le dos me fait mal depuis que j’ai soulevé une charge lourde ; les muscles sont tendus.',
    },
    findings: {
      lamp: {
        dz: 'عضلات الظهر مشدودة وحمراء شوية في البلاصة اللي توجع — تشنج عضلي.',
        ar: 'عضلات الظهر متشنجة وحمراء قليلاً في موضع الألم — تشنج عضلي.',
        en: 'Back muscles are tense and slightly red where it hurts — muscle sprain.',
        fr: 'Les muscles du dos sont tendus et un peu rouges à l’endroit douloureux — contracture.',
      },
      hammer: {
        dz: 'المنعكسات طبيعية ومتساوية في الجهتين — العصب سليم، المشكل في العضلة برك.',
        ar: 'المنعكسات طبيعية ومتساوية في الجهتين — العصب سليم، المشكلة في العضلة فقط.',
        en: 'Reflexes are normal and equal on both sides — nerves are fine, it is just the muscle.',
        fr: 'Les réflexes sont normaux et égaux des deux côtés — les nerfs vont bien, c’est le muscle.',
      },
    },
    correctMeds: ['ibuprofen'],
  },
];

export const PATIENT_NAMES = [
  'Yasmine', 'Amine', 'Meriem', 'Sofiane', 'Lina', 'Karim',
  'Nadia', 'Walid', 'Sara', 'Omar', 'Khadija', 'Ramy',
];
