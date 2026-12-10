const REPO = 'fernet-ai/inglisc';
const APK_URL = `https://github.com/${REPO}/releases/latest/download/inglisc.apk`;
const VERSION_URL = `https://github.com/${REPO}/releases/latest/download/version.json`;

function parseVersion(value) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(String(value || '').trim());
  return match ? match.slice(1).map(Number) : null;
}

// True when `latest` is a strictly newer semantic version than `current`.
function isNewerVersion(latest, current) {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] > b[index];
  }
  return false;
}

function isAndroidBrowser(userAgent) {
  return /android/i.test(String(userAgent || ''));
}

// Returns { version, apkUrl } when a newer release than `currentVersion` exists, otherwise null.
async function fetchAvailableUpdate(currentVersion, fetchImpl = fetch) {
  try {
    const response = await fetchImpl(VERSION_URL, { headers: { Accept: 'application/json' } });
    if (!response.ok) return null;
    const info = await response.json();
    if (!isNewerVersion(info?.version, currentVersion)) return null;
    return { version: info.version, apkUrl: typeof info.apkUrl === 'string' && info.apkUrl.startsWith('https://') ? info.apkUrl : APK_URL };
  } catch {
    return null;
  }
}

module.exports = { APK_URL, VERSION_URL, isNewerVersion, isAndroidBrowser, fetchAvailableUpdate };
