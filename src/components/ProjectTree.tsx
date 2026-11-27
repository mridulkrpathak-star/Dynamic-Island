import { useState } from 'react';
import { FileCode2, FileText, FolderOpen, Search, X } from 'lucide-react';
import type { AndroidProjectFile } from '../utils/kotlinProject';

interface ProjectTreeProps {
  files: AndroidProjectFile[];
  selectedFileId: string;
  onSelectFile: (fileId: string) => void;
}

const GROUP_ORDER: { key: string; label: string }[] = [
  { key: 'app/src/main', label: 'app/src/main' },
  { key: 'service', label: 'java/.../service' },
  { key: 'ui', label: 'java/.../ui' },
  { key: 'data', label: 'java/.../data' },
  { key: 'util', label: 'java/.../util' },
  { key: 'app/src/main/java/com/island/xiaomi11i', label: 'java/com/island/xiaomi11i' },
  { key: 'res/layout', label: 'res/layout' },
  { key: 'res/values', label: 'res/values' },
  { key: 'app', label: 'Gradle (app)' },
  { key: 'root', label: 'Gradle (root)' },
];

export function ProjectTree({
  files,
  selectedFileId,
  onSelectFile,
}: ProjectTreeProps) {
  const [query, setQuery] = useState('');

  const normalized = query.trim().toLowerCase();
  const filteredFiles = normalized
    ? files.filter(
        (file) =>
          file.name.toLowerCase().includes(normalized) ||
          file.path.toLowerCase().includes(normalized) ||
          file.keyApis.some((api) => api.toLowerCase().includes(normalized))
      )
    : files;

  return (
    <aside
      aria-label="Android Studio project structure"
      className="bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden"
    >
      <div className="px-4 py-3.5 border-b border-slate-200">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <h2 className="text-sm font-semibold text-slate-900">Project Structure</h2>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {filteredFiles.length} files
          </span>
        </div>

        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="project-file-search" className="sr-only">
            Filter project files
          </label>
          <input
            id="project-file-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter files or APIs..."
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:bg-white transition-colors"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear file filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-0.5"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <div className="p-2 overflow-y-auto max-h-[600px] lg:max-h-[670px] code-scroll space-y-3">
        {filteredFiles.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs text-slate-600 mb-2">No matching files found.</p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs font-medium text-slate-900 underline underline-offset-2 hover:text-slate-700"
            >
              Reset filter
            </button>
          </div>
        ) : (
          GROUP_ORDER.map((group) => {
            const groupFiles = filteredFiles.filter((f) => f.folder === group.key);
            if (groupFiles.length === 0) return null;

            return (
              <div key={group.key}>
                <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium text-slate-500 font-mono">
                  <FolderOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">{group.label}</span>
                </div>
                <ul className="space-y-0.5 mt-0.5">
                  {groupFiles.map((file) => {
                    const isSelected = file.id === selectedFileId;
                    return (
                      <li key={file.id}>
                        <button
                          type="button"
                          onClick={() => onSelectFile(file.id)}
                          aria-current={isSelected ? 'true' : undefined}
                          className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 ${
                            isSelected
                              ? 'bg-slate-900 text-white font-medium'
                              : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                          }`}
                        >
                          {file.language === 'xml' ? (
                            <FileText
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isSelected ? 'text-amber-300' : 'text-amber-600'
                              }`}
                              aria-hidden="true"
                            />
                          ) : (
                            <FileCode2
                              className={`w-3.5 h-3.5 shrink-0 ${
                                isSelected ? 'text-sky-300' : 'text-sky-600'
                              }`}
                              aria-hidden="true"
                            />
                          )}
                          <span className="truncate flex-1 font-mono">{file.name}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
