import { useState } from 'react';
import { ArrowUpRight, Check, Copy } from 'lucide-react';

interface SetupGuidePanelProps {
  onOpenFile: (fileId: string) => void;
}

interface SetupStep {
  number: string;
  title: string;
  summary: string;
  details: string[];
  codeLabel?: string;
  codeSnippet?: string;
  fileLink?: { id: string; label: string };
}

const SETUP_STEPS: SetupStep[] = [
  {
    number: '01',
    title: 'Create a Clean Kotlin Views Project in Android Studio',
    summary:
      'Start with an Empty Views Activity template instead of Jetpack Compose for the overlay service so background RAM stays under ~18MB on the Xiaomi 11i.',
    details: [
      'Open Android Studio (Ladybug / Meerkat+) → New Project → Empty Views Activity.',
      'Set Package name to com.island.xiaomi11i, Language to Kotlin, Build configuration language to Kotlin DSL (build.gradle.kts), and Minimum SDK to API 26 (Android 8.0).',
      'Or click "Download Project (.zip)" in the top bar to extract the complete ready-to-import directory structure.',
    ],
    fileLink: { id: 'settings-gradle', label: 'Inspect settings.gradle.kts' },
  },
  {
    number: '02',
    title: 'Add SpringAnimation & Coroutines Dependencies',
    summary:
      'Use AndroidX DynamicAnimation for interruptible spring physics when morphing width, height, and corner radius around the centered punch-hole.',
    details: [
      'Open app/build.gradle.kts and confirm compileSdk = 35 and targetSdk = 35.',
      'Add androidx.dynamicanimation:dynamicanimation-ktx and kotlinx-coroutines-android, then click Sync Now.',
    ],
    codeLabel: 'app/build.gradle.kts (dependencies)',
    codeSnippet: `dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.dynamicanimation:dynamicanimation-ktx:1.0.0-alpha03")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")
}`,
    fileLink: { id: 'build-gradle', label: 'Open app/build.gradle.kts' },
  },
  {
    number: '03',
    title: 'Register Overlay & Listener Services in AndroidManifest.xml',
    summary:
      'Android 14+ (HyperOS) strictly requires declaring foregroundServiceType="specialUse" and a subtype property for persistent overlays.',
    details: [
      'Declare SYSTEM_ALERT_WINDOW, FOREGROUND_SERVICE, FOREGROUND_SERVICE_SPECIAL_USE, and POST_NOTIFICATIONS.',
      'Include <queries> for com.miui.securitycenter so MiuiPermissionHelper can resolve Xiaomi Autostart and Other Permissions intents.',
      'Register IslandNotificationListener with android:permission="android.permission.BIND_NOTIFICATION_LISTENER_SERVICE".',
    ],
    fileLink: { id: 'manifest', label: 'Open AndroidManifest.xml' },
  },
  {
    number: '04',
    title: 'Wire the WindowManager Cutout Overlay Service',
    summary:
      'Attach IslandPillView using TYPE_APPLICATION_OVERLAY with LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES so Android allows rendering directly inside the Xiaomi 11i top cutout strip.',
    details: [
      'Combine FLAG_NOT_FOCUSABLE, FLAG_NOT_TOUCH_MODAL, FLAG_LAYOUT_IN_SCREEN, FLAG_LAYOUT_NO_LIMITS, and FLAG_WATCH_OUTSIDE_TOUCH.',
      'Set gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL and y = IslandConfig.CUTOUT_OFFSET_Y_DP.dpToPx() (6dp default on Xiaomi 11i 395dpi AMOLED).',
      'Listen for MotionEvent.ACTION_OUTSIDE inside pillView.setOnTouchListener to smoothly collapse the expanded card whenever the user taps anywhere else on screen.',
    ],
    fileLink: { id: 'overlay-service', label: 'Open IslandOverlayService.kt' },
  },
  {
    number: '05',
    title: 'Connect NotificationListenerService & MediaSessionManager',
    summary:
      'Read live song title, artist, album bitmap, and play/pause/skip transport controls directly from active MediaControllers while intercepting regular incoming notifications.',
    details: [
      'In IslandNotificationListener.onListenerConnected(), query MediaSessionManager.getActiveSessions() using ComponentName(this, IslandNotificationListener::class.java).',
      'Skip sbn.packageName == packageName, ongoing banners, and android.mediaSession extras in onNotificationPosted() so music notifications never duplicate active media playback.',
      'Push snapshots through IslandStateBus (MutableStateFlow) so IslandOverlayService morphs without Binder IPC serialization overhead.',
    ],
    fileLink: { id: 'notification-listener', label: 'Open IslandNotificationListener.kt' },
  },
  {
    number: '06',
    title: 'Deploy & Unlock Permissions on Your Physical Xiaomi 11i',
    summary:
      'Xiaomi MIUI 14 / HyperOS enforces two extra developer & sideloading gates before overlays and notification listeners can run.',
    details: [
      'On Xiaomi 11i: Settings → About phone → tap MIUI / OS version 7 times → Additional settings → Developer options → enable USB debugging AND "Install via USB" (requires a Mi Account SIM check once).',
      'After Android Studio installs the debug APK, Android 13+/HyperOS blocks Notification Access as a "Restricted setting". Open App Info → tap top-right 3-dot menu (⋮) → Allow restricted settings, OR grant via ADB below.',
      'Inside the app, tap buttons 1–5 to grant Overlay, Notification Access, MIUI Autostart, Background Pop-up Windows, and Battery: No Restrictions.',
    ],
    codeLabel: 'Quick ADB Grant Commands for Xiaomi 11i Development',
    codeSnippet: `# 1. Verify Xiaomi 11i (pissarro) is connected
adb devices

# 2. Grant SYSTEM_ALERT_WINDOW & NotificationListenerService immediately
adb shell appops set com.island.xiaomi11i SYSTEM_ALERT_WINDOW allow
adb shell cmd notification allow_listener com.island.xiaomi11i/com.island.xiaomi11i.service.IslandNotificationListener

# 3. Exempt from MIUI Powerkeeper Doze restrictions
adb shell dumpsys deviceidle whitelist +com.island.xiaomi11i`,
    fileLink: { id: 'miui-helper', label: 'Open MiuiPermissionHelper.kt' },
  },
];

