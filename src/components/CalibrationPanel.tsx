import { useState, type FormEvent } from 'react';
import { RotateCcw, Send, ArrowUpRight } from 'lucide-react';
import {
  validateNotificationInput,
  XIAOMI_11I_SPECS,
  type IslandAction,
  type IslandCalibrationConfig,
  type IslandSimulatorState,
} from '../utils/islandState';

interface CalibrationPanelProps {
  state: IslandSimulatorState;
  dispatch: (action: IslandAction) => void;
  onInspectConfigCode: () => void;
}

interface SliderSpec {
  key: keyof IslandCalibrationConfig;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  hint: string;
}

const SLIDER_SPECS: SliderSpec[] = [
  {
    key: 'cutoutOffsetYDp',
    label: 'Top Cutout Y-Offset',
    unit: 'dp',
    min: 0,
    max: 20,
    step: 1,
    hint: 'Centers pill vertically around Xiaomi 11i front camera lens (default 6dp).',
  },
  {
    key: 'idleWidthDp',
    label: 'Idle Cutout Width',
    unit: 'dp',
    min: 72,
    max: 140,
    step: 2,
    hint: 'Resting width when no media or notifications are active.',
  },
  {
    key: 'compactWidthDp',
    label: 'Compact Active Width',
    unit: 'dp',
    min: 156,
    max: 240,
    step: 2,
    hint: 'Width showing album art / icon left and status right of lens.',
  },
  {
    key: 'collapsedHeightDp',
    label: 'Collapsed Pill Height',
    unit: 'dp',
    min: 28,
    max: 44,
    step: 1,
    hint: 'Matches Xiaomi 11i ~36dp status bar height.',
  },
  {
    key: 'expandedWidthDp',
    label: 'Expanded Card Width',
    unit: 'dp',
    min: 296,
    max: 368,
    step: 2,
    hint: 'Width when tapped open (392dp screen width minus side margins).',
  },
  {
    key: 'expandedHeightDp',
    label: 'Expanded Card Height',
    unit: 'dp',
    min: 132,
    max: 210,
    step: 2,
    hint: 'Height for playback controls or notification preview.',
  },
  {
    key: 'springStiffness',
    label: 'SpringForce Stiffness',
    unit: '',
    min: 180,
    max: 620,
    step: 10,
    hint: 'Higher values snap faster (SpringForce.STIFFNESS_LOW = 200).',
  },
  {
    key: 'springDampingRatio',
    label: 'Spring Damping Ratio',
    unit: '',
    min: 0.55,
    max: 0.95,
    step: 0.01,
    hint: 'Lower values add gentle overshoot bounce (0.78 recommended).',
  },
];

