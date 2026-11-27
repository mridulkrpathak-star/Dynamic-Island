export interface MediaTrack {
  id: string;
  title: string;
  artist: string;
  appName: string;
  durationSec: number;
  elapsedSec: number;
  artworkUrl: string;
  accentHex: string;
}

export interface IslandNotification {
  id: string;
  packageName: string;
  appName: string;
  sender: string;
  body: string;
  timestamp: string;
  category: 'message' | 'mail' | 'system';
}

export interface IslandCalibrationConfig {
  /** Vertical margin from physical top edge of screen to top of pill (dp) */
  cutoutOffsetYDp: number;
  /** Idle black pill width around Xiaomi 11i centered punch-hole (dp) */
  idleWidthDp: number;
  /** Compact media/notification pill width (dp) */
  compactWidthDp: number;
  /** Collapsed pill height covering camera cutout (dp) */
  collapsedHeightDp: number;
  /** Expanded card width on tap (dp) */
  expandedWidthDp: number;
  /** Expanded card height on tap (dp) */
  expandedHeightDp: number;
  /** Expanded card corner radius (dp) */
  expandedCornerRadiusDp: number;
  /** SpringForce stiffness for Android DynamicAnimation */
  springStiffness: number;
  /** SpringForce damping ratio (0.60 - 0.95) */
  springDampingRatio: number;
  /** Auto-collapse delay for incoming notifications (ms) */
  notificationAutoCollapseMs: number;
}

export interface MiuiPermissionsState {
  overlayPermission: boolean;
  notificationAccess: boolean;
  restrictedSettingsUnlocked: boolean;
  miuiAutostart: boolean;
  backgroundPopupWindow: boolean;
  batteryNoRestrictions: boolean;
}

export type IslandMode =
  | 'idle'
  | 'media_compact'
  | 'media_expanded'
  | 'notification_compact'
  | 'notification_expanded';

export interface IslandSimulatorState {
  mode: IslandMode;
  isServiceRunning: boolean;
  isPlaying: boolean;
  trackIndex: number;
  tracks: MediaTrack[];
  activeNotification: IslandNotification | null;
  notificationQueueCount: number;
  config: IslandCalibrationConfig;
  permissions: MiuiPermissionsState;
  lastEventNote: string;
}

export const XIAOMI_11I_SPECS = {
  model: 'Xiaomi 11i 5G',
  codename: 'pissarro',
  displaySizeInches: '6.67"',
  resolutionPx: '1080 × 2400',
  densityDpi: 395,
  densityScale: 2.75,
  statusBarHeightDp: 36,
  cutoutPosition: 'Centered Punch-Hole',
  cutoutDiameterDp: 16,
  osTargets: 'MIUI 14 / HyperOS (Android 13–14)',
} as const;

export const XIAOMI_11I_DEFAULTS: IslandCalibrationConfig = {
  cutoutOffsetYDp: 6,
  idleWidthDp: 96,
  compactWidthDp: 196,
  collapsedHeightDp: 34,
  expandedWidthDp: 344,
  expandedHeightDp: 164,
  expandedCornerRadiusDp: 28,
  springStiffness: 380,
  springDampingRatio: 0.78,
  notificationAutoCollapseMs: 6000,
};

export const SAMPLE_TRACKS: MediaTrack[] = [
  {
    id: 'track-solaris',
    title: 'Solaris Horizon',
    artist: 'Kiasmos & Rivet',
    appName: 'Spotify',
    durationSec: 248,
    elapsedSec: 94,
    artworkUrl: '/src/assets/images/album_cover_solaris_1795764789937.jpg',
    accentHex: '#F59E0B',
  },
  {
    id: 'track-nocturne',
    title: 'Alpine Nocturne',
    artist: 'Nils Frahm',
    appName: 'YouTube Music',
    durationSec: 312,
    elapsedSec: 138,
    artworkUrl: '/src/assets/images/album_cover_nocturne_1795764790951.jpg',
    accentHex: '#38BDF8',
  },
];

