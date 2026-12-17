import { useState } from 'react';
import { CheckSquare, Plus, Square, Trash2 } from 'lucide-react';
import { RainWorldMod } from '../types/mod';

interface TestingWorkspaceProps {
  mod: RainWorldMod;
  onToggleTestItem: (itemId: string) => void;
  onAddTestItem: (label: string) => void;
  onDeleteTestItem: (itemId: string) => void;
  onUpdateTestLog: (log: string) => void;
}

export function TestingWorkspace({
  mod,
  onToggleTestItem,
  onAddTestItem,
  onDeleteTestItem,
  onUpdateTestLog,
}: TestingWorkspaceProps) {
  const [newItemLabel, setNewItemLabel] = useState('');

  const completedCount = mod.testChecklist.filter((t) => t.checked).length;
  const totalCount = mod.testChecklist.length;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemLabel.trim()) return;
    onAddTestItem(newItemLabel.trim());
    setNewItemLabel('');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0F14] p-6 lg:p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <h2 className="text-xl font-bold text-slate-100">
              Перевірка та тестування в грі
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Список перевірок для тестування зібраного мода у Rain World перед фінальним релізом.
            </p>
          </div>
          <div className="text-xs font-mono text-slate-300 tabular-nums">
            Виконано {completedCount} з {totalCount}
          </div>
        </div>

        {/* Checklist */}
        <div className="rounded-lg border border-slate-800 bg-[#111720] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-4">
            <h3 className="text-sm font-semibold text-slate-100">Чекліст перевірки</h3>
            <span className="text-xs text-slate-400 font-mono">{mod.modId}</span>
          </div>

          <ul className="divide-y divide-slate-800/70">
            {mod.testChecklist.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-800/30 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onToggleTestItem(item.id)}
                  className="flex-1 flex items-center gap-3 text-left min-w-0"
                >
                  {item.checked ? (
                    <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                  )}
                  <span
                    className={`text-sm ${
                      item.checked ? 'text-slate-400 line-through' : 'text-slate-200'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteTestItem(item.id)}
                  aria-label={`Видалити пункт ${item.label}`}
                  className="p-1.5 text-slate-500 hover:text-red-400 rounded transition-colors shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>

          <form
            onSubmit={handleAdd}
            className="p-4 border-t border-slate-800 bg-[#0F141C] flex items-center gap-2"
          >
            <input
              type="text"
              value={newItemLabel}
              onChange={(e) => setNewItemLabel(e.target.value)}
              placeholder="Додати новий пункт перевірки (напр., перевірити звук стрибка)..."
              aria-label="Новий пункт перевірки"
              className="flex-1 px-3 py-2 text-xs bg-[#0B0F14] border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Додати</span>
            </button>
          </form>
        </div>

        {/* Test Notes / Log */}
        <div className="rounded-lg border border-slate-800 bg-[#111720] p-5 space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Нотатки тестування та фрагменти LogOutput.log
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Записуй сюди, що перевірив у грі або які помилки трапились — це допоможе швидко їх пофіксити.
            </p>
          </div>
          <textarea
            rows={7}
            value={mod.testLog}
            onChange={(e) => onUpdateTestLog(e.target.value)}
            placeholder="Опишіть результати тестування в грі..."
            aria-label="Журнал тестування"
            className="w-full p-3.5 font-mono text-xs leading-6 bg-[#0B0F14] border border-slate-700 rounded-md text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 resize-y"
          />
        </div>
      </div>
    </div>
  );
}
