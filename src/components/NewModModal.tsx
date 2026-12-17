import { useState } from 'react';
import { X } from 'lucide-react';
import { ModTemplateType } from '../types/mod';

interface NewModModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (payload: {
    name: string;
    author: string;
    description: string;
    template: ModTemplateType;
  }) => void;
}

export function NewModModal({ isOpen, onClose, onCreate }: NewModModalProps) {
  const [name, setName] = useState('');
  const [author, setAuthor] = useState('RainForge Team');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState<ModTemplateType>('bepinex');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate({
      name: name.trim(),
      author: author.trim() || 'RainForge Team',
      description:
        description.trim() || 'Новий проєкт мода для Rain World, створений у RainForge Studio.',
      template,
    });
    setName('');
    setDescription('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-mod-modal-title"
    >
      <div className="w-full max-w-lg rounded-lg border border-slate-800 bg-[#111720] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <h2 id="new-mod-modal-title" className="text-base font-semibold text-slate-100">
            Створити новий мод
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити вікно"
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="mod-name" className="block text-xs font-medium text-slate-300 mb-1.5">
              Назва мода
            </label>
            <input
              id="mod-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Наприклад: Storm Lantern"
              className="w-full px-3 py-2 text-sm bg-[#0B0F14] border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="mod-author" className="block text-xs font-medium text-slate-300 mb-1.5">
                Автор
              </label>
              <input
                id="mod-author"
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#0B0F14] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label htmlFor="mod-template" className="block text-xs font-medium text-slate-300 mb-1.5">
                Шаблон
              </label>
              <select
                id="mod-template"
                value={template}
                onChange={(e) => setTemplate(e.target.value as ModTemplateType)}
                className="w-full px-3 py-2 text-sm bg-[#0B0F14] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-cyan-500"
              >
                <option value="bepinex">BepInEx C# Плагін</option>
                <option value="slugbase">SlugBase Слізнекіт + C#</option>
                <option value="blank">Порожній шаблон</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="mod-desc" className="block text-xs font-medium text-slate-300 mb-1.5">
              Короткий опис для modinfo.json
            </label>
            <textarea
              id="mod-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Що робить цей мод у грі..."
              className="w-full px-3 py-2 text-sm bg-[#0B0F14] border border-slate-700 rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 resize-none"
            />
          </div>

          <p className="text-xs text-slate-400">
            Існуючі моди у студії залишаться недоторканими — новий мод додасться окремою вкладкою разом із .csproj та GitHub Actions білдером.
          </p>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-300 hover:text-slate-100 bg-slate-800 hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
            >
              Скасувати
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md transition-colors whitespace-nowrap"
            >
              Створити мод
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