export function CalibrationPanel({
  state,
  dispatch,
  onInspectConfigCode,
}: CalibrationPanelProps) {
  const [appName, setAppName] = useState('Telegram');
  const [sender, setSender] = useState('MIUI Beta Group');
  const [body, setBody] = useState('Overlay aligned cleanly over the 11i centered punch-hole.');
  const [formErrors, setFormErrors] = useState<
    Partial<Record<'appName' | 'sender' | 'body', string>>
  >({});

  const { config } = state;

  const handleDispatchNotification = (e: FormEvent) => {
    e.preventDefault();
    const validation = validateNotificationInput({ appName, sender, body });
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }
    setFormErrors({});
    dispatch({
      type: 'PUSH_NOTIFICATION',
      payload: {
        packageName: `com.${appName.trim().toLowerCase().replace(/[^a-z0-9]/g, '')}.android`,
        appName: appName.trim(),
        sender: sender.trim(),
        body: body.trim(),
        category: 'message',
      },
    });
  };

  return (
    <div className="space-y-6">
      {/* Hardware Reference Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              Xiaomi 11i Cutout &amp; Spring Calibration
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Every slider immediately updates the simulator and writes exact constants into{' '}
              <code className="text-xs font-mono text-slate-800">IslandConfig.kt</code>.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onInspectConfigCode}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <span>View IslandConfig.kt</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'RESET_CONFIG' })}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Defaults</span>
            </button>
          </div>
        </div>

        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 text-sm">
          <div>
            <dt className="text-xs text-slate-500">Target Device</dt>
            <dd className="font-medium text-slate-900 mt-0.5">
              {XIAOMI_11I_SPECS.model} ({XIAOMI_11I_SPECS.codename})
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">AMOLED Resolution</dt>
            <dd className="font-mono text-slate-900 tabular-nums mt-0.5">
              {XIAOMI_11I_SPECS.resolutionPx} px
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Density / Status Bar</dt>
            <dd className="font-mono text-slate-900 tabular-nums mt-0.5">
              {XIAOMI_11I_SPECS.densityDpi} dpi · ~{XIAOMI_11I_SPECS.statusBarHeightDp}dp
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Camera Cutout</dt>
            <dd className="font-medium text-slate-900 mt-0.5">
              {XIAOMI_11I_SPECS.cutoutPosition}
            </dd>
          </div>
        </dl>
      </section>

      {/* Sliders Grid */}
      <section
        aria-label="Geometry and spring physics sliders"
        className="bg-white border border-slate-200 rounded-xl p-5"
      >
        <h2 className="text-sm font-semibold text-slate-900 mb-4">
          WindowManager Dimensions &amp; SpringAnimation Tuning
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
          {SLIDER_SPECS.map((spec) => {
            const value = config[spec.key];
            const inputId = `slider-${spec.key}`;
            return (
              <div key={spec.key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor={inputId} className="text-xs font-medium text-slate-800">
                    {spec.label}
                  </label>
                  <span className="text-xs font-mono font-semibold text-slate-900 tabular-nums">
                    {spec.key === 'springDampingRatio' ? value.toFixed(2) : value}
                    {spec.unit}
                  </span>
                </div>
                <input
                  id={inputId}
                  type="range"
                  min={spec.min}
                  max={spec.max}
                  step={spec.step}
                  value={value}
                  onChange={(e) =>
                    dispatch({
                      type: 'UPDATE_CONFIG',
                      patch: { [spec.key]: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-slate-900 cursor-pointer"
                />
                <p className="text-[11px] text-slate-500 leading-snug">{spec.hint}</p>
              </div>
            );
          })}
        </div>

        {/* Live Synced Kotlin Snippet */}
        <div className="mt-6 pt-5 border-t border-slate-100">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-medium text-slate-700">
              Live Synced Kotlin Output (IslandConfig.kt)
            </span>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              y = {Math.round(config.cutoutOffsetYDp * XIAOMI_11I_SPECS.densityScale)}px @ 395dpi
            </span>
          </div>
          <pre
            data-testid="live-kotlin-config"
            className="bg-slate-950 text-slate-200 rounded-lg p-4 text-xs font-mono overflow-x-auto leading-relaxed"
          >
            <code>{`object IslandConfig {
    const val CUTOUT_OFFSET_Y_DP = ${config.cutoutOffsetYDp}
    const val IDLE_WIDTH_DP = ${config.idleWidthDp}
    const val COMPACT_WIDTH_DP = ${config.compactWidthDp}
    const val COLLAPSED_HEIGHT_DP = ${config.collapsedHeightDp}
    const val EXPANDED_WIDTH_DP = ${config.expandedWidthDp}
    const val EXPANDED_HEIGHT_DP = ${config.expandedHeightDp}
    const val SPRING_STIFFNESS = ${config.springStiffness.toFixed(1)}f
    const val SPRING_DAMPING_RATIO = ${config.springDampingRatio.toFixed(2)}f
}`}</code>
          </pre>
        </div>
      </section>

      {/* Custom Notification Payload Tester */}
      <section
        aria-label="Test custom notification in simulator"
        className="bg-white border border-slate-200 rounded-xl p-5"
      >
        <h2 className="text-sm font-semibold text-slate-900">
          Test Custom NotificationListenerService Payload
        </h2>
        <p className="text-xs text-slate-500 mt-0.5 mb-4">
          Simulate an incoming <code className="font-mono">StatusBarNotification</code> and
          verify tap-to-expand and outside-touch collapse behavior.
        </p>

        <form onSubmit={handleDispatchNotification} noValidate className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="notif-app" className="block text-xs font-medium text-slate-700 mb-1">
                Source App Name
              </label>
              <input
                id="notif-app"
                type="text"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              {formErrors.appName && (
                <p role="alert" className="text-xs text-red-600 mt-1">
                  {formErrors.appName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="notif-sender"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Sender / Title
              </label>
              <input
                id="notif-sender"
                type="text"
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
              {formErrors.sender && (
                <p role="alert" className="text-xs text-red-600 mt-1">
                  {formErrors.sender}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="notif-body" className="block text-xs font-medium text-slate-700 mb-1">
              Message Preview
            </label>
            <input
              id="notif-body"
              type="text"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
            {formErrors.body && (
              <p role="alert" className="text-xs text-red-600 mt-1">
                {formErrors.body}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Dispatch to Simulator</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
