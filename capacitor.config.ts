import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.edutrack.pro',
  appName: 'TeachTime Pro',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;