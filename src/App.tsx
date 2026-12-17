import { useEffect, useMemo, useState } from 'react';
import { CodeWorkspace } from './components/CodeWorkspace';
import { GitHubBuilderWorkspace } from './components/GitHubBuilderWorkspace';
import { ModSidebar } from './components/ModSidebar';
import { ModTabsStrip } from './components/ModTabsStrip';
import { NewModModal } from './components/NewModModal';
import { SpritesWorkspace } from './components/SpritesWorkspace';
import { TestingWorkspace } from './components/TestingWorkspace';
import { TopBar } from './components/TopBar';
import { buildStarterMods } from './data/starterMods';
import {
  BuilderConfig,
  ModFile,
  ModSprite,
  ModTemplateType,
  RainWorldMod,
  WorkspaceSection,
} from './types/mod';
import { downloadModZip } from './utils/exportZip';
import { createOverseerGlyphSprite } from './utils/pixelSprites';
import {
  generateBuildBat,
  generateCsproj,
  generateGithubWorkflow,
  generateModinfoJson,
  generatePluginCs,
  generateSlugbaseJson,
  slugifyModId,
  toAssemblyName,
} from './utils/templates';

const STORAGE_KEY = 'rainforge_studio_mods_v2';
const BUNDLE_REV_KEY = 'rainforge_studio_bundle_rev';
const CURRENT_BUNDLE_REV = 'living-cycles-local-bat-4';
const LEGACY_STORAGE_KEY = 'rainforge_studio_mods_v1';
const DEMO_MOD_IDS = new Set(['mod-echoes-iterator', 'mod-mossbound-slugcat']);

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function loadInitialMods(): RainWorldMod[] {
  const starters = buildStarterMods();
  try {
    const savedBundleRev = localStorage.getItem(BUNDLE_REV_KEY);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as RainWorldMod[];
      if (Array.isArray(saved)) {
        const starterMap = new Map(starters.map((s) => [s.id, s]));
        const merged = saved.map((mod) => {
          const freshStarter = starterMap.get(mod.id);
          if (freshStarter && savedBundleRev !== CURRENT_BUNDLE_REV) {
            const existingChecklistIds = new Set(mod.testChecklist.map((t) => t.id));
            const newChecks = freshStarter.testChecklist.filter((t) => !existingChecklistIds.has(t.id));
            return {
              ...freshStarter,
              testChecklist: [...mod.testChecklist, ...newChecks],
              testLog: mod.testLog || freshStarter.testLog,
            };
          }
          return mod;
        });

        const mergedIds = new Set(merged.map((m) => m.id));
        const missingStarters = starters.filter((s) => !mergedIds.has(s.id));
        localStorage.setItem(BUNDLE_REV_KEY, CURRENT_BUNDLE_REV);
        return [...merged, ...missingStarters];
      }
    }

    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as RainWorldMod[];
      if (Array.isArray(legacy)) {
        const userMods = legacy.filter((m) => !DEMO_MOD_IDS.has(m.id));
        localStorage.setItem(BUNDLE_REV_KEY, CURRENT_BUNDLE_REV);
        return [...userMods, ...starters];
      }
    }

    localStorage.setItem(BUNDLE_REV_KEY, CURRENT_BUNDLE_REV);
    return starters;
  } catch {
    return starters;
  }
}

