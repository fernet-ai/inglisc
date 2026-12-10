const { test } = require('node:test');
const assert = require('node:assert/strict');
const { APK_URL, isNewerVersion, isAndroidBrowser, fetchAvailableUpdate } = require('../services/appUpdate');

test('compares semantic versions numerically', () => {
  assert.equal(isNewerVersion('1.0.1', '1.0.0'), true);
  assert.equal(isNewerVersion('v1.10.0', '1.9.9'), true);
  assert.equal(isNewerVersion('1.0.0', '1.0.0'), false);
  assert.equal(isNewerVersion('0.9.9', '1.0.0'), false);
  assert.equal(isNewerVersion('garbage', '1.0.0'), false);
});

test('detects Android browsers', () => {
  assert.equal(isAndroidBrowser('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120'), true);
  assert.equal(isAndroidBrowser('Mozilla/5.0 (X11; Linux x86_64) Firefox/120'), false);
});

test('reports an update only when the published version is newer', async () => {
  const respond = body => async () => ({ ok: true, json: async () => body });
  assert.deepEqual(await fetchAvailableUpdate('1.0.0', respond({ version: '1.1.0', apkUrl: 'https://example.com/a.apk' })), { version: '1.1.0', apkUrl: 'https://example.com/a.apk' });
  assert.equal((await fetchAvailableUpdate('1.0.0', respond({ version: '1.1.0', apkUrl: 'http://evil' }))).apkUrl, APK_URL);
  assert.equal(await fetchAvailableUpdate('1.1.0', respond({ version: '1.1.0' })), null);
  assert.equal(await fetchAvailableUpdate('1.0.0', async () => { throw new Error('offline'); }), null);
  assert.equal(await fetchAvailableUpdate('1.0.0', async () => ({ ok: false })), null);
});
