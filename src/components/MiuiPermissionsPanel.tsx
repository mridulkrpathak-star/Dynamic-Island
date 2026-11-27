import { useState } from 'react';
import { ArrowUpRight, Check, Copy, ShieldCheck, ShieldAlert } from 'lucide-react';
import {
  getRequiredPermissionReadiness,
  type IslandAction,
  type IslandSimulatorState,
  type MiuiPermissionsState,
} from '../utils/islandState';

interface MiuiPermissionsPanelProps {
  state: IslandSimulatorState;
  dispatch: (action: IslandAction) => void;
  onInspectHelperCode: () => void;
}

interface PermissionSpec {
  key: keyof MiuiPermissionsState;
  title: string;
  tier: 'Required' | 'MIUI / HyperOS Reliability';
  androidConstant: string;
  miuiPath: string;
  explanation: string;
  kotlinCall: string;
  adbCommand?: string;
}

const PERMISSION_SPECS: PermissionSpec[] = [
  {
    key: 'overlayPermission',
    title: 'Display Over Other Apps',
    tier: 'Required',
    androidConstant: 'android.permission.SYSTEM_ALERT_WINDOW',
    miuiPath: 'Settings → Apps → Manage apps → CutoutIsland → Display over other apps',
    explanation:
      'Allows IslandOverlayService to call WindowManager.addView() with TYPE_APPLICATION_OVERLAY over the top camera cutout.',
    kotlinCall: 'MiuiPermissionHelper.openOverlayPermissionSettings(this)',
    adbCommand: 'adb shell appops set com.island.xiaomi11i SYSTEM_ALERT_WINDOW allow',
  },
  {
    key: 'notificationAccess',
    title: 'Notification Access',
    tier: 'Required',
    androidConstant: 'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE',
    miuiPath: 'Settings → Privacy protection → Special permissions → Notification access',
    explanation:
      'Binds IslandNotificationListener so Android permits MediaSessionManager.getActiveSessions() and incoming alert callbacks.',
    kotlinCall: 'MiuiPermissionHelper.openNotificationAccessSettings(this)',
    adbCommand:
      'adb shell cmd notification allow_listener com.island.xiaomi11i/com.island.xiaomi11i.service.IslandNotificationListener',
  },
  {
    key: 'restrictedSettingsUnlocked',
    title: 'Allow Restricted Settings (Android 13+ / HyperOS)',
    tier: 'MIUI / HyperOS Reliability',
    androidConstant: 'AppOpsManager.OPSTR_ACCESS_RESTRICTED_SETTINGS',
    miuiPath: 'App Info → Top-right 3 dots (⋮) → Allow restricted settings',
    explanation:
      'MIUI 14 & HyperOS gray out Notification Access for debug/sideloaded APKs until you unlock Restricted Settings inside App Info.',
    kotlinCall: 'MiuiPermissionHelper.openAppDetailsSettings(this)',
  },
  {
    key: 'miuiAutostart',
    title: 'MIUI Background Autostart',
    tier: 'MIUI / HyperOS Reliability',
    androidConstant: 'com.miui.securitycenter / AutoStartManagementActivity',
    miuiPath: 'App Info → Autostart → Toggle ON',
    explanation:
      'Without MIUI Autostart enabled, swiping the app out of Xiaomi Recents terminates IslandOverlayService immediately.',
    kotlinCall: 'MiuiPermissionHelper.openMiuiAutostartSettings(this)',
  },
  {
    key: 'backgroundPopupWindow',
    title: 'Display Pop-up Windows While Running in Background',
    tier: 'MIUI / HyperOS Reliability',
    androidConstant: 'miui.intent.action.APP_PERM_EDITOR',
    miuiPath: 'App Info → Other permissions → Display pop-up windows while in background → Always allow',
    explanation:
      'Xiaomi-specific gate separate from AOSP SYSTEM_ALERT_WINDOW. Prevents HyperOS from suppressing overlay re-attachment.',
    kotlinCall: 'MiuiPermissionHelper.openMiuiAppPermissions(this)',
  },
  {
    key: 'batteryNoRestrictions',
    title: 'Battery Saver: No Restrictions',
    tier: 'MIUI / HyperOS Reliability',
    androidConstant: 'Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
    miuiPath: 'App Info → Battery saver → No restrictions',
    explanation:
      'Stops MIUI Powerkeeper (com.miui.powerkeeper) from killing the NotificationListenerService binder after 10 minutes idle.',
    kotlinCall: 'MiuiPermissionHelper.requestIgnoreBatteryOptimization(this)',
    adbCommand: 'adb shell dumpsys deviceidle whitelist +com.island.xiaomi11i',
  },
];