export const SAMPLE_NOTIFICATIONS: Omit<IslandNotification, 'id' | 'timestamp'>[] = [
  {
    packageName: 'com.whatsapp',
    appName: 'WhatsApp',
    sender: 'Aarav Sharma',
    body: 'Did the MIUI overlay build deploy cleanly on your 11i?',
    category: 'message',
  },
  {
    packageName: 'com.google.android.gm',
    appName: 'Gmail',
    sender: 'Android Play Console',
    body: 'Release v1.0.2 internal test track is ready for device install.',
    category: 'mail',
  },
  {
    packageName: 'com.android.mms',
    appName: 'Messages',
    sender: 'Design Review',
    body: 'Cutout centering looks sharp at 6dp Y-offset on 1080p AMOLED.',
    category: 'system',
  },
];

export function createInitialSimulatorState(): IslandSimulatorState {
  return {
    mode: 'media_compact',
    isServiceRunning: true,
    isPlaying: true,
    trackIndex: 0,
    tracks: SAMPLE_TRACKS,
    activeNotification: null,
    notificationQueueCount: 0,
    config: { ...XIAOMI_11I_DEFAULTS },
    permissions: {
      overlayPermission: true,
      notificationAccess: true,
      restrictedSettingsUnlocked: true,
      miuiAutostart: true,
      backgroundPopupWindow: true,
      batteryNoRestrictions: true,
    },
    lastEventNote: 'MediaSession active from Spotify',
  };
}

export type IslandAction =
  | { type: 'TAP_PILL' }
  | { type: 'TAP_OUTSIDE' }
  | { type: 'START_MEDIA' }
  | { type: 'TOGGLE_PLAY' }
  | { type: 'NEXT_TRACK' }
  | { type: 'PREV_TRACK' }
  | { type: 'STOP_MEDIA' }
  | { type: 'PUSH_NOTIFICATION'; payload: Omit<IslandNotification, 'id' | 'timestamp'> }
  | { type: 'DISMISS_NOTIFICATION' }
  | { type: 'UPDATE_CONFIG'; patch: Partial<IslandCalibrationConfig> }
  | { type: 'RESET_CONFIG' }
  | { type: 'TOGGLE_PERMISSION'; key: keyof MiuiPermissionsState }
  | { type: 'TOGGLE_SERVICE' };

export function clampConfigValue(
  key: keyof IslandCalibrationConfig,
  value: number
): number {
  const bounds: Record<keyof IslandCalibrationConfig, [number, number]> = {
    cutoutOffsetYDp: [0, 20],
    idleWidthDp: [72, 140],
    compactWidthDp: [156, 240],
    collapsedHeightDp: [28, 44],
    expandedWidthDp: [296, 368],
    expandedHeightDp: [132, 210],
    expandedCornerRadiusDp: [16, 40],
    springStiffness: [180, 620],
    springDampingRatio: [0.55, 0.95],
    notificationAutoCollapseMs: [3000, 12000],
  };
  const [min, max] = bounds[key];
  const clamped = Math.min(max, Math.max(min, value));
  if (key === 'springDampingRatio') {
    return Math.round(clamped * 100) / 100;
  }
  return Math.round(clamped);
}

