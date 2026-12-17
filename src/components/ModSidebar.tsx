import { Copy, FolderGit2, Plus, Search, Trash2 } from 'lucide-react';
import { RainWorldMod } from '../types/mod';

interface ModSidebarProps {
  mods: RainWorldMod[];
  activeModId: string;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSelectMod: (id: string) => void;
  onOpenNewModModal: () => void;
  onDuplicateMod: (id: string) => void;
  onDeleteMod: (id: string) => void;
}

const TEMPLATE_LABELS: Record<RainWorldMod['template'], string> = {
  bepinex: 'BepInEx',
  slugbase: 'SlugBase',
  blank: 'Базовий',
};

export function ModSidebar({
  mods,
  activeModId,
  searchQuery,
  onSearchChange,
  onSelectMod,
  onOpenNewModModal,
  onDuplicateMod,
  onDeleteMod,
}: ModSidebarProps) {
  const filteredMods = mods.filter((mod) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      mod.name.toLowerCase().includes(q) ||
      mod.modId.toLowerCase().includes(q) ||
      mod.template.toLowerCase().includes(q)
    );
  });

  return (
    <aside className="w-full lg:w-[270px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 bg-[#111720] flex flex-col">
      <div className="p-4 border-b border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">Проєкти модів</h2>
          <button
            type="button"
            onClick={onOpenNewModModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-cyan-300 bg-slate-800/80 hover:bg-slate-800 border border-slate-700 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Новий мод</span>
          </button>
        </div>

        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Пошук мода..."
            aria-label="Пошук мода"
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#0B0F14] border border-slate-800 rounded-md text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filteredMods.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-xs text-slate-400">
              {mods.length === 0
                ? 'Список модів порожній.'
                : 'Моди за запитом не знайдені.'}
            </p>
          </div>
        ) : (
          filteredMods.map((mod) => {
            const isActive = mod.id === activeModId;
            return (
              <div
                key={mod.id}
                className={`group rounded-md border transition-colors ${
                  isActive
                    ? 'bg-[#161E29] border-cyan-500/50'
                    : 'bg-transparent border-transparent hover:bg-slate-800/40'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectMod(mod.id)}
                  className="w-full text-left px-3 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded-md"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-medium truncate ${
                        isActive ? 'text-slate-100' : 'text-slate-300'
                      }`}
                    >
                      {mod.name}
                    </span>
                    <span className="font-mono text-xs text-cyan-400 shrink-0 tabular-nums">
                      v{mod.version}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-400 truncate">
                    <span>{TEMPLATE_LABELS[mod.template]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{mod.files.length} файлів</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{mod.sprites.length} спр.</span>
                  </div>
                </button>

                <div className="px-3 pb-2 flex items-center justify-between gap-2 border-t border-slate-800/60 pt-1.5">
                  <span className="font-mono text-[11px] text-slate-500 truncate">
                    {mod.modId}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onDuplicateMod(mod.id)}
                      title="Зробити копію мода"
                      aria-label={`Зробити копію ${mod.name}`}
                      className="p-1 text-slate-400 hover:text-slate-100 rounded hover:bg-slate-700/60 transition-colors"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteMod(mod.id)}
                      title="Видалити мод"
                      aria-label={`Видалити ${mod.name}`}
                      className="p-1 text-slate-400 hover:text-red-400 rounded hover:bg-slate-700/60 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="p-4 border-t border-slate-800 text-xs text-slate-400 flex items-center gap-2">
        <FolderGit2 className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
        <span className="truncate">Усі створені моди зберігаються локально без перезапису.</span>
      </div>
    </aside>
  );
}
