# Stow

Private home inventory for Android and Web.

## Local development

Use Node.js 24 LTS (24.3 or newer) and npm.

```sh
npm ci
npm run web
```

Use `npm test` to verify the Android and server Web configuration and `npm run typecheck` to check TypeScript.

## Expo

The scaffold uses Expo SDK 57, Expo Router, NativeWind and React Native Reusables. Web targets Expo Hosting in server mode. Android uses the EAS `development` profile. Copy `.env.example` to `.env.local` when the Supabase project is ready.

This checkout is linked to the existing `@sheibban/stow` Expo project. To build through the Expo GitHub integration, push the reviewed commit to GitHub and select the Android `development` profile.

```sh
npx --yes @expo/agent-cli@latest export --platform web
```

With the Android SDK and a running emulator or connected device, build and run a local development client:

```sh
npx --yes @expo/agent-cli@latest run:android
```

For an EAS development APK through the CLI, run `npx --yes eas-cli@latest build --platform android --profile development`, and install the APK on the device. Then use `npm run android` to start Metro for the installed client.

See the [design spec](docs/superpowers/specs/stow-v1-design.md) for the v1 scope.

## Web MVP

The owner activates once at `/?activate=1` with the administrator-provisioned setup code and chooses a password. The Supabase database accepts only the configured owner and consumes the code on signup. Confirm the address by email, then sign in from the main page.

The manual **Publish Stow Web** Expo workflow exports and deploys the Web app and `/api/mcp` to Expo Hosting. Claude connects to `/api/mcp` with the owner’s bearer token. Store the setup code and token privately. Database migrations and the rollback-only release test are under `supabase/`.
