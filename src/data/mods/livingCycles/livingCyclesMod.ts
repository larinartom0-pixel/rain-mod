import { RainWorldMod } from '../../../types/mod';
import {
  createKarmaHaloSprite,
  createPawAlertGlyphSprite,
  createWandererEmblemSprite,
} from '../../../utils/pixelSprites';
import {
  generateBuildBat,
  generateCsproj,
  generateGithubWorkflow,
  generateModinfoJson,
} from '../../../utils/templates';
import {
  LIVING_CYCLES_BRAIN_CS,
  LIVING_CYCLES_COOP_CS,
  LIVING_CYCLES_HUD_CS,
  LIVING_CYCLES_PARKOUR_CS,
} from './csAiFiles';
import {
  LIVING_CYCLES_CATALOG_CS,
  LIVING_CYCLES_MODELS_CS,
  LIVING_CYCLES_PLUGIN_CS,
  LIVING_CYCLES_REMIX_CS,
  LIVING_CYCLES_ROSTER_CS,
} from './csCoreFiles';

const LIVING_CYCLES_README = `# Living Cycles (Живі цикли)

Мод для Rain World, який додає автономних AI-слізнекотів з усіх доступних кампаній (ванільних, Downpour і сторонніх модів).

## Основні можливості
- **Мандрівники у світі (8–10 за замовчуванням)**: зʼявляються в притулках, полюють за власною дієтою, ховаються від дощу, заробляють і втрачають карму між циклами.
- **Розумний паркур**: балістична перевірка траєкторії стрибків (\`NormalJump\`, \`Pounce\`, \`Wall-Jump\`), хапання жердин і анти-застрягання.
- **Репутація та рухи лапою**: окрема памʼять довіри для кожного гравця (1–4), 3 темпераменти, вказівка лапою на хижаків і реакція на жести.
- **Режим Кооп-слотів (до 4 гравців)**: заповнює порожні слоти Jolly Co-op AI-напарниками з підтягуванням через труби та пріоритетом порятунку.

## Як зібрати реліз через GitHub Actions
1. Завантажте архів проєкту з **RainForge Studio** та завантажте файли в новий репозиторій на GitHub.
2. Виконайте:
\`\`\`bash
git tag v0.1.0
git push origin main --tags
\`\`\`
3. GitHub автоматично скомпілює \`LivingCycles.dll\` і прикріпить готовий \`living.cycles-v0.1.0.zip\` у вкладку **Releases**.
`;

