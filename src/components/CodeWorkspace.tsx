import { useEffect, useState } from 'react';
import { Check, Copy, FileCode2, FileJson, FilePlus2, FileText, Pencil, Save, Trash2 } from 'lucide-react';
import { FileGroup, FileLanguage, ModFile, RainWorldMod } from '../types/mod';

interface CodeWorkspaceProps {
  mod: RainWorldMod;
  onUpdateFile: (fileId: string, newContent: string) => void;
  onAddFile: (file: Omit<ModFile, 'id' | 'updatedAt'>) => void;
  onDeleteFile: (fileId: string) => void;
}

const GROUP_LABELS: Record<FileGroup, string> = {
  code: 'C# Код',
  config: 'Конфігурація та проєкт',
  github: 'Білдер та скрипти',
};

function getFileIcon(language: FileLanguage) {
  switch (language) {
    case 'csharp':
      return <FileCode2 className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />;
    case 'json':
      return <FileJson className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />;
    default:
      return <FileText className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />;
  }
}

function inferLanguage(path: string): FileLanguage {
  if (path.endsWith('.cs')) return 'csharp';
  if (path.endsWith('.json')) return 'json';
  if (path.endsWith('.csproj') || path.endsWith('.xml')) return 'xml';
  if (path.endsWith('.yml') || path.endsWith('.yaml')) return 'yaml';
  if (path.endsWith('.bat') || path.endsWith('.cmd')) return 'batch';
  return 'markdown';
}

function inferGroup(path: string): FileGroup {
  if (path.startsWith('.github/') || path.endsWith('.bat')) return 'github';
  if (path.endsWith('.cs')) return 'code';
  return 'config';
}

export function CodeWorkspace({
  mod,
  onUpdateFile,
  onAddFile,
  onDeleteFile,
}: CodeWorkspaceProps) {
  const [selectedFileId, setSelectedFileId] = useState<string>(mod.files[0]?.id ?? '');
  const [isEditing, setIsEditing] = useState(false);
  const [draftContent, setDraftContent] = useState('');
  const [copied, setCopied] = useState(false);
  const [showNewFileForm, setShowNewFileForm] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');

  useEffect(() => {
    const exists = mod.files.some((f) => f.id === selectedFileId);
    if (!exists) {
      setSelectedFileId(mod.files[0]?.id ?? '');
      setIsEditing(false);
    }
  }, [mod.id, mod.files, selectedFileId]);

  const activeFile = mod.files.find((f) => f.id === selectedFileId) ?? mod.files[0];

  useEffect(() => {
    if (activeFile) {
      setDraftContent(activeFile.content);
      setIsEditing(false);
    }
  }, [activeFile?.id, activeFile?.content]);

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const handleSave = () => {
    if (!activeFile) return;
    onUpdateFile(activeFile.id, draftContent);
    setIsEditing(false);
  };

  const handleCreateFile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newFilePath.trim().replace(/^\/+/, '');
    if (!trimmed) return;
    const name = trimmed.split('/').pop() ?? trimmed;
    const language = inferLanguage(trimmed);
    const group = inferGroup(trimmed);
    const defaultBody =
      language === 'csharp'
        ? `namespace ${mod.name.replace(/[^a-zA-Z0-9]/g, '') || 'RainWorldMod'}\n{\n    public class ${name.replace('.cs', '')}\n    {\n    }\n}\n`
        : '';
    onAddFile({
      path: trimmed,
      name,
      language,
      group,
      content: defaultBody,
    });
    setNewFilePath('');
    setShowNewFileForm(false);
  };

  const groups: FileGroup[] = ['code', 'config', 'github'];
  const lines = (isEditing ? draftContent : activeFile?.content ?? '').split('\n');

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0">
      {/* File Tree */}
      <div className="w-full lg:w-[260px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 bg-[#0F141C] flex flex-col">
        <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-200">Файли проєкту</span>
          <button
            type="button"
            onClick={() => setShowNewFileForm((v) => !v)}
            className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Додати</span>
          </button>
        </div>

        {showNewFileForm && (
          <form onSubmit={handleCreateFile} className="p-3 border-b border-slate-800 bg-[#141B25] space-y-2">
            <input
              type="text"
              value={newFilePath}
              onChange={(e) => setNewFilePath(e.target.value)}
              placeholder="src/CustomHook.cs"
              aria-label="Шлях до нового файлу"
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#0B0F14] border border-slate-700 rounded text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewFileForm(false)}
                className="px-2.5 py-1 text-xs text-slate-400 hover:text-slate-200"
              >
                Скасувати
              </button>
              <button
                type="submit"
                className="px-2.5 py-1 text-xs font-medium bg-cyan-400 text-slate-950 rounded hover:bg-cyan-300"
              >
                Створити
              </button>
            </div>
          </form>
        )}

        <div className="flex-1 overflow-y-auto p-3 space-y-5">
          {groups.map((group) => {
            const groupFiles = mod.files.filter((f) => f.group === group);
            if (groupFiles.length === 0) return null;
            return (
              <div key={group}>
                <h3 className="px-2 mb-1.5 text-xs font-medium text-slate-400">
                  {GROUP_LABELS[group]}
                </h3>
                <ul className="space-y-0.5">
                  {groupFiles.map((file) => {
                    const selected = file.id === activeFile?.id;
                    return (
                      <li key={file.id} className="flex items-center gap-1 group">
                        <button
                          type="button"
                          onClick={() => setSelectedFileId(file.id)}
                          className={`flex-1 flex items-center gap-2 px-2 py-1.5 text-left rounded-md text-xs transition-colors truncate ${
                            selected
                              ? 'bg-[#161E29] text-slate-100 border border-slate-700/80'
                              : 'text-slate-300 hover:bg-slate-800/50 border border-transparent'
                          }`}
                        >
                          {getFileIcon(file.language)}
                          <span className="font-mono truncate">{file.path}</span>
                        </button>
                        {mod.files.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteFile(file.id)}
                            aria-label={`Видалити ${file.path}`}
                            className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-400 transition-opacity"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      {/* Code Viewer / Editor */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#0B0F14]">
        {activeFile ? (
          <>
            <div className="px-5 py-3 border-b border-slate-800 bg-[#111720]/50 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0">
                <span className="font-mono text-sm font-medium text-slate-100 truncate">
                  {activeFile.path}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums whitespace-nowrap">{lines.length} рядків</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">Змінено {activeFile.updatedAt}</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                      <span>Скопійовано</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Копіювати</span>
                    </>
                  )}
                </button>

                {isEditing ? (
                  <button
                    type="button"
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md transition-colors whitespace-nowrap"
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Зберегти</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors whitespace-nowrap"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Редагувати</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 overflow-auto">
              {isEditing ? (
                <textarea
                  value={draftContent}
                  onChange={(e) => setDraftContent(e.target.value)}
                  spellCheck={false}
                  aria-label={`Редактор коду ${activeFile.path}`}
                  className="w-full h-full min-h-[480px] p-5 font-mono text-[13px] leading-6 bg-[#0B0F14] text-slate-100 focus:outline-none resize-none"
                />
              ) : (
                <div className="p-4 font-mono text-[13px] leading-6">
                  <table className="w-full border-collapse">
                    <tbody>
                      {lines.map((line, idx) => (
                        <tr key={idx} className="hover:bg-slate-800/30">
                          <td className="select-none pr-4 text-right text-slate-600 w-10 align-top tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="text-slate-200 whitespace-pre align-top">
                            {line || ' '}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-400">
            Оберіть файл ліворуч або створіть новий, щоб переглянути код.
          </div>
        )}
      </div>
    </div>
  );
}
