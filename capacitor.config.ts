import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.watchmanslust.game',
  appName: "The Watchman's Lust",
  webDir: 'dist',
  backgroundColor: '#000000',
  android: { allowMixedContent: false },
};

export default config;
