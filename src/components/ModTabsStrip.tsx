import { RainWorldMod, WorkspaceSection } from '../types/mod';

interface ModTabsStripProps {
  mods: RainWorldMod[];
  activeMod: RainWorldMod;
  activeSection: WorkspaceSection;
  onSelectMod: (id: string) => void;
  onSelectSection: (section: WorkspaceSection) => void;
}

const SECTION_LINKS: { id: WorkspaceSection; label: string }[] = [
  { id: 'code', label: 'Файли та код' },
  { id: 'sprites', label: 'Спрайти' },
  { id: 'builder', label: 'GitHub Білдер' },
  { id: 'testing', label: 'Перевірка' },
];

export function ModTabsStrip({
  mods,
  activeMod,
  activeSection,
  onSelectMod,
  onSelectSection,
}: ModTabsStripProps) {
  return (
    <div className="border-b border-slate-800 bg-[#111720]/70 shrink-0">
      <div className="px-4 sm:px-6 flex items-center justify-between gap-4 border-b border-slate-800/80 overflow-x-auto">
        <div className="flex items-center gap-1 py-2 overflow-x-auto">
          {mods.map((mod) => {
            const active = mod.id === activeMod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => onSelectMod(mod.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                  active
                    ? 'bg-[#161E29] text-slate-100 border border-slate-700'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <span className="max-w-[180px] truncate">{mod.name}</span>
                <span className="font-mono text-[11px] text-cyan-400 tabular-nums">
                  {mod.version}
                </span>
              </button>
            );
          })}
        </div>

        <div className="hidden xl:flex items-center gap-2 text-xs text-slate-400 whitespace-nowrap shrink-0">
          <span className="font-mono text-slate-300">{activeMod.modId}</span>
          <span aria-hidden="true">·</span>
          <span>{activeMod.targetGameVersion}</span>
          <span aria-hidden="true">·</span>
          <span>Оновлено {activeMod.updatedAt}</span>
        </div>
      </div>

      {/* Mobile section switcher */}
      <div className="flex md:hidden items-center gap-1 px-4 py-2 overflow-x-auto">
        {SECTION_LINKS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
