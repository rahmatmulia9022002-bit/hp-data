import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.bukuhp.katalogkas',
  appName: 'Buku HP',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
