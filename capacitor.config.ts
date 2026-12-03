import type { CapacitorConfig } from '@capacitor/cli';

const isDev = process.env.NODE_ENV === 'development';

const config: CapacitorConfig = {
  appId: 'com.suhanitechnologies.suhanischool',
  appName: 'Suhani School ERP',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    cleartext: isDev
  }
};

export default config;