export function validateNotificationInput(input: {
  appName: string;
  sender: string;
  body: string;
}): { valid: boolean; errors: Partial<Record<'appName' | 'sender' | 'body', string>> } {
  const errors: Partial<Record<'appName' | 'sender' | 'body', string>> = {};
  if (!input.appName.trim()) {
    errors.appName = 'App name is required.';
  }
  if (!input.sender.trim()) {
    errors.sender = 'Sender or title is required.';
  }
  if (!input.body.trim()) {
    errors.body = 'Notification message body is required.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function getRequiredPermissionReadiness(permissions: MiuiPermissionsState): {
  coreReady: boolean;
  miuiHardenedCount: number;
  totalCount: number;
} {
  const coreReady = permissions.overlayPermission && permissions.notificationAccess;
  const allValues = Object.values(permissions);
  const miuiHardenedCount = allValues.filter(Boolean).length;
  return { coreReady, miuiHardenedCount, totalCount: allValues.length };
}

export function formatTimeSec(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function islandReducer(
  state: IslandSimulatorState,
  action: IslandAction
): IslandSimulatorState {
  switch (action.type) {
    case 'TAP_PILL': {
      if (!state.permissions.overlayPermission || !state.isServiceRunning) {
        return state;
      }
      if (state.mode === 'media_compact') {
        return {
          ...state,
          mode: 'media_expanded',
          lastEventNote: 'Tapped pill → SpringAnimation expanded Media Card',
        };
      }
      if (state.mode === 'media_expanded') {
        return {
          ...state,
          mode: 'media_compact',
          lastEventNote: 'Tapped pill → Collapsed to compact media pill',
        };
      }
      if (state.mode === 'notification_compact') {
        return {
          ...state,
          mode: 'notification_expanded',
          lastEventNote: 'Tapped pill → Expanded incoming notification card',
        };
      }
      if (state.mode === 'notification_expanded') {
        return {
          ...state,
          mode: 'notification_compact',
          lastEventNote: 'Tapped pill → Collapsed notification preview',
        };
      }
      // Idle pill: if notification listener is active, wake media view or stay subtle
      if (state.permissions.notificationAccess) {
        return {
          ...state,
          mode: 'media_expanded',
          isPlaying: true,
          lastEventNote: 'Idle pill tapped → Opened active MediaSession controller',
        };
      }
      return {
        ...state,
        lastEventNote: 'Notification Access disabled — cannot read active sessions',
      };
    }

    case 'TAP_OUTSIDE': {
      if (state.mode === 'media_expanded') {
        return {
          ...state,
          mode: 'media_compact',
          lastEventNote: 'ACTION_OUTSIDE received → Collapsed Media Card',
        };
      }
      if (state.mode === 'notification_expanded') {
        return {
          ...state,
          mode: state.isPlaying ? 'media_compact' : 'idle',
          activeNotification: null,
          lastEventNote: 'ACTION_OUTSIDE received → Collapsed notification pill',
        };
      }
      if (state.mode === 'notification_compact') {
        return {
          ...state,
          mode: state.isPlaying ? 'media_compact' : 'idle',
          activeNotification: null,
          lastEventNote: 'ACTION_OUTSIDE received → Returned to resting pill',
        };
      }
      return state;
    }

    case 'START_MEDIA': {
      if (!state.permissions.notificationAccess) {
        return {
          ...state,
          lastEventNote: 'Grant Notification Access to detect MediaSessions',
        };
      }
      const track = state.tracks[state.trackIndex];
      return {
        ...state,
        isPlaying: true,
        activeNotification: null,
        mode: 'media_compact',
        lastEventNote: `MediaController active: ${track.title} — ${track.artist}`,
      };
    }

    case 'TOGGLE_PLAY': {
      const nextPlaying = !state.isPlaying;
      const track = state.tracks[state.trackIndex];
      return {
        ...state,
        isPlaying: nextPlaying,
        mode:
          state.mode === 'idle' && nextPlaying
            ? 'media_compact'
            : state.mode,
        lastEventNote: nextPlaying
          ? `transportControls.play() → ${track.title}`
          : `transportControls.pause() → ${track.title}`,
      };
    }

    case 'NEXT_TRACK': {
      const nextIndex = (state.trackIndex + 1) % state.tracks.length;
      const track = state.tracks[nextIndex];
      return {
        ...state,
        trackIndex: nextIndex,
        isPlaying: true,
        activeNotification: null,
        mode: state.mode === 'idle' ? 'media_compact' : state.mode,
        lastEventNote: `transportControls.skipToNext() → ${track.title}`,
      };
    }

    case 'PREV_TRACK': {
      const prevIndex =
        (state.trackIndex - 1 + state.tracks.length) % state.tracks.length;
      const track = state.tracks[prevIndex];
      return {
        ...state,
        trackIndex: prevIndex,
        isPlaying: true,
        activeNotification: null,
        mode: state.mode === 'idle' ? 'media_compact' : state.mode,
        lastEventNote: `transportControls.skipToPrevious() → ${track.title}`,
      };
    }

    case 'STOP_MEDIA': {
      return {
        ...state,
        isPlaying: false,
        activeNotification: null,
        mode: 'idle',
        lastEventNote: 'MediaSession cleared → Pill resting over punch-hole',
      };
    }

    case 'PUSH_NOTIFICATION': {
      if (!state.permissions.notificationAccess) {
        return {
          ...state,
          lastEventNote: 'Blocked: NotificationListenerService is not enabled',
        };
      }
      const nextCount = state.notificationQueueCount + 1;
      const notification: IslandNotification = {
        ...action.payload,
        id: `notif-${nextCount}`,
        timestamp: 'Just now',
      };
      return {
        ...state,
        activeNotification: notification,
        notificationQueueCount: nextCount,
        mode: 'notification_compact',
        lastEventNote: `onNotificationPosted(${notification.packageName}) → ${notification.sender}`,
      };
    }

    case 'DISMISS_NOTIFICATION': {
      return {
        ...state,
        activeNotification: null,
        mode: state.isPlaying ? 'media_compact' : 'idle',
        lastEventNote: 'Notification dismissed → Returned to background state',
      };
    }

    case 'UPDATE_CONFIG': {
      const updated = { ...state.config };
      for (const [k, v] of Object.entries(action.patch)) {
        if (typeof v === 'number' && !Number.isNaN(v)) {
          const key = k as keyof IslandCalibrationConfig;
          updated[key] = clampConfigValue(key, v);
        }
      }
      return {
        ...state,
        config: updated,
        lastEventNote: 'IslandConfig.kt synced with Xiaomi 11i geometry',
      };
    }

    case 'RESET_CONFIG': {
      return {
        ...state,
        config: { ...XIAOMI_11I_DEFAULTS },
        lastEventNote: 'Restored Xiaomi 11i (pissarro) factory calibration',
      };
    }

    case 'TOGGLE_PERMISSION': {
      const nextVal = !state.permissions[action.key];
      const nextPermissions = {
        ...state.permissions,
        [action.key]: nextVal,
      };
      let nextMode = state.mode;
      let nextRunning = state.isServiceRunning;
      let note = `${action.key} ${nextVal ? 'granted' : 'revoked'}`;

      if (action.key === 'overlayPermission' && !nextVal) {
        nextMode = 'idle';
        nextRunning = false;
        note = 'SYSTEM_ALERT_WINDOW revoked → WindowManager detached pill';
      } else if (action.key === 'overlayPermission' && nextVal) {
        nextRunning = true;
        note = 'SYSTEM_ALERT_WINDOW granted → Overlay ForegroundService attached';
      } else if (action.key === 'notificationAccess' && !nextVal) {
        nextMode = 'idle';
        note = 'Notification Access revoked → Media & alerts unavailable';
      }

      return {
        ...state,
        permissions: nextPermissions,
        mode: nextMode,
        isServiceRunning: nextRunning,
        lastEventNote: note,
      };
    }

    case 'TOGGLE_SERVICE': {
      if (!state.permissions.overlayPermission) {
        return {
          ...state,
          isServiceRunning: false,
          lastEventNote: 'Cannot start IslandOverlayService without SYSTEM_ALERT_WINDOW',
        };
      }
      const nextRunning = !state.isServiceRunning;
      return {
        ...state,
        isServiceRunning: nextRunning,
        mode: nextRunning ? (state.isPlaying ? 'media_compact' : 'idle') : 'idle',
        lastEventNote: nextRunning
          ? 'startForegroundService(IslandOverlayService) started'
          : 'stopService(IslandOverlayService) detached overlay',
      };
    }

    default:
      return state;
  }
}
