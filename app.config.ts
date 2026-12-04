import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Stow',
  slug: 'stow',
  owner: 'sheibban',
  version: '1.0.0',
  scheme: 'stow',
  platforms: ['android', 'web'],
  userInterfaceStyle: 'automatic',
  android: { package: 'com.sheibban.stow' },
  web: { bundler: 'metro', output: 'server' },
  plugins: ['expo-router', 'expo-dev-client'],
};

export default config;
