import { Download } from 'lucide-react';
import { WorkspaceSection } from '../types/mod';

interface TopBarProps {
  activeSection: WorkspaceSection;
  onSelectSection: (section: WorkspaceSection) => void;
  onDownloadZip: () => void;
  isExporting: boolean;
  hasActiveMod: boolean;
}

const NAV_ITEMS: { id: WorkspaceSection; label: string }[] = [
  { id: 'code', label: 'Файли та код' },
  { id: 'sprites', label: 'Спрайти' },
  { id: 'builder', label: 'GitHub Білдер' },
  { id: 'testing', label: 'Перевірка' },
];

export function TopBar({
  activeSection,
  onSelectSection,
  onDownloadZip,
  isExporting,
  hasActiveMod,
}: TopBarProps) {
  return (
    <header className="flex items-center justify-between gap-8 px-6 h-14 border-b border-slate-800 bg-[#0B0F14] shrink-0">
      <span className="font-display text-base font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0">
        RainForge Studio
      </span>

      <nav className="hidden md:flex items-center gap-6 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={!hasActiveMod}
              onClick={() => onSelectSection(item.id)}
              className={`relative py-4 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 rounded-sm disabled:opacity-40 disabled:cursor-not-allowed ${
                isActive && hasActiveMod
                  ? 'text-cyan-300'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {item.label}
              {isActive && hasActiveMod && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 bg-cyan-400" />
              )}
            </button>
          );
        })}
      </nav>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onDownloadZip}
          disabled={isExporting || !hasActiveMod}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 rounded-md hover:bg-cyan-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isExporting ? 'Пакування...' : 'Завантажити .zip'}</span>
        </button>
      </div>
    </header>
  );
}
