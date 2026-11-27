import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialSimulatorState,
  islandReducer,
  validateNotificationInput,
  getRequiredPermissionReadiness,
  formatTimeSec,
  clampConfigValue,
  XIAOMI_11I_DEFAULTS,
} from './islandState';

test('tapping pill expands media card and tapping outside collapses it', () => {
  let state = createInitialSimulatorState();
  assert.equal(state.mode, 'media_compact');

  state = islandReducer(state, { type: 'TAP_PILL' });
  assert.equal(state.mode, 'media_expanded');

  state = islandReducer(state, { type: 'TAP_OUTSIDE' });
  assert.equal(state.mode, 'media_compact');
});

test('incoming notification temporarily overrides media and collapses cleanly on outside tap', () => {
  let state = createInitialSimulatorState();
  state = islandReducer(state, {
    type: 'PUSH_NOTIFICATION',
    payload: {
      packageName: 'com.whatsapp',
      appName: 'WhatsApp',
      sender: 'Priya',
      body: 'Testing Xiaomi 11i Dynamic Island!',
      category: 'message',
    },
  });

  assert.equal(state.mode, 'notification_compact');
  assert.equal(state.activeNotification?.sender, 'Priya');

  state = islandReducer(state, { type: 'TAP_PILL' });
  assert.equal(state.mode, 'notification_expanded');

  state = islandReducer(state, { type: 'TAP_OUTSIDE' });
  assert.equal(state.mode, 'media_compact');
  assert.equal(state.activeNotification, null);
});

test('revoking SYSTEM_ALERT_WINDOW stops overlay service and blocks pill expansion', () => {
  let state = createInitialSimulatorState();
  state = islandReducer(state, { type: 'TOGGLE_PERMISSION', key: 'overlayPermission' });

  assert.equal(state.permissions.overlayPermission, false);
  assert.equal(state.isServiceRunning, false);
  assert.equal(state.mode, 'idle');

  const afterTap = islandReducer(state, { type: 'TAP_PILL' });
  assert.equal(afterTap.mode, 'idle');
});

test('media controls toggle play state and cycle tracks', () => {
  let state = createInitialSimulatorState();
  assert.equal(state.isPlaying, true);
  assert.equal(state.trackIndex, 0);

  state = islandReducer(state, { type: 'TOGGLE_PLAY' });
  assert.equal(state.isPlaying, false);

  state = islandReducer(state, { type: 'NEXT_TRACK' });
  assert.equal(state.trackIndex, 1);
  assert.equal(state.isPlaying, true);

  state = islandReducer(state, { type: 'PREV_TRACK' });
  assert.equal(state.trackIndex, 0);
});

test('calibration clamping and reset preserve Xiaomi 11i bounds', () => {
  assert.equal(clampConfigValue('cutoutOffsetYDp', 99), 20);
  assert.equal(clampConfigValue('cutoutOffsetYDp', -5), 0);
  assert.equal(clampConfigValue('springDampingRatio', 0.777), 0.78);

  let state = createInitialSimulatorState();
  state = islandReducer(state, {
    type: 'UPDATE_CONFIG',
    patch: { cutoutOffsetYDp: 12, springStiffness: 450 },
  });
  assert.equal(state.config.cutoutOffsetYDp, 12);
  assert.equal(state.config.springStiffness, 450);

  state = islandReducer(state, { type: 'RESET_CONFIG' });
  assert.deepEqual(state.config, XIAOMI_11I_DEFAULTS);
});

test('notification validation rejects blank required fields', () => {
  const invalid = validateNotificationInput({ appName: '', sender: '  ', body: '' });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.appName);
  assert.ok(invalid.errors.sender);
  assert.ok(invalid.errors.body);

  const valid = validateNotificationInput({
    appName: 'Telegram',
    sender: 'DevOps',
    body: 'Build succeeded',
  });
  assert.equal(valid.valid, true);
});

test('permission readiness and time formatting work accurately', () => {
  const initial = createInitialSimulatorState();
  const readiness = getRequiredPermissionReadiness(initial.permissions);
  assert.equal(readiness.coreReady, true);
  assert.equal(readiness.miuiHardenedCount, 6);
  assert.equal(readiness.totalCount, 6);

  assert.equal(formatTimeSec(0), '0:00');
  assert.equal(formatTimeSec(94), '1:34');
});
