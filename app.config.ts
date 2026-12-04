import type { ExpoConfig } from 'expo/config';

const brandBackground = '#392D68';

const config: ExpoConfig = {
  name: 'Stow',
  slug: 'stow',
  owner: 'sheibban',
  extra: { eas: { projectId: '874dffef-1e87-4c17-9143-a96355eca265' } },
  version: '1.0.0',
  scheme: 'stow',
  platforms: ['android', 'web'],
  userInterfaceStyle: 'automatic',
  icon: './assets/stow/icon.png',
  android: {
    package: 'com.sheibban.stow',
    adaptiveIcon: {
      foregroundImage: './assets/stow/adaptive-icon.png',
      monochromeImage: './assets/stow/monochrome-icon.png',
      backgroundColor: brandBackground,
    },
  },
  web: { bundler: 'metro', output: 'server', favicon: './assets/stow/favicon.png' },
  plugins: [
    'expo-router',
    'expo-dev-client',
    ['expo-splash-screen', {
      image: './assets/stow/splash-mark.png',
      resizeMode: 'contain',
      imageWidth: 180,
      backgroundColor: brandBackground,
    }],
  ],
};

export default config;
