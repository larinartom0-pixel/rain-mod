import { useEffect, useRef, useState } from 'react';
import { Download, Grid, Image as ImageIcon, Paintbrush, Trash2, Upload } from 'lucide-react';
import { ModSprite, RainWorldMod } from '../types/mod';

interface SpritesWorkspaceProps {
  mod: RainWorldMod;
  onAddSprite: (sprite: Omit<ModSprite, 'id'>) => void;
  onDeleteSprite: (spriteId: string) => void;
}

const PALETTE_SWATCHES = [
  '#22D3EE',
  '#E2E8F0',
  '#84B87E',
  '#F59E0B',
  '#EF4444',
  '#0F172A',
  'transparent',
];

export function SpritesWorkspace({
  mod,
  onAddSprite,
  onDeleteSprite,
}: SpritesWorkspaceProps) {
  const [selectedId, setSelectedId] = useState<string>(mod.sprites[0]?.id ?? '');
  const [zoom, setZoom] = useState<1 | 2 | 4 | 8>(4);
  const [checkerboard, setCheckerboard] = useState(true);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const [showPixelPad, setShowPixelPad] = useState(false);
  const [spriteName, setSpriteName] = useState('custom_icon.png');
  const [activeColor, setActiveColor] = useState('#22D3EE');
  const [pixels, setPixels] = useState<string[]>(() => Array(16 * 16).fill('transparent'));
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const exists = mod.sprites.some((s) => s.id === selectedId);
    if (!exists) {
      setSelectedId(mod.sprites[0]?.id ?? '');
    }
  }, [mod.id, mod.sprites, selectedId]);

  const activeSprite = mod.sprites.find((s) => s.id === selectedId) ?? mod.sprites[0];

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new window.Image();
      img.onload = () => {
        onAddSprite({
          name: file.name,
          path: file.name === 'thumbnail.png' ? 'thumbnail.png' : `sprites/${file.name}`,
          width: img.naturalWidth || 64,
          height: img.naturalHeight || 64,
          kind: file.name === 'thumbnail.png' ? 'thumbnail' : 'icon',
          src: dataUrl,
          pixelArt: img.naturalWidth <= 128 && img.naturalHeight <= 128,
          notes: 'Завантажено користувачем у студії.',
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSavePixelSprite = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    pixels.forEach((color, index) => {
      if (color === 'transparent') return;
      const x = index % 16;
      const y = Math.floor(index / 16);
      ctx.fillStyle = color;
      ctx.fillRect(x * 4, y * 4, 4, 4);
    });

    const cleanName = spriteName.trim().endsWith('.png')
      ? spriteName.trim()
      : `${spriteName.trim() || 'custom_icon'}.png`;

    onAddSprite({
      name: cleanName,
      path: `sprites/${cleanName}`,
      width: 64,
      height: 64,
      kind: 'icon',
      src: canvas.toDataURL('image/png'),
      pixelArt: true,
      notes: 'Намальовано у піксельному редакторі RainForge.',
    });
    setShowPixelPad(false);
    setPixels(Array(16 * 16).fill('transparent'));
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-h-0">
      {/* Left: Sprite Gallery */}
      <div className="w-full lg:w-[340px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 bg-[#0F141C] flex flex-col">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Спрайти та текстури</h2>
            <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
              {mod.sprites.length} ресурсів у моді
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowPixelPad((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors whitespace-nowrap"
            >
              <Paintbrush className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Намалювати</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Додати PNG</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleUpload}
              className="hidden"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2 content-start">
          {mod.sprites.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              Поки немає спрайтів. Додайте PNG або намалюйте піксельну іконку.
            </div>
          ) : (
            mod.sprites.map((sprite) => {
              const selected = sprite.id === activeSprite?.id && !showPixelPad;
              const isBroken = brokenIds[sprite.id];
              return (
                <div
                  key={sprite.id}
                  className={`flex items-center gap-3 p-2.5 rounded-md border transition-colors ${
                    selected
                      ? 'bg-[#161E29] border-cyan-500/50'
                      : 'bg-[#111720] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowPixelPad(false);
                      setSelectedId(sprite.id);
                    }}
                    className="flex-1 flex items-center gap-3 text-left min-w-0"
                  >
                    <div className="w-14 h-14 rounded checkerboard-bg border border-slate-800 flex items-center justify-center overflow-hidden shrink-0">
                      {!isBroken && sprite.src ? (
                        <img
                          src={sprite.src}
                          alt={sprite.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenIds((prev) => ({ ...prev, [sprite.id]: true }))
                          }
                          className={`max-w-full max-h-full object-contain ${
                            sprite.pixelArt ? 'pixelated' : ''
                          }`}
                        />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-slate-500" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-100 truncate">
                        {sprite.name}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400 truncate mt-0.5">
                        {sprite.path}
                      </p>
                      <p className="font-mono text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {sprite.width} × {sprite.height} px
                      </p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSprite(sprite.id)}
                    aria-label={`Видалити спрайт ${sprite.name}`}
                    className="p-1.5 text-slate-500 hover:text-red-400 rounded transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Inspector or Pixel Pad */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#0B0F14]">
        {showPixelPad ? (
          <div className="flex-1 p-6 overflow-y-auto space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-100">
                  Швидкий піксельний редактор (16 × 16)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Намалюйте іконку або гліф і збережіть безпосередньо в папку sprites/ мода.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={spriteName}
                  onChange={(e) => setSpriteName(e.target.value)}
                  aria-label="Назва файлу спрайту"
                  className="px-3 py-1.5 text-xs font-mono bg-[#111720] border border-slate-700 rounded-md text-slate-100 focus:outline-none focus:border-cyan-500"
                />
                <button
                  type="button"
                  onClick={handleSavePixelSprite}
                  className="px-3.5 py-1.5 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md whitespace-nowrap"
                >
                  Зберегти у мод
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-slate-400">Палітра:</span>
              {PALETTE_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setActiveColor(swatch)}
                  aria-label={swatch === 'transparent' ? 'Гумка' : `Колір ${swatch}`}
                  className={`w-7 h-7 rounded border transition-transform ${
                    activeColor === swatch
                      ? 'border-cyan-400 scale-110'
                      : 'border-slate-700'
                  } ${swatch === 'transparent' ? 'checkerboard-bg' : ''}`}
                  style={swatch !== 'transparent' ? { backgroundColor: swatch } : undefined}
                />
              ))}
              <button
                type="button"
                onClick={() => setPixels(Array(16 * 16).fill('transparent'))}
                className="ml-auto px-3 py-1 text-xs text-slate-300 bg-slate-800 hover:bg-slate-700 rounded"
              >
                Очистити полотно
              </button>
            </div>

            <div className="inline-grid grid-cols-16 border border-slate-700 checkerboard-bg select-none">
              {pixels.map((color, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setPixels((prev) => {
                      const next = [...prev];
                      next[idx] = activeColor;
                      return next;
                    });
                  }}
                  aria-label={`Піксель ${idx + 1}`}
                  className="w-6 h-6 border border-slate-800/40 hover:border-cyan-400/70"
                  style={{ backgroundColor: color === 'transparent' ? undefined : color }}
                />
              ))}
            </div>
          </div>
        ) : activeSprite ? (
          <>
            <div className="px-6 py-3.5 border-b border-slate-800 bg-[#111720]/50 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="font-mono text-sm font-medium text-slate-100">
                  {activeSprite.path}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {activeSprite.width} × {activeSprite.height} px
                </span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setCheckerboard((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    checkerboard
                      ? 'bg-slate-800 text-cyan-300 border-slate-700'
                      : 'bg-transparent text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  <Grid className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Прозорість</span>
                </button>

                {activeSprite.pixelArt && (
                  <div className="flex items-center gap-1 p-0.5 bg-[#111720] border border-slate-800 rounded-md">
                    {([1, 2, 4, 8] as const).map((z) => (
                      <button
                        key={z}
                        type="button"
                        onClick={() => setZoom(z)}
                        className={`px-2 py-1 text-xs font-mono rounded transition-colors ${
                          zoom === z
                            ? 'bg-cyan-400 text-slate-950 font-semibold'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {z}x
                      </button>
                    ))}
                  </div>
                )}

                <a
                  href={activeSprite.src}
                  download={activeSprite.name}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md transition-colors whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Зберегти файл</span>
                </a>
              </div>
            </div>

            <div className="flex-1 flex flex-col items-center justify-center p-8 overflow-auto">
              <div
                className={`rounded-lg border border-slate-800 p-8 flex items-center justify-center max-w-full max-h-[520px] overflow-auto ${
                  checkerboard ? 'checkerboard-bg' : 'bg-[#080B0F]'
                }`}
              >
                {!brokenIds[activeSprite.id] && activeSprite.src ? (
                  <img
                    src={activeSprite.src}
                    alt={activeSprite.name}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenIds((prev) => ({ ...prev, [activeSprite.id]: true }))
                    }
                    className={activeSprite.pixelArt ? 'pixelated' : 'max-h-[380px] rounded object-contain'}
                    style={
                      activeSprite.pixelArt
                        ? {
                            width: activeSprite.width * zoom,
                            height: activeSprite.height * zoom,
                          }
                        : undefined
                    }
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-slate-400 py-12 px-16">
                    <ImageIcon className="w-8 h-8 text-slate-600" aria-hidden="true" />
                    <span className="text-xs">{activeSprite.name}</span>
                  </div>
                )}
              </div>

              {activeSprite.notes && (
                <p className="mt-4 text-xs text-slate-400 text-center max-w-md">
                  {activeSprite.notes}
                </p>
              )}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-400">
            Оберіть або додайте спрайт для перегляду.
          </div>
        )}
      </div>
    </div>
  );
}
