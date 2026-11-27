import { useState } from 'react';
import {
  Bell,
  Mail,
  MessageSquare,
  Pause,
  Play,
  ShieldAlert,
  SkipBack,
  SkipForward,
  Square,
  Wifi,
  Signal,
  BatteryMedium,
  X,
} from 'lucide-react';
import {
  formatTimeSec,
  SAMPLE_NOTIFICATIONS,
  type IslandAction,
  type IslandSimulatorState,
} from '../utils/islandState';

interface XiaomiSimulatorProps {
  state: IslandSimulatorState;
  dispatch: (action: IslandAction) => void;
  onOpenPermissions?: () => void;
}

const WALLPAPER_URL = '/src/assets/images/xiaomi_wallpaper_1795764788850.jpg';

// Convert Xiaomi 11i dp (392dp screen width) into simulator viewport pixels (320px screen width)
const SIM_SCALE = 320 / 392;

export function XiaomiSimulator({
  state,
  dispatch,
  onOpenPermissions,
}: XiaomiSimulatorProps) {
  const [notifCursor, setNotifCursor] = useState(0);
  const [wallpaperFailed, setWallpaperFailed] = useState(false);

  const track = state.tracks[state.trackIndex];
  const { config, mode, permissions, isServiceRunning } = state;

  const isOverlayAttached = permissions.overlayPermission && isServiceRunning;
  const isExpanded = mode === 'media_expanded' || mode === 'notification_expanded';
  const isCompact = mode === 'media_compact' || mode === 'notification_compact';

  // Target geometry in simulator pixels
  const targetWidthPx = Math.round(
    (isExpanded
      ? config.expandedWidthDp
      : isCompact
        ? config.compactWidthDp
        : config.idleWidthDp) * SIM_SCALE
  );
  const targetHeightPx = Math.round(
    (isExpanded ? config.expandedHeightDp : config.collapsedHeightDp) * SIM_SCALE
  );
  const targetRadiusPx = Math.round(
    (isExpanded ? config.expandedCornerRadiusDp : config.collapsedHeightDp / 2) * SIM_SCALE
  );
  const topOffsetPx = Math.round(config.cutoutOffsetYDp * SIM_SCALE);

  // Map SpringForce stiffness & dampingRatio into responsive CSS spring curve & duration
  const durationMs = Math.round(Math.max(220, Math.min(540, 620 - config.springStiffness * 0.65)));
  const overshoot = Math.max(1.0, Math.min(1.24, 1 + (0.95 - config.springDampingRatio) * 0.55));
  const springTiming = `cubic-bezier(0.22, ${overshoot.toFixed(2)}, 0.36, 1)`;

  const triggerSampleNotification = () => {
    const sample = SAMPLE_NOTIFICATIONS[notifCursor % SAMPLE_NOTIFICATIONS.length];
    setNotifCursor((c) => c + 1);
    dispatch({ type: 'PUSH_NOTIFICATION', payload: sample });
  };

  const progressPercent = Math.min(
    100,
    Math.round((track.elapsedSec / track.durationSec) * 100)
  );

  return (
    <section
      aria-label="Xiaomi 11i interactive Dynamic Island simulator"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col items-center"
    >
      <div className="w-full flex items-baseline justify-between gap-2 mb-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">Xiaomi 11i Preview</h2>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            Tap pill to expand · Tap outside to collapse
          </p>
        </div>
        <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
          y:{config.cutoutOffsetYDp}dp
        </span>
      </div>

      {/* Xiaomi 11i 5G Hardware Bezel */}
      <div
        data-testid="xiaomi-device-frame"
        className="relative w-[336px] max-w-full rounded-[38px] bg-slate-950 p-2 shadow-sm border border-slate-800"
      >
        {/* Inner 20:9 AMOLED Screen */}
        <div
          data-testid="xiaomi-screen-surface"
          onClick={() => dispatch({ type: 'TAP_OUTSIDE' })}
          className="relative w-full h-[556px] rounded-[31px] overflow-hidden bg-slate-900 select-none cursor-pointer"
        >
          {/* Wallpaper Layer */}
          {!wallpaperFailed ? (
            <img
              src={WALLPAPER_URL}
              alt="Xiaomi HyperOS dark teal glass wallpaper"
              referrerPolicy="no-referrer"
              onError={() => setWallpaperFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-teal-950 to-slate-950" />
          )}

          {/* Subtle top legibility scrim for MIUI status bar */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/55 via-black/20 to-transparent pointer-events-none"
          />

          {/* MIUI / HyperOS Status Bar */}
          <div className="relative z-10 flex items-center justify-between px-5 pt-2.5 text-[11px] font-medium text-white/95 font-mono tabular-nums pointer-events-none">
            <span>9:41</span>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] tracking-tight">5G</span>
              <Signal className="w-3 h-3" aria-hidden="true" />
              <Wifi className="w-3 h-3" aria-hidden="true" />
              <div className="flex items-center gap-0.5">
                <BatteryMedium className="w-3.5 h-3.5" aria-hidden="true" />
                <span>84</span>
              </div>
            </div>
          </div>

          {/* Physical Xiaomi 11i Centered Front Punch-Hole Camera Cutout (hardware-fixed) */}
          <div
            aria-hidden="true"
            className="absolute left-1/2 -translate-x-1/2 z-30 pointer-events-none"
            style={{ top: '11px' }}
          >
            <div className="w-[15px] h-[15px] rounded-full bg-black ring-1 ring-slate-700/70 flex items-center justify-center">
              <div className="w-[6px] h-[6px] rounded-full bg-slate-900 ring-1 ring-sky-400/25" />
            </div>
          </div>

          {/* WindowManager TYPE_APPLICATION_OVERLAY Pill */}
          {isOverlayAttached && (
            <div
              data-testid="dynamic-island-pill"
              data-mode={mode}
              style={{
                top: `${topOffsetPx}px`,
                width: `${targetWidthPx}px`,
                height: `${targetHeightPx}px`,
                borderRadius: `${targetRadiusPx}px`,
                transition: `width ${durationMs}ms ${springTiming}, height ${durationMs}ms ${springTiming}, border-radius ${durationMs}ms ${springTiming}, top 180ms ease-out`,
              }}
              onClick={(e) => {
                e.stopPropagation();
                dispatch({ type: 'TAP_PILL' });
              }}
              className="absolute left-1/2 -translate-x-1/2 z-20 bg-black text-white shadow-lg ring-1 ring-white/10 overflow-hidden"
            >
                {/* Accessible trigger button when not expanded */}
                {!isExpanded && (
                  <button
                    type="button"
                    aria-label={
                      mode === 'media_compact'
                        ? `Expand media player for ${track.title}`
                        : mode === 'notification_compact' && state.activeNotification
                          ? `Expand notification from ${state.activeNotification.sender}`
                          : 'Tap Dynamic Island pill'
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      dispatch({ type: 'TAP_PILL' });
                    }}
                    className="w-full h-full flex items-center justify-between px-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-full"
                  >
                    {mode === 'media_compact' && (
                      <>
                        <img
                          src={track.artworkUrl}
                          alt={`${track.title} artwork`}
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 rounded-full object-cover shrink-0"
                        />
                        <div className="flex items-end gap-[2px] h-3 pr-1 shrink-0" aria-hidden="true">
                          <span
                            className={`w-[2.5px] h-full rounded-full ${state.isPlaying ? 'eq-bar-1' : 'scale-y-30'}`}
                            style={{ backgroundColor: track.accentHex }}
                          />
                          <span
                            className={`w-[2.5px] h-full rounded-full ${state.isPlaying ? 'eq-bar-2' : 'scale-y-30'}`}
                            style={{ backgroundColor: track.accentHex }}
                          />
                          <span
                            className={`w-[2.5px] h-full rounded-full ${state.isPlaying ? 'eq-bar-3' : 'scale-y-30'}`}
                            style={{ backgroundColor: track.accentHex }}
                          />
                        </div>
                      </>
                    )}

                    {mode === 'notification_compact' && state.activeNotification && (
                      <>
                        <div className="w-5 h-5 rounded-full bg-slate-800 flex items-center justify-center shrink-0">
                          {state.activeNotification.category === 'mail' ? (
                            <Mail className="w-3 h-3 text-sky-300" aria-hidden="true" />
                          ) : (
                            <MessageSquare className="w-3 h-3 text-emerald-400" aria-hidden="true" />
                          )}
                        </div>
                        <span className="text-[10px] font-medium text-slate-200 truncate max-w-[66px]">
                          {state.activeNotification.sender}
                        </span>
                      </>
                    )}
                  </button>
                )}

                {/* Expanded Media Card */}
                {mode === 'media_expanded' && (
                  <div
                    className="w-full h-full px-4 pt-6 pb-3.5 flex flex-col justify-between"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={track.artworkUrl}
                        alt={`${track.title} album cover`}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-xl object-cover shrink-0 ring-1 ring-white/10"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-white truncate">
                          {track.title}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {track.artist} · {track.appName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'TAP_OUTSIDE' })}
                        aria-label="Collapse media card"
                        className="p-1.5 text-slate-400 hover:text-white rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="space-y-1">
                      <div className="h-1 w-full bg-white/15 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${progressPercent}%`,
                            backgroundColor: track.accentHex,
                          }}
                        />
                      </div>
                      <div className="flex justify-between text-[10px] font-mono tabular-nums text-slate-400">
                        <span>{formatTimeSec(track.elapsedSec)}</span>
                        <span>{formatTimeSec(track.durationSec)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-center gap-5">
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'PREV_TRACK' })}
                        aria-label="Previous track"
                        className="p-1.5 text-slate-200 hover:text-white rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <SkipBack className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'TOGGLE_PLAY' })}
                        aria-label={state.isPlaying ? 'Pause playback' : 'Resume playback'}
                        className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center hover:bg-slate-200 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        {state.isPlaying ? (
                          <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
                        ) : (
                          <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'NEXT_TRACK' })}
                        aria-label="Next track"
                        className="p-1.5 text-slate-200 hover:text-white rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <SkipForward className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

                {/* Expanded Notification Card */}
                {mode === 'notification_expanded' && state.activeNotification && (
                  <div
                    className="w-full h-full px-4 pt-6 pb-3.5 flex flex-col justify-between"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                        {state.activeNotification.category === 'mail' ? (
                          <Mail className="w-4 h-4 text-sky-300" aria-hidden="true" />
                        ) : (
                          <MessageSquare className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[13px] font-semibold text-white truncate">
                            {state.activeNotification.sender}
                          </p>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {state.activeNotification.appName}
                          </span>
                        </div>
                        <p className="text-[12px] text-slate-300 mt-1 line-clamp-2 leading-snug">
                          {state.activeNotification.body}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[10px] font-mono text-slate-500 truncate">
                        {state.activeNotification.packageName}
                      </span>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'DISMISS_NOTIFICATION' })}
                        className="px-3 py-1 text-[11px] font-medium bg-slate-800 hover:bg-slate-700 text-white rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

          {/* Simulated Xiaomi Home Clock & Permission Alert Banner */}
          <div className="relative z-10 px-6 pt-36 text-center pointer-events-none">
            <p className="text-5xl font-semibold tracking-tight text-white/95 font-display tabular-nums">
              09:41
            </p>
            <p className="text-xs text-white/75 mt-1">
              Thu, Nov 26 · HyperOS on Xiaomi 11i
            </p>
          </div>

          {!isOverlayAttached && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-x-4 bottom-12 z-20 bg-slate-950/90 border border-slate-700 rounded-xl p-3.5 text-left"
            >
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-white">
                    {!permissions.overlayPermission
                      ? 'SYSTEM_ALERT_WINDOW Disabled'
                      : 'Overlay Service Stopped'}
                  </p>
                  <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                    {!permissions.overlayPermission
                      ? 'Grant overlay permission in MIUI Permissions to draw over the camera cutout.'
                      : 'Start IslandOverlayService to re-attach the pill.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (!permissions.overlayPermission && onOpenPermissions) {
                        onOpenPermissions();
                      } else {
                        dispatch({ type: 'TOGGLE_SERVICE' });
                      }
                    }}
                    className="mt-2.5 px-3 py-1.5 text-[11px] font-medium bg-white text-slate-950 rounded-lg hover:bg-slate-200 transition-colors"
                  >
                    {!permissions.overlayPermission ? 'Open MIUI Permissions' : 'Start Service'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Bottom HyperOS gesture bar */}
          <div
            aria-hidden="true"
            className="absolute bottom-2.5 left-1/2 -translate-x-1/2 w-28 h-1 rounded-full bg-white/60 pointer-events-none"
          />
        </div>
      </div>

      {/* Interactive Simulator Controls */}
      <div className="w-full mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => dispatch({ type: 'START_MEDIA' })}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
        >
          <Play className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Simulate Media</span>
        </button>

        <button
          type="button"
          onClick={triggerSampleNotification}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
        >
          <Bell className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Send Notification</span>
        </button>

        <button
          type="button"
          onClick={() => dispatch({ type: isExpanded ? 'TAP_OUTSIDE' : 'TAP_PILL' })}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
        >
          <span>{isExpanded ? 'Collapse Pill' : 'Expand Pill'}</span>
        </button>

        <button
          type="button"
          onClick={() => dispatch({ type: 'STOP_MEDIA' })}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
        >
          <Square className="w-3 h-3" aria-hidden="true" />
          <span>Idle Cutout</span>
        </button>
      </div>

      {/* Live Event Caption */}
      <p
        data-testid="simulator-event-note"
        className="w-full mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 font-mono truncate"
        title={state.lastEventNote}
      >
        {state.lastEventNote}
      </p>
    </section>
  );
}
