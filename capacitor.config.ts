import type { CapacitorConfig } from '@capacitor/cli';

// إعدادات تطبيق الهاتف (Android) — نفس نسخة الويب داخل WebView أصيل
const config: CapacitorConfig = {
  appId: 'com.midim.doctorclinic',
  appName: 'عيادة الدكتورة 3D',
  webDir: 'dist',
  android: {
    // ملء الشاشة والتجربة الأصلية على الهاتف
    backgroundColor: '#0a5a63',
  },
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
};

export default config;
