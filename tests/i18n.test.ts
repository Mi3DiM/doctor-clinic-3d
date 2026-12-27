import { describe, expect, it } from 'vitest';
import { DICT } from '../src/i18n';
import { CASES, DEVICES, DIAGNOSES, LANGS, MEDS } from '../src/cases';

describe('i18n completeness', () => {
  it('all four languages share exactly the same keys', () => {
    const base = Object.keys(DICT.dz).sort();
    for (const lang of LANGS) {
      expect(Object.keys(DICT[lang]).sort(), lang).toEqual(base);
      for (const k of base) {
        expect(DICT[lang][k as keyof (typeof DICT)['dz']].trim().length, `${lang}:${k}`).toBeGreaterThan(0);
        expect(DICT[lang][k as keyof (typeof DICT)['dz']], `${lang}:${k}`).not.toBe(k);
      }
    }
  });

  it('has translations for every device, medicine and diagnosis key', () => {
    for (const lang of LANGS) {
      for (const d of DEVICES) {
        expect(DICT[lang][`device_${d}` as const], `${lang} device_${d}`).toBeTruthy();
        expect(DICT[lang][`normal_${d}` as const], `${lang} normal_${d}`).toBeTruthy();
      }
      for (const m of MEDS) expect(DICT[lang][`med_${m}` as const], `${lang} med_${m}`).toBeTruthy();
      for (const d of DIAGNOSES) expect(DICT[lang][`diag_${d}` as const], `${lang} diag_${d}`).toBeTruthy();
    }
  });
});

describe('medical cases', () => {
  it('every case is solvable: complaints and findings exist in all languages', () => {
    expect(new Set(CASES.map((c) => c.id)).size).toBe(CASES.length);
    for (const c of CASES) {
      expect(c.neededDevices.length, c.id).toBeGreaterThanOrEqual(2);
      expect(c.correctMeds.length, c.id).toBeGreaterThanOrEqual(1);
      for (const lang of LANGS) {
        expect(c.complaint[lang].trim().length, `${c.id} complaint ${lang}`).toBeGreaterThan(0);
        for (const dev of c.neededDevices) {
          expect(c.findings[dev]?.[lang]?.trim().length, `${c.id} finding ${dev} ${lang}`).toBeGreaterThan(0);
        }
      }
    }
  });
});