export function MiuiPermissionsPanel({
  state,
  dispatch,
  onInspectHelperCode,
}: MiuiPermissionsPanelProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const readiness = getRequiredPermissionReadiness(state.permissions);

  const copyCommand = async (key: string, command: string) => {
    try {
      await navigator.clipboard.writeText(command);
    } catch {
      // Fallback ignored cleanly
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              Xiaomi MIUI 14 &amp; HyperOS Permission Checklist
            </h1>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Toggle permissions below to test how the Xiaomi 11i simulator handles missing
              overlay or listener grants, and copy exact ADB / Kotlin deep-link snippets.
            </p>
          </div>
          <button
            type="button"
            onClick={onInspectHelperCode}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open MiuiPermissionHelper.kt</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm">
            {readiness.coreReady ? (
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
            ) : (
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
            )}
            <span className="font-medium text-slate-900">
              {readiness.coreReady
                ? 'Core overlay and notification grants active'
                : 'Core permission missing — simulator overlay paused'}
            </span>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {readiness.miuiHardenedCount} / {readiness.totalCount} MIUI checks enabled
          </span>
        </div>
      </section>

      <section
        aria-label="MIUI and HyperOS permissions list"
        className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden"
      >
        {PERMISSION_SPECS.map((item) => {
          const enabled = state.permissions[item.key];
          return (
            <div key={item.key} className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">{item.tier}</span>
                    <span aria-hidden="true">·</span>
                    <code className="font-mono text-slate-500">{item.androidConstant}</code>
                  </div>
                  <h2 className="text-sm font-semibold text-slate-900 mt-1">{item.title}</h2>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    {item.explanation}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={`Toggle ${item.title}`}
                  onClick={() => dispatch({ type: 'TOGGLE_PERMISSION', key: item.key })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                    enabled
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {enabled ? 'Granted' : 'Revoked'}
                </button>
              </div>

              <div className="mt-3.5 grid grid-cols-1 gap-2 text-xs">
                <div className="text-slate-600">
                  <span className="font-medium text-slate-800">Xiaomi Path: </span>
                  {item.miuiPath}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 font-mono text-[11.5px] text-slate-800">
                  <code className="overflow-x-auto">{item.kotlinCall}</code>
                  <button
                    type="button"
                    onClick={() => copyCommand(`${item.key}-kt`, item.kotlinCall)}
                    aria-label={`Copy Kotlin call for ${item.title}`}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 shrink-0"
                  >
                    {copiedKey === `${item.key}-kt` ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        <span className="text-emerald-700 font-sans">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="font-sans">Copy</span>
                      </>
                    )}
                  </button>
                </div>

                {item.adbCommand && (
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950 text-slate-200 rounded-lg px-3 py-2 font-mono text-[11.5px]">
                    <code className="overflow-x-auto">{item.adbCommand}</code>
                    <button
                      type="button"
                      onClick={() => copyCommand(`${item.key}-adb`, item.adbCommand!)}
                      aria-label={`Copy ADB command for ${item.title}`}
                      className="inline-flex items-center gap-1 text-slate-400 hover:text-white shrink-0"
                    >
                      {copiedKey === `${item.key}-adb` ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                          <span className="text-emerald-300 font-sans">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span className="font-sans">Copy ADB</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