export function SetupGuidePanel({ onOpenFile }: SetupGuidePanelProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback ignored cleanly
    }
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1800);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="text-xs text-slate-500 font-mono">
          Android Studio Ladybug+ · Kotlin 2.0 · minSdk 26 · targetSdk 35 · Xiaomi 11i (pissarro)
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1.5">
          Step-by-Step Android Studio &amp; Xiaomi 11i Setup Guide
        </h1>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          Follow these six steps to compile the lightweight Kotlin overlay app in Android Studio,
          align it over the Xiaomi 11i centered punch-hole camera, and configure MIUI 14 / HyperOS
          so the background service stays alive without throttling.
        </p>
      </section>

      <ol className="space-y-4">
        {SETUP_STEPS.map((step) => (
          <li
            key={step.number}
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="max-w-2xl">
                <h2 className="text-base font-semibold text-slate-900">
                  <span className="font-mono text-slate-400 mr-2 tabular-nums">
                    {step.number}.
                  </span>
                  {step.title}
                </h2>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{step.summary}</p>
              </div>

              {step.fileLink && (
                <button
                  type="button"
                  onClick={() => onOpenFile(step.fileLink!.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                >
                  <span>{step.fileLink.label}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <ul className="mt-4 space-y-2 text-sm text-slate-700 list-disc pl-5 leading-relaxed">
              {step.details.map((detail, idx) => (
                <li key={idx}>{detail}</li>
              ))}
            </ul>

            {step.codeSnippet && (
              <div className="mt-4">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-xs font-mono text-slate-500">{step.codeLabel}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(step.number, step.codeSnippet!)}
                    aria-label={`Copy ${step.codeLabel}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-950"
                  >
                    {copiedId === step.number ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        <span className="text-emerald-700">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy snippet</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="bg-slate-950 text-slate-200 rounded-lg p-4 text-xs font-mono overflow-x-auto leading-relaxed">
                  <code>{step.codeSnippet}</code>
                </pre>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