export function buildLivingCyclesMod(): RainWorldMod {
  const builderConfig = {
    refMode: 'nuget' as const,
    targetFramework: 'net48' as const,
    bepinexVersion: '5.4.21',
    repoSlug: 'rainforge/living-cycles',
    includePdb: true,
  };

  const karmaHalo = createKarmaHaloSprite();
  const pawAlert = createPawAlertGlyphSprite();
  const wandererEmblem = createWandererEmblemSprite();

  const description =
    'Живі цикли: 8-10 автономних слізнекотів із різних (навіть модових) кампаній у світі та притулках, динамічна карма, розумний паркур, жести лапою та Кооп-слоти до 4 гравців.';

  return {
    id: 'mod-living-cycles',
    modId: 'living.cycles',
    name: 'Living Cycles (Живі цикли)',
    author: 'RainForge Team',
    version: '0.1.0',
    description,
    targetGameVersion: 'Rain World 1.9+',
    template: 'bepinex',
    requirements: [],
    createdAt: '2026-12-17',
    updatedAt: '2026-12-17',
    builderConfig,
    files: [
      {
        id: 'lc-plugin',
        path: 'src/Plugin.cs',
        name: 'Plugin.cs',
        language: 'csharp',
        group: 'code',
        content: LIVING_CYCLES_PLUGIN_CS,
        updatedAt: '2026-12-17',
      },
      {
        id: 'lc-remix',
        path: 'src/RemixOptions.cs',
        name: 'RemixOptions.cs',
        language: 'csharp',
        group: 'code',
        content: LIVING_CYCLES_REMIX_CS,
        updatedAt: '2026-12-17',
      },
      {
        id: 'lc-catalog',
        path: 'src/CampaignCatalog.cs',
        name: 'CampaignCatalog.cs',
        language: 'csharp',
        group: 'code',
        content: LIVING_CYCLES_CATALOG_CS,
        updatedAt: '2026-12-17',
      },
      {
        id: 'lc-models',
        path: 'src/Models/WandererProfile.cs',
        name: 'WandererProfile.cs',
        language: 'csharp',
        group: 'code',
        content: LIVING_CYCLES_MODELS_CS,
        updatedAt: '2026-12-17',
      },
      {
        id: 'lc-roster',
        path: 'src/WorldRosterManager.cs',
        name: 'WorldRosterManager.cs',
        language: 'csharp',
        group: 'code',
        content: LIVING_CYCLES_ROSTER_CS,
        updatedAt: '2026-12-17',
      },
      {
        id: 'lc-parkour',
        path: 'src/AI/ParkourSolver.cs',
        name: 'ParkourSolver.cs',
        language: 'csharp',
        group: 'code',
        content: LIVING_CYCLES_PARKOUR_CS,
        updatedAt: '2026-12-17',
      },
      {
        id: 'lc-brain',
        path: 'src/AI/WandererBrain.cs',
        name: 'WandererBrain.cs',
        language: 'csharp',
        group: 'code',
        content: LIVING_CYCLES_BRAIN_CS,
        updatedAt: '2026-12-17',
      },
      {
        id: 'lc-coop',
        path: 'src/Coop/CoopSlotManager.cs',
        name: 'CoopSlotManager.cs',
        language: 'csharp',
        group: 'code',
        content: LIVING_CYCLES_COOP_CS,
        updatedAt: '2026-12-17',
      },
      {
        id: 'lc-hud',
        path: 'src/HUD/WandererHudIndicator.cs',
        name: 'WandererHudIndicator.cs',
        language: 'csharp',
        group: 'code',
        content: LIVING_CYCLES_HUD_CS,
        updatedAt: '2026-12-17',
      },
      {
        id: 'lc-csproj',
        path: 'LivingCycles.csproj',
        name: 'LivingCycles.csproj',
        language: 'xml',
        group: 'config',
        content: generateCsproj({
          assemblyName: 'LivingCycles',
          version: '0.1.0',
          builderConfig,
        }),
        updatedAt: '2026-12-17',
      },
      {
        id: 'lc-modinfo',
        path: 'modinfo.json',
        name: 'modinfo.json',
        language: 'json',
        group: 'config',
        content: generateModinfoJson({
          modId: 'living.cycles',
          name: 'Living Cycles',
          version: '0.1.0',
          author: 'RainForge Team',
          description,
          requirements: [],
        }),
        updatedAt: '2026-12-17',
      },
      {
        id: 'lc-readme',
        path: 'README.md',
        name: 'README.md',
        language: 'markdown',
        group: 'config',
        content: LIVING_CYCLES_README,
        updatedAt: '2026-12-17',
      },
      {
        id: 'lc-bat',
        path: 'build_mod.bat',
        name: 'build_mod.bat',
        language: 'batch',
        group: 'github',
        content: generateBuildBat({
          modId: 'living.cycles',
          assemblyName: 'LivingCycles',
          version: '0.1.0',
          targetFramework: 'net48',
        }),
        updatedAt: '2026-12-17',
      },
      {
        id: 'lc-workflow',
        path: '.github/workflows/release.yml',
        name: 'release.yml',
        language: 'yaml',
        group: 'github',
        content: generateGithubWorkflow({
          modId: 'living.cycles',
          assemblyName: 'LivingCycles',
          builderConfig,
        }),
        updatedAt: '2026-12-17',
      },
    ],
    sprites: [
      {
        id: 'lc-thumb',
        name: 'thumbnail.png',
        path: 'thumbnail.png',
        width: 426,
        height: 240,
        kind: 'thumbnail',
        src: '/src/assets/images/mod_thumb_living_cycles_1797501171536.jpg',
        pixelArt: false,
        notes: 'Головна обкладинка мода Living Cycles для меню Remix у Rain World.',
      },
      {
        id: 'lc-karma-halo',
        name: 'karma_halo_atlas.png',
        path: 'sprites/karma_halo_atlas.png',
        width: karmaHalo.width,
        height: karmaHalo.height,
        kind: 'atlas',
        src: karmaHalo.src,
        pixelArt: true,
        notes: 'Символ карми над головою мандрівників.',
      },
      {
        id: 'lc-paw-alert',
        name: 'paw_alert_glyph.png',
        path: 'sprites/paw_alert_glyph.png',
        width: pawAlert.width,
        height: pawAlert.height,
        kind: 'icon',
        src: pawAlert.src,
        pixelArt: true,
        notes: 'Іконка жесту попередження лапою про хижака поруч.',
      },
      {
        id: 'lc-emblem',
        name: 'wanderer_emblem.png',
        path: 'sprites/wanderer_emblem.png',
        width: wandererEmblem.width,
        height: wandererEmblem.height,
        kind: 'portrait',
        src: wandererEmblem.src,
        pixelArt: true,
        notes: 'Емблема мандрівника для HUD та списку слотів.',
      },
    ],
    releases: [
      {
        id: 'lc-rel-010',
        version: '0.1.0',
        tag: 'v0.1.0',
        date: '2026-12-17',
        summary:
          'Перша збірка: 8-10 мандрівників, динамічні модові кампанії, балістичний паркур, жести лапою, карма між циклами та Кооп-слоти 1-4.',
        status: 'testing',
      },
    ],
    testChecklist: [
      {
        id: 'lc-chk-1',
        label: 'У меню Remix → Living Cycles відображаються 3 вкладки (Загальні, Кампанії, Кооп-слоти)',
        checked: false,
      },
      {
        id: 'lc-chk-2',
        label: 'У вкладці Кампанії автоматично зʼявляються ванільні, Downpour та модові слізнекоти',
        checked: false,
      },
      {
        id: 'lc-chk-3',
        label: 'При вході в притулок або регіон поруч спавняться мандрівники з міткою карми (K1-K10)',
        checked: false,
      },
      {
        id: 'lc-chk-4',
        label: 'Фейк-гравці дострибують через ями (Pounce / Wall-Jump) і шукають притулок перед дощем',
        checked: false,
      },
      {
        id: 'lc-chk-5',
        label: 'При кидку каменя в бота знижується довіра; при дружбі бот махає та вказує лапою на ящірок',
        checked: false,
      },
      {
        id: 'lc-chk-6',
        label: 'У режимі Кооп-слотів (Слот 2-4) бот слідує за лідером, рятує від хижаків і спить у спільному притулку',
        checked: false,
      },
      {
        id: 'lc-chk-7',
        label: 'Після сну в притулку карма мандрівників оновлюється і зберігається в roster_slot_*.json',
        checked: false,
      },
      {
        id: 'lc-chk-8',
        label: 'У режимі Сафарі в обраному регіоні спавняться до 4 мандрівників для спостереження за паркуром і боями',
        checked: false,
      },
    ],
    testLog:
      '[2026-12-17] Створено першу архітектуру Living Cycles v0.1.0. Готово до збірки через GitHub Actions та першого тесту в Rain World.',
  };
}
