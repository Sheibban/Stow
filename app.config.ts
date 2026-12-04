import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Stow',
  slug: 'stow',
  owner: 'sheibban',
  extra: { eas: { projectId: '874dffef-1e87-4c17-9143-a96355eca265' } },
  version: '1.0.0',
  scheme: 'stow',
  platforms: ['android', 'web'],
  userInterfaceStyle: 'automatic',
  android: { package: 'com.sheibban.stow' },
  web: { bundler: 'metro', output: 'server' },
  plugins: ['expo-router', 'expo-dev-client'],
};

export default config;
