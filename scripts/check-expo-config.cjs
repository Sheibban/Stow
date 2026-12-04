const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { test } = require('node:test');

const expoRequire = createRequire(require.resolve('expo/package.json'));
const { getConfig } = expoRequire('@expo/config');
const config = getConfig(process.cwd(), {
  isPublicConfig: true,
  skipSDKVersionRequirement: true,
}).exp;

test('Stow publishes only Android and Web', () => {
  assert.deepEqual([...(config.platforms ?? [])].sort(), ['android', 'web']);
  assert.equal(config.ios, undefined);
});

test('Stow exports Web with support for server routes', () => {
  assert.equal(config.web?.output, 'server');
});
