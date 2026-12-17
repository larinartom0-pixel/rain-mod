import { useState } from 'react';
import { Check, Copy, GitBranch, Package, Rocket, Terminal } from 'lucide-react';
import { BuilderConfig, RainWorldMod } from '../types/mod';

interface GitHubBuilderWorkspaceProps {
  mod: RainWorldMod;
  onUpdateBuilderConfig: (patch: Partial<BuilderConfig>) => void;
  onBumpVersion: (bumpType: 'patch' | 'minor' | 'major', summary: string) => void;
}

function nextVersionPreview(current: string, type: 'patch' | 'minor' | 'major'): string {
  const parts = current.split('.').map((n) => parseInt(n, 10) || 0);
  const [maj = 1, min = 0, pat = 0] = parts;
  if (type === 'major') return `${maj + 1}.0.0`;
  if (type === 'minor') return `${maj}.${min + 1}.0`;
  return `${maj}.${min}.${pat + 1}`;
}

export function GitHubBuilderWorkspace({
  mod,
  onUpdateBuilderConfig,
  onBumpVersion,
}: GitHubBuilderWorkspaceProps) {
  const [releaseSummary, setReleaseSummary] = useState('');
  const [copiedWorkflow, setCopiedWorkflow] = useState(false);
  const [copiedCommands, setCopiedCommands] = useState(false);
  const [copiedBat, setCopiedBat] = useState(false);

  const workflowFile = mod.files.find((f) => f.path === '.github/workflows/release.yml');
  const batFile = mod.files.find((f) => f.path === 'build_mod.bat');
  const gitCommands = `git add .\ngit commit -m "Release v${mod.version}"\ngit tag v${mod.version}\ngit push origin main --tags`;

  const handleCopy = async (text: string, which: 'workflow' | 'commands' | 'bat') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'workflow') {
        setCopiedWorkflow(true);
        setTimeout(() => setCopiedWorkflow(false), 1600);
      } else if (which === 'bat') {
        setCopiedBat(true);
        setTimeout(() => setCopiedBat(false), 1600);
      } else {
        setCopiedCommands(true);
        setTimeout(() => setCopiedCommands(false), 1600);
      }
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleReleaseBump = (type: 'patch' | 'minor' | 'major') => {
    const note =
      releaseSummary.trim() ||
      `Автоматичний реліз версії ${nextVersionPreview(mod.version, type)} через GitHub Actions.`;
    onBumpVersion(type, note);
    setReleaseSummary('');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0F14] p-6 lg:p-8">
      <div className="max-w-5xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <h2 className="text-xl font-bold text-slate-100">
              Локальна збірка на ПК (build_mod.bat) та Релізи
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Завантаж архів через кнопку вгорі, закинь 5 ігрових DLL у папку refs\ (або батник сам знайде Steam-папку Rain World) та запусти build_mod.bat.
            </p>
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            Поточна версія: <span className="text-cyan-400 font-semibold">v{mod.version}</span>
          </div>
        </div>

        {/* Config + Version Bump Split */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Builder Settings */}
          <div className="rounded-lg border border-slate-800 bg-[#111720] p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Package className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              <span>Налаштування збірки (.csproj + Workflow)</span>
            </div>

            <div>
              <label htmlFor="repo-slug" className="block text-xs font-medium text-slate-300 mb-1.5">
                GitHub Репозиторій
              </label>
              <input
                id="repo-slug"
                type="text"
                value={mod.builderConfig.repoSlug}
                onChange={(e) => onUpdateBuilderConfig({ repoSlug: e.target.value })}
                placeholder="username/my-rainworld-mod"
                className="w-full px-3 py-2 text-xs font-mono bg-[#0B0F14] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-300 mb-1.5">
                Джерело BepInEx та DLL-файлів Rain World
              </span>
              <div className="grid grid-cols-2 gap-2 p-1 bg-[#0B0F14] border border-slate-800 rounded-md">
                <button
                  type="button"
                  onClick={() => onUpdateBuilderConfig({ refMode: 'nuget' })}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                    mod.builderConfig.refMode === 'nuget'
                      ? 'bg-cyan-400 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  NuGet BepInEx + refs/
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateBuilderConfig({ refMode: 'local-refs' })}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
                    mod.builderConfig.refMode === 'local-refs'
                      ? 'bg-cyan-400 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Усі DLL з refs/
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                {mod.builderConfig.refMode === 'nuget'
                  ? 'BepInEx.BaseLib качається з nuget.bepinex.dev, а ігрові DLL (PUBLIC-Assembly-CSharp.dll, HOOKS-Assembly-CSharp.dll, UnityEngine*.dll) беруться з папки refs/ або секрету RAINWORLD_REFS_URL.'
                  : 'Усі DLL включно з BepInEx.dll беруться з папки refs/ у корені репозиторію.'}
              </p>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mod.builderConfig.includePdb}
                  onChange={(e) => onUpdateBuilderConfig({ includePdb: e.target.checked })}
                  className="rounded border-slate-700 bg-[#0B0F14] text-cyan-400 focus:ring-cyan-500"
                />
                <span>Додавати символи налагодження (.pdb) для точних логів</span>
              </label>
            </div>
          </div>

          {/* Version Bump */}
          <div className="rounded-lg border border-slate-800 bg-[#111720] p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                <Rocket className="w-4 h-4 text-cyan-400" aria-hidden="true" />
                <span>Підготувати нову версію релізу</span>
              </div>

              <div>
                <label htmlFor="release-note" className="block text-xs font-medium text-slate-300 mb-1.5">
                  Що нового в цьому оновленні
                </label>
                <textarea
                  id="release-note"
                  rows={3}
                  value={releaseSummary}
                  onChange={(e) => setReleaseSummary(e.target.value)}
                  placeholder="Наприклад: Виправлено баланс стрибка та додано новий спрайт..."
                  className="w-full px-3 py-2 text-xs bg-[#0B0F14] border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 resize-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs text-slate-400">
                Оновити версію у modinfo.json, .csproj та Plugin.cs:
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleReleaseBump('patch')}
                  className="px-3 py-2 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors font-mono tabular-nums"
                >
                  Patch → {nextVersionPreview(mod.version, 'patch')}
                </button>
                <button
                  type="button"
                  onClick={() => handleReleaseBump('minor')}
                  className="px-3 py-2 text-xs font-medium text-slate-100 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors font-mono tabular-nums"
                >
                  Minor → {nextVersionPreview(mod.version, 'minor')}
                </button>
                <button
                  type="button"
                  onClick={() => handleReleaseBump('major')}
                  className="px-3 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md transition-colors font-mono tabular-nums"
                >
                  Major → {nextVersionPreview(mod.version, 'major')}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Local Windows Builder (.bat) */}
        <div className="rounded-lg border border-slate-800 bg-[#111720] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Terminal className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              <span>Локальний білдер build_mod.bat (Windows)</span>
            </div>
            {batFile && (
              <button
                type="button"
                onClick={() => handleCopy(batFile.content, 'bat')}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md whitespace-nowrap"
              >
                {copiedBat ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Скопійовано</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Копіювати build_mod.bat</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="p-5 space-y-3 text-xs text-slate-300 border-b border-slate-800">
            <p>
              <strong className="text-slate-100">Крок 1:</strong> Натисни <span className="text-cyan-300 font-medium">Завантажити .zip</span> вгорі та розпакуй архів у будь-яку папку на ПК.
            </p>
            <p>
              <strong className="text-slate-100">Крок 2:</strong> Закинь ці 5 файлів у папку <span className="font-mono text-cyan-300">refs\</span> (поруч із <span className="font-mono">build_mod.bat</span>) або залиш порожньою, якщо Rain World у Steam — батник скопіює сам:
            </p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[11px] text-slate-300 bg-[#0B0F14] p-3 rounded border border-slate-800">
              <li>PUBLIC-Assembly-CSharp.dll <span className="text-slate-500">(BepInEx\utils\)</span></li>
              <li>HOOKS-Assembly-CSharp.dll <span className="text-slate-500">(BepInEx\plugins\)</span></li>
              <li>UnityEngine.dll <span className="text-slate-500">(RainWorld_Data\Managed\)</span></li>
              <li>UnityEngine.CoreModule.dll <span className="text-slate-500">(RainWorld_Data\Managed\)</span></li>
              <li>UnityEngine.JSONSerializeModule.dll <span className="text-slate-500">(Managed\)</span></li>
              <li>BepInEx.dll <span className="text-slate-500">(опціонально з BepInEx\core\)</span></li>
            </ul>
            <p>
              <strong className="text-slate-100">Крок 3:</strong> Запусти <span className="font-mono text-cyan-300">build_mod.bat</span> — він збере <span className="font-mono">build_output\{mod.modId}\</span> і сам встановить мод у гру, якщо знайде папку Rain World.
            </p>
          </div>

          {batFile && (
            <pre className="p-4 bg-[#0B0F14] font-mono text-xs text-slate-300 overflow-x-auto max-h-64 leading-6">
              {batFile.content}
            </pre>
          )}
        </div>

        {/* Git Commands */}
        <div className="rounded-lg border border-slate-800 bg-[#111720] p-5 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <GitBranch className="w-4 h-4 text-cyan-400" aria-hidden="true" />
              <span>Команди запуску білду на GitHub</span>
            </div>
            <button
              type="button"
              onClick={() => handleCopy(gitCommands, 'commands')}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md whitespace-nowrap"
            >
              {copiedCommands ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Скопійовано</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Копіювати команди</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-3.5 rounded-md bg-[#0B0F14] border border-slate-800 font-mono text-xs text-cyan-300 overflow-x-auto leading-6">
            {gitCommands}
          </pre>
        </div>

        {/* Workflow YAML Preview */}
        {workflowFile && (
          <div className="rounded-lg border border-slate-800 bg-[#111720] overflow-hidden">
            <div className="px-5 py-3 border-b border-slate-800 flex items-center justify-between gap-4">
              <span className="font-mono text-xs font-medium text-slate-200">
                {workflowFile.path}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(workflowFile.content, 'workflow')}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md whitespace-nowrap"
              >
                {copiedWorkflow ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Скопійовано</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Копіювати YAML</span>
                  </>
                )}
              </button>
            </div>
            <pre className="p-4 bg-[#0B0F14] font-mono text-xs text-slate-300 overflow-x-auto leading-6">
              {workflowFile.content}
            </pre>
          </div>
        )}

        {/* Release History Table */}
        <div className="rounded-lg border border-slate-800 bg-[#111720] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800">
            <h3 className="text-sm font-semibold text-slate-100">Історія версій мода</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-xs text-slate-400">
                  <th className="py-2.5 px-5 font-medium">Версія</th>
                  <th className="py-2.5 px-4 font-medium">Git Тег</th>
                  <th className="py-2.5 px-4 font-medium">Дата</th>
                  <th className="py-2.5 px-4 font-medium">Опис змін</th>
                  <th className="py-2.5 px-5 font-medium text-right">Стан</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {mod.releases.map((rel) => (
                  <tr key={rel.id} className="hover:bg-slate-800/30">
                    <td className="py-3 px-5 font-mono font-medium text-slate-100 tabular-nums">
                      {rel.version}
                    </td>
                    <td className="py-3 px-4 font-mono text-cyan-400">{rel.tag}</td>
                    <td className="py-3 px-4 font-mono text-slate-400 tabular-nums">
                      {rel.date}
                    </td>
                    <td className="py-3 px-4 text-slate-300">{rel.summary}</td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      <span
                        className={
                          rel.status === 'released'
                            ? 'text-emerald-400'
                            : rel.status === 'ready'
                            ? 'text-cyan-400'
                            : 'text-amber-400'
                        }
                      >
                        {rel.status === 'released'
                          ? 'Опубліковано'
                          : rel.status === 'ready'
                          ? 'Готово до білду'
                          : 'На перевірці'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
