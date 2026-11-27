import { useMemo, useReducer, useState } from 'react';
import { TopNav, type WorkspaceTab } from './components/TopNav';
import { ProjectTree } from './components/ProjectTree';
import { CodeViewer } from './components/CodeViewer';
import { XiaomiSimulator } from './components/XiaomiSimulator';
import { CalibrationPanel } from './components/CalibrationPanel';
import { MiuiPermissionsPanel } from './components/MiuiPermissionsPanel';
import { SetupGuidePanel } from './components/SetupGuidePanel';
import { createInitialSimulatorState, islandReducer } from './utils/islandState';
import { generateKotlinProjectFiles } from './utils/kotlinProject';
import { buildZipArchive } from './utils/zipBuilder';

export default function App() {
  const [state, dispatch] = useReducer(islandReducer, undefined, createInitialSimulatorState);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('codebase');
  const [selectedFileId, setSelectedFileId] = useState<string>('manifest');

  const projectFiles = useMemo(
    () => generateKotlinProjectFiles(state.config),
    [state.config]
  );

  const activeFile =
    projectFiles.find((file) => file.id === selectedFileId) ?? projectFiles[0];

  const handleOpenFileInCodebase = (fileId: string) => {
    setSelectedFileId(fileId);
    setActiveTab('codebase');
  };

  const handleDownloadZip = () => {
    const zipBytes = buildZipArchive(
      projectFiles.map((file) => ({
        path: `Xiaomi11iCutoutIsland/${file.path}`,
        content: file.content,
      }))
    );
    const blob = new Blob([zipBytes], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Xiaomi11i-DynamicIsland-Kotlin.zip';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onDownloadZip={handleDownloadZip}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'codebase' && (
          <div className="space-y-5">
            {/* Concise Workbench Context Row */}
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-950">
                  Xiaomi 11i Dynamic Island Kotlin Architecture
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Kotlin 2.0 · minSdk 26 / targetSdk 35 · WindowManager TYPE_APPLICATION_OVERLAY ·
                  NotificationListenerService · MIUI 14 &amp; HyperOS
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedFileId('manifest')}
                  className={`px-3 py-1.5 rounded-lg border transition-colors whitespace-nowrap ${
                    selectedFileId === 'manifest'
                      ? 'bg-slate-900 text-white border-slate-900 font-medium'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  AndroidManifest.xml
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFileId('overlay-service')}
                  className={`px-3 py-1.5 rounded-lg border transition-colors whitespace-nowrap ${
                    selectedFileId === 'overlay-service'
                      ? 'bg-slate-900 text-white border-slate-900 font-medium'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  IslandOverlayService.kt
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedFileId('notification-listener')}
                  className={`px-3 py-1.5 rounded-lg border transition-colors whitespace-nowrap ${
                    selectedFileId === 'notification-listener'
                      ? 'bg-slate-900 text-white border-slate-900 font-medium'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  IslandNotificationListener.kt
                </button>
              </div>
            </div>

            {/* 3-Column IDE + Live Xiaomi 11i Simulator */}
            <div className="grid grid-cols-1 lg:grid-cols-[268px_minmax(0,1fr)_372px] gap-5 items-start">
              <ProjectTree
                files={projectFiles}
                selectedFileId={activeFile.id}
                onSelectFile={setSelectedFileId}
              />

              <CodeViewer file={activeFile} />

              <div className="lg:sticky lg:top-20">
                <XiaomiSimulator
                  state={state}
                  dispatch={dispatch}
                  onOpenPermissions={() => setActiveTab('permissions')}
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'calibration' && (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_372px] gap-6 items-start">
            <CalibrationPanel
              state={state}
              dispatch={dispatch}
              onInspectConfigCode={() => handleOpenFileInCodebase('island-config')}
            />
            <div className="lg:sticky lg:top-20">
              <XiaomiSimulator
                state={state}
                dispatch={dispatch}
                onOpenPermissions={() => setActiveTab('permissions')}
              />
            </div>
          </div>
        )}

        {activeTab === 'permissions' && (
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_372px] gap-6 items-start">
            <MiuiPermissionsPanel
              state={state}
              dispatch={dispatch}
              onInspectHelperCode={() => handleOpenFileInCodebase('miui-helper')}
            />
            <div className="lg:sticky lg:top-20">
              <XiaomiSimulator
                state={state}
                dispatch={dispatch}
                onOpenPermissions={() => setActiveTab('permissions')}
              />
            </div>
          </div>
        )}

        {activeTab === 'setup' && (
          <SetupGuidePanel onOpenFile={handleOpenFileInCodebase} />
        )}
      </main>
    </div>
  );
}
