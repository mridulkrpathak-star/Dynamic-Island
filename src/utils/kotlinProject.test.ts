import test from 'node:test';
import assert from 'node:assert/strict';
import { XIAOMI_11I_DEFAULTS } from './islandState';
import { generateKotlinProjectFiles } from './kotlinProject';
import { buildZipArchive, computeCrc32 } from './zipBuilder';
import { tokenizeLine } from './syntaxHighlight';

test('generates all essential Android Studio project files with required APIs', () => {
  const files = generateKotlinProjectFiles(XIAOMI_11I_DEFAULTS);
  const paths = new Set(files.map((f) => f.path));

  assert.ok(paths.has('app/src/main/AndroidManifest.xml'));
  assert.ok(paths.has('app/src/main/java/com/island/xiaomi11i/service/IslandOverlayService.kt'));
  assert.ok(paths.has('app/src/main/java/com/island/xiaomi11i/service/IslandNotificationListener.kt'));
  assert.ok(paths.has('app/src/main/java/com/island/xiaomi11i/util/MiuiPermissionHelper.kt'));
  assert.ok(paths.has('app/src/main/java/com/island/xiaomi11i/data/IslandConfig.kt'));
  assert.ok(paths.has('app/build.gradle.kts'));

  const manifest = files.find((f) => f.id === 'manifest')!;
  assert.match(manifest.content, /SYSTEM_ALERT_WINDOW/);
  assert.match(manifest.content, /FOREGROUND_SERVICE_SPECIAL_USE/);
  assert.match(manifest.content, /BIND_NOTIFICATION_LISTENER_SERVICE/);

  const overlay = files.find((f) => f.id === 'overlay-service')!;
  assert.match(overlay.content, /TYPE_APPLICATION_OVERLAY/);
  assert.match(overlay.content, /LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES/);
  assert.match(overlay.content, /FLAG_WATCH_OUTSIDE_TOUCH/);
  assert.match(overlay.content, /MotionEvent\.ACTION_OUTSIDE/);
});

test('calibration updates propagate into generated IslandConfig.kt', () => {
  const customConfig = {
    ...XIAOMI_11I_DEFAULTS,
    cutoutOffsetYDp: 11,
    expandedWidthDp: 356,
    springStiffness: 490,
  };
  const files = generateKotlinProjectFiles(customConfig);
  const configFile = files.find((f) => f.id === 'island-config')!;

  assert.match(configFile.content, /CUTOUT_OFFSET_Y_DP = 11/);
  assert.match(configFile.content, /EXPANDED_WIDTH_DP = 356/);
  assert.match(configFile.content, /SPRING_STIFFNESS = 490\.0f/);
});

test('zipBuilder creates valid PKZIP archive containing all generated files', () => {
  const files = generateKotlinProjectFiles(XIAOMI_11I_DEFAULTS);
  const archive = buildZipArchive(
    files.map((f) => ({ path: `Xiaomi11iCutoutIsland/${f.path}`, content: f.content }))
  );

  // Verify Local File Header signature PK\x03\x04
  assert.equal(archive[0], 0x50);
  assert.equal(archive[1], 0x4b);
  assert.equal(archive[2], 0x03);
  assert.equal(archive[3], 0x04);

  // Verify End of Central Directory signature PK\x05\x06 at tail
  const eocdOffset = archive.length - 22;
  assert.equal(archive[eocdOffset], 0x50);
  assert.equal(archive[eocdOffset + 1], 0x4b);
  assert.equal(archive[eocdOffset + 2], 0x05);
  assert.equal(archive[eocdOffset + 3], 0x06);

  // Verify standard IEEE CRC32 check value ("123456789" -> 0xCBF43926)
  const crcCheck = computeCrc32(new TextEncoder().encode('123456789'));
  assert.equal(crcCheck, 0xcbf43926);
});

test('syntax highlighter preserves full line text without data loss', () => {
  const kotlinLine = '    val params = WindowManager.LayoutParams(TYPE_APPLICATION_OVERLAY) // Xiaomi 11i';
  const tokens = tokenizeLine(kotlinLine, 'kotlin');
  assert.equal(tokens.map((t) => t.text).join(''), kotlinLine);

  const xmlLine = '    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />';
  const xmlTokens = tokenizeLine(xmlLine, 'xml');
  assert.equal(xmlTokens.map((t) => t.text).join(''), xmlLine);
});