export default function App() {
  const [mods, setMods] = useState<RainWorldMod[]>(loadInitialMods);
  const [activeModId, setActiveModId] = useState<string>(() => mods[0]?.id ?? '');
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('code');
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(mods));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [mods]);

  const activeMod = useMemo(
    () => mods.find((m) => m.id === activeModId) ?? mods[0],
    [mods, activeModId]
  );

  const updateActiveMod = (updater: (mod: RainWorldMod) => RainWorldMod) => {
    if (!activeMod) return;
    setMods((prev) =>
      prev.map((m) => (m.id === activeMod.id ? updater(m) : m))
    );
  };

  const handleCreateMod = (payload: {
    name: string;
    author: string;
    description: string;
    template: ModTemplateType;
  }) => {
    const modId = `rainforge.${slugifyModId(payload.name)}`;
    const assemblyName = toAssemblyName(payload.name);
    const version = '0.1.0';
    const today = todayIso();

    const builderConfig: BuilderConfig = {
      refMode: 'nuget',
      targetFramework: 'net48',
      bepinexVersion: '5.4.21',
      repoSlug: `rainforge/${slugifyModId(payload.name).replace(/\./g, '-')}`,
      includePdb: true,
    };

    const requirements =
      payload.template === 'slugbase' ? ['slime-cubed.slugbase'] : [];

    const files: ModFile[] = [
      {
        id: `${modId}-modinfo`,
        path: 'modinfo.json',
        name: 'modinfo.json',
        language: 'json',
        group: 'config',
        content: generateModinfoJson({
          modId,
          name: payload.name,
          version,
          author: payload.author,
          description: payload.description,
          requirements,
        }),
        updatedAt: today,
      },
      {
        id: `${modId}-bat`,
        path: 'build_mod.bat',
        name: 'build_mod.bat',
        language: 'batch',
        group: 'github',
        content: generateBuildBat({
          modId,
          assemblyName,
          version,
          targetFramework: 'net48',
        }),
        updatedAt: today,
      },
      {
        id: `${modId}-workflow`,
        path: '.github/workflows/release.yml',
        name: 'release.yml',
        language: 'yaml',
        group: 'github',
        content: generateGithubWorkflow({
          modId,
          assemblyName,
          builderConfig,
        }),
        updatedAt: today,
      },
    ];

    if (payload.template !== 'blank') {
      files.unshift(
        {
          id: `${modId}-plugin`,
          path: 'src/Plugin.cs',
          name: 'Plugin.cs',
          language: 'csharp',
          group: 'code',
          content: generatePluginCs({
            modId,
            name: payload.name,
            version,
            assemblyName,
            template: payload.template,
          }),
          updatedAt: today,
        },
        {
          id: `${modId}-csproj`,
          path: `${assemblyName}.csproj`,
          name: `${assemblyName}.csproj`,
          language: 'xml',
          group: 'config',
          content: generateCsproj({
            assemblyName,
            version,
            builderConfig,
          }),
          updatedAt: today,
        }
      );
    }

    if (payload.template === 'slugbase') {
      const slugKey = slugifyModId(payload.name).split('.').pop() ?? 'customcat';
      files.push({
        id: `${modId}-slugbase`,
        path: `slugbase/${slugKey}.json`,
        name: `${slugKey}.json`,
        language: 'json',
        group: 'config',
        content: generateSlugbaseJson({
          slugId: slugKey,
          name: payload.name,
          description: payload.description,
        }),
        updatedAt: today,
      });
    }

    const defaultIcon = createOverseerGlyphSprite();
    const newMod: RainWorldMod = {
      id: `mod-${Date.now()}`,
      modId,
      name: payload.name,
      author: payload.author,
      version,
      description: payload.description,
      targetGameVersion: 'Rain World 1.9+',
      template: payload.template,
      requirements,
      createdAt: today,
      updatedAt: today,
      builderConfig,
      files,
      sprites: defaultIcon.src
        ? [
            {
              id: `spr-${Date.now()}`,
              name: 'mod_icon.png',
              path: 'sprites/mod_icon.png',
              width: defaultIcon.width,
              height: defaultIcon.height,
              kind: 'icon',
              src: defaultIcon.src,
              pixelArt: true,
              notes: 'Стартова іконка нового мода.',
            },
          ]
        : [],
      releases: [
        {
          id: `rel-${Date.now()}`,
          version,
          tag: `v${version}`,
          date: today,
          summary: 'Початкова структура проєкту та налаштований GitHub Білдер.',
          status: 'testing',
        },
      ],
      testChecklist: [
        {
          id: `chk-1-${Date.now()}`,
          label: 'Мод розпізнається у меню Remix без помилок',
          checked: false,
        },
        {
          id: `chk-2-${Date.now()}`,
          label: 'BepInEx/LogOutput.log чистий після запуску гри',
          checked: false,
        },
      ],
      testLog: '',
    };

    setMods((prev) => [...prev, newMod]);
    setActiveModId(newMod.id);
    setActiveSection('code');
  };

  const handleDuplicateMod = (id: string) => {
    const source = mods.find((m) => m.id === id);
    if (!source) return;
    const copyId = `mod-${Date.now()}`;
    const copy: RainWorldMod = {
      ...structuredClone(source),
      id: copyId,
      modId: `${source.modId}.copy`,
      name: `${source.name} (Копія)`,
      createdAt: todayIso(),
      updatedAt: todayIso(),
    };
    setMods((prev) => [...prev, copy]);
    setActiveModId(copyId);
  };

  const handleDeleteMod = (id: string) => {
    setMods((prev) => {
      const next = prev.filter((m) => m.id !== id);
      if (activeModId === id) {
        setActiveModId(next[0]?.id ?? '');
      }
      return next;
    });
  };

  const handleUpdateFile = (fileId: string, newContent: string) => {
    const today = todayIso();
    updateActiveMod((mod) => ({
      ...mod,
      updatedAt: today,
      files: mod.files.map((f) =>
        f.id === fileId ? { ...f, content: newContent, updatedAt: today } : f
      ),
    }));
  };

  const handleAddFile = (file: Omit<ModFile, 'id' | 'updatedAt'>) => {
    const today = todayIso();
    updateActiveMod((mod) => ({
      ...mod,
      updatedAt: today,
      files: [
        ...mod.files,
        {
          ...file,
          id: `file-${Date.now()}`,
          updatedAt: today,
        },
      ],
    }));
  };

  const handleDeleteFile = (fileId: string) => {
    updateActiveMod((mod) => ({
      ...mod,
      updatedAt: todayIso(),
      files: mod.files.filter((f) => f.id !== fileId),
    }));
  };

  const handleAddSprite = (sprite: Omit<ModSprite, 'id'>) => {
    updateActiveMod((mod) => ({
      ...mod,
      updatedAt: todayIso(),
      sprites: [
        ...mod.sprites,
        {
          ...sprite,
          id: `spr-${Date.now()}`,
        },
      ],
    }));
  };

  const handleDeleteSprite = (spriteId: string) => {
    updateActiveMod((mod) => ({
      ...mod,
      updatedAt: todayIso(),
      sprites: mod.sprites.filter((s) => s.id !== spriteId),
    }));
  };

  const handleUpdateBuilderConfig = (patch: Partial<BuilderConfig>) => {
    const today = todayIso();
    updateActiveMod((mod) => {
      const nextConfig: BuilderConfig = { ...mod.builderConfig, ...patch };
      const csprojFile = mod.files.find((f) => f.path.endsWith('.csproj'));
      const assemblyName =
        csprojFile?.name.replace('.csproj', '') || toAssemblyName(mod.name);

      const nextFiles = mod.files.map((f) => {
        if (f.path.endsWith('.csproj')) {
          return {
            ...f,
            content: generateCsproj({
              assemblyName,
              version: mod.version,
              builderConfig: nextConfig,
            }),
            updatedAt: today,
          };
        }
        if (f.path === '.github/workflows/release.yml') {
          return {
            ...f,
            content: generateGithubWorkflow({
              modId: mod.modId,
              assemblyName,
              builderConfig: nextConfig,
            }),
            updatedAt: today,
          };
        }
        return f;
      });

      return {
        ...mod,
        updatedAt: today,
        builderConfig: nextConfig,
        files: nextFiles,
      };
    });
  };

  const handleBumpVersion = (
    bumpType: 'patch' | 'minor' | 'major',
    summary: string
  ) => {
    const today = todayIso();
    updateActiveMod((mod) => {
      const [maj = 1, min = 0, pat = 0] = mod.version
        .split('.')
        .map((n) => parseInt(n, 10) || 0);
      const nextVersion =
        bumpType === 'major'
          ? `${maj + 1}.0.0`
          : bumpType === 'minor'
          ? `${maj}.${min + 1}.0`
          : `${maj}.${min}.${pat + 1}`;

      const nextFiles = mod.files.map((f) => {
        if (f.path === 'modinfo.json') {
          return {
            ...f,
            content: generateModinfoJson({
              modId: mod.modId,
              name: mod.name,
              version: nextVersion,
              author: mod.author,
              description: mod.description,
              requirements: mod.requirements,
            }),
            updatedAt: today,
          };
        }
        if (f.path.endsWith('.csproj')) {
          const assemblyName = f.name.replace('.csproj', '');
          return {
            ...f,
            content: generateCsproj({
              assemblyName,
              version: nextVersion,
              builderConfig: mod.builderConfig,
            }),
            updatedAt: today,
          };
        }
        if (f.path === 'build_mod.bat') {
          const csprojFile = mod.files.find((cf) => cf.path.endsWith('.csproj'));
          const assemblyName =
            csprojFile?.name.replace('.csproj', '') || toAssemblyName(mod.name);
          return {
            ...f,
            content: generateBuildBat({
              modId: mod.modId,
              assemblyName,
              version: nextVersion,
              targetFramework: mod.builderConfig.targetFramework,
            }),
            updatedAt: today,
          };
        }
        if (f.path === 'src/Plugin.cs') {
          return {
            ...f,
            content: f.content.replace(
              /\[BepInPlugin\("([^"]+)",\s*"([^"]+)",\s*"([^"]+)"\)\]/,
              `[BepInPlugin("$1", "$2", "${nextVersion}")]`
            ),
            updatedAt: today,
          };
        }
        return f;
      });

      return {
        ...mod,
        version: nextVersion,
        updatedAt: today,
        files: nextFiles,
        releases: [
          {
            id: `rel-${Date.now()}`,
            version: nextVersion,
            tag: `v${nextVersion}`,
            date: today,
            summary,
            status: 'ready',
          },
          ...mod.releases,
        ],
      };
    });
  };

  const handleToggleTestItem = (itemId: string) => {
    updateActiveMod((mod) => ({
      ...mod,
      testChecklist: mod.testChecklist.map((item) =>
        item.id === itemId ? { ...item, checked: !item.checked } : item
      ),
    }));
  };

  const handleAddTestItem = (label: string) => {
    updateActiveMod((mod) => ({
      ...mod,
      testChecklist: [
        ...mod.testChecklist,
        { id: `chk-${Date.now()}`, label, checked: false },
      ],
    }));
  };

  const handleDeleteTestItem = (itemId: string) => {
    updateActiveMod((mod) => ({
      ...mod,
      testChecklist: mod.testChecklist.filter((i) => i.id !== itemId),
    }));
  };

  const handleUpdateTestLog = (testLog: string) => {
    updateActiveMod((mod) => ({
      ...mod,
      testLog,
    }));
  };

  const handleDownloadZip = async () => {
    if (!activeMod) return;
    setIsExporting(true);
    try {
      await downloadModZip(activeMod);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#0B0F14] text-slate-100">
      <TopBar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onDownloadZip={handleDownloadZip}
        isExporting={isExporting}
        hasActiveMod={Boolean(activeMod)}
      />

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <ModSidebar
          mods={mods}
          activeModId={activeMod?.id ?? ''}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSelectMod={setActiveModId}
          onOpenNewModModal={() => setIsNewModalOpen(true)}
          onDuplicateMod={handleDuplicateMod}
          onDeleteMod={handleDeleteMod}
        />

        <main className="flex-1 flex flex-col min-w-0 min-h-0">
          {activeMod ? (
            <>
              <ModTabsStrip
                mods={mods}
                activeMod={activeMod}
                activeSection={activeSection}
                onSelectMod={setActiveModId}
                onSelectSection={setActiveSection}
              />

              {activeSection === 'code' && (
                <CodeWorkspace
                  mod={activeMod}
                  onUpdateFile={handleUpdateFile}
                  onAddFile={handleAddFile}
                  onDeleteFile={handleDeleteFile}
                />
              )}

              {activeSection === 'sprites' && (
                <SpritesWorkspace
                  mod={activeMod}
                  onAddSprite={handleAddSprite}
                  onDeleteSprite={handleDeleteSprite}
                />
              )}

              {activeSection === 'builder' && (
                <GitHubBuilderWorkspace
                  mod={activeMod}
                  onUpdateBuilderConfig={handleUpdateBuilderConfig}
                  onBumpVersion={handleBumpVersion}
                />
              )}

              {activeSection === 'testing' && (
                <TestingWorkspace
                  mod={activeMod}
                  onToggleTestItem={handleToggleTestItem}
                  onAddTestItem={handleAddTestItem}
                  onDeleteTestItem={handleDeleteTestItem}
                  onUpdateTestLog={handleUpdateTestLog}
                />
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 bg-[#0B0F14]">
              <div className="max-w-md text-center space-y-4">
                <h1 className="font-display text-2xl font-bold text-slate-100">
                  Студія готова до першого мода
                </h1>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Обери ідею в чаті або створи новий шаблон — тут одразу зʼявляться всі файли, C#-код, спрайти, GitHub Білдер і чекліст для тестування в грі.
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => setIsNewModalOpen(true)}
                    className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 rounded-md transition-colors"
                  >
                    Створити мод
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      <NewModModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        onCreate={handleCreateMod}
      />
    </div>
  );
}
