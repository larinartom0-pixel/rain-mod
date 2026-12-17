import { BuilderConfig, ModTemplateType } from '../types/mod';

export function slugifyModId(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return cleaned || 'rainworld.custom.mod';
}

export function toAssemblyName(name: string): string {
  const pascal = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
  return pascal || 'CustomRainWorldMod';
}

export function generateModinfoJson(params: {
  modId: string;
  name: string;
  version: string;
  author: string;
  description: string;
  requirements: string[];
}): string {
  return JSON.stringify(
    {
      id: params.modId,
      name: params.name,
      version: params.version,
      authors: params.author,
      description: params.description,
      requirements: params.requirements,
      requirements_names: params.requirements,
      checksum_override_version: false,
    },
    null,
    2
  );
}

export function generateCsproj(params: {
  assemblyName: string;
  version: string;
  builderConfig: BuilderConfig;
}): string {
  const { assemblyName, version, builderConfig } = params;
  const bepinexSource =
    builderConfig.refMode === 'nuget'
      ? `  <PropertyGroup>
    <RestoreAdditionalProjectSources>
      https://api.nuget.org/v3/index.json;
      https://nuget.bepinex.dev/v3/index.json
    </RestoreAdditionalProjectSources>
  </PropertyGroup>

  <ItemGroup>
    <PackageReference Include="Microsoft.NETFramework.ReferenceAssemblies" Version="1.0.3" PrivateAssets="all" />
    <PackageReference Include="BepInEx.BaseLib" Version="${builderConfig.bepinexVersion}" PrivateAssets="all" />
  </ItemGroup>`
      : `  <ItemGroup>
    <PackageReference Include="Microsoft.NETFramework.ReferenceAssemblies" Version="1.0.3" PrivateAssets="all" />
    <Reference Include="BepInEx">
      <HintPath>$(RainWorldLibs)/BepInEx.dll</HintPath>
      <Private>false</Private>
    </Reference>
  </ItemGroup>`;

  return `<Project Sdk="Microsoft.NET.Sdk">
  <PropertyGroup>
    <TargetFramework>${builderConfig.targetFramework}</TargetFramework>
    <AssemblyName>${assemblyName}</AssemblyName>
    <RootNamespace>${assemblyName}</RootNamespace>
    <Version>${version}</Version>
    <LangVersion>latest</LangVersion>
    <AllowUnsafeBlocks>true</AllowUnsafeBlocks>
    <Nullable>disable</Nullable>
    <DebugType>${builderConfig.includePdb ? 'portable' : 'none'}</DebugType>
    <RainWorldLibs Condition="'$(RainWorldLibs)' == '' And Exists('../../refs')">../../refs</RainWorldLibs>
    <RainWorldLibs Condition="'$(RainWorldLibs)' == ''">refs</RainWorldLibs>
  </PropertyGroup>

${bepinexSource}

  <ItemGroup>
    <Reference Include="Assembly-CSharp" Condition="Exists('$(RainWorldLibs)/PUBLIC-Assembly-CSharp.dll')">
      <HintPath>$(RainWorldLibs)/PUBLIC-Assembly-CSharp.dll</HintPath>
      <Private>false</Private>
    </Reference>
    <Reference Include="Assembly-CSharp" Condition="!Exists('$(RainWorldLibs)/PUBLIC-Assembly-CSharp.dll')">
      <HintPath>$(RainWorldLibs)/Assembly-CSharp.dll</HintPath>
      <Private>false</Private>
    </Reference>
    <Reference Include="HOOKS-Assembly-CSharp">
      <HintPath>$(RainWorldLibs)/HOOKS-Assembly-CSharp.dll</HintPath>
      <Private>false</Private>
    </Reference>
    <Reference Include="UnityEngine">
      <HintPath>$(RainWorldLibs)/UnityEngine.dll</HintPath>
      <Private>false</Private>
    </Reference>
    <Reference Include="UnityEngine.CoreModule">
      <HintPath>$(RainWorldLibs)/UnityEngine.CoreModule.dll</HintPath>
      <Private>false</Private>
    </Reference>
    <Reference Include="UnityEngine.JSONSerializeModule">
      <HintPath>$(RainWorldLibs)/UnityEngine.JSONSerializeModule.dll</HintPath>
      <Private>false</Private>
    </Reference>
  </ItemGroup>
</Project>
`;
}

export function generateGithubWorkflow(params: {
  modId: string;
  assemblyName: string;
  builderConfig: BuilderConfig;
}): string {
  const { modId, assemblyName, builderConfig } = params;

  return `name: Build & Release Rain World Mod

on:
  push:
    branches:
      - "main"
      - "master"
    tags:
      - "v*"
  workflow_dispatch:
    inputs:
      release_version:
        description: "Release version (e.g. 0.1.0)"
        required: false
        default: "0.1.0"

permissions:
  contents: write

jobs:
  build-and-release:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup .NET SDK
        uses: actions/setup-dotnet@v4
        with:
          dotnet-version: "8.0.x"

      - name: Prepare Rain World Reference DLLs
        env:
          RAINWORLD_REFS_URL: \${{ secrets.RAINWORLD_REFS_URL }}
        run: |
          mkdir -p refs
          if [ -n "$RAINWORLD_REFS_URL" ]; then
            curl -L "$RAINWORLD_REFS_URL" -o refs.zip
            unzip -o refs.zip -d refs
          fi
          if [ ! -f "refs/Assembly-CSharp.dll" ] && [ ! -f "refs/PUBLIC-Assembly-CSharp.dll" ]; then
            echo "::error::Missing Rain World DLLs in refs/! Add PUBLIC-Assembly-CSharp.dll (or Assembly-CSharp.dll), HOOKS-Assembly-CSharp.dll, UnityEngine.dll, UnityEngine.CoreModule.dll, and UnityEngine.JSONSerializeModule.dll to refs/ or set the RAINWORLD_REFS_URL secret."
            exit 1
          fi

      - name: Restore dependencies
        run: dotnet restore ${assemblyName}.csproj

      - name: Build BepInEx Plugin (Release)
        run: dotnet build ${assemblyName}.csproj -c Release --no-restore

      - name: Assemble Rain World Mod Package
        run: |
          VERSION="\${GITHUB_REF_NAME#v}"
          if [ -z "$VERSION" ] || [ "$GITHUB_REF_NAME" = "main" ] || [ "$GITHUB_REF_NAME" = "master" ]; then
            VERSION="\${{ github.event.inputs.release_version || 'dev' }}"
          fi
          mkdir -p dist/${modId}/plugins
          cp bin/Release/${builderConfig.targetFramework}/${assemblyName}.dll dist/${modId}/plugins/
          [ -f bin/Release/${builderConfig.targetFramework}/${assemblyName}.pdb ] && cp bin/Release/${builderConfig.targetFramework}/${assemblyName}.pdb dist/${modId}/plugins/
          cp modinfo.json dist/${modId}/
          [ -f thumbnail.png ] && cp thumbnail.png dist/${modId}/
          [ -d sprites ] && cp -r sprites dist/${modId}/
          [ -d slugbase ] && cp -r slugbase dist/${modId}/
          cd dist && zip -r ../${modId}-v\${VERSION}.zip ${modId}

      - name: Upload Build Artifact
        uses: actions/upload-artifact@v4
        with:
          name: ${modId}-build
          path: ${modId}-v*.zip

      - name: Publish GitHub Release
        if: startsWith(github.ref, 'refs/tags/v')
        uses: softprops/action-gh-release@v2
        with:
          files: ${modId}-v*.zip
          generate_release_notes: true
`;
}

export function generatePluginCs(params: {
  modId: string;
  name: string;
  version: string;
  assemblyName: string;
  template: ModTemplateType;
}): string {
  const { modId, name, version, assemblyName, template } = params;

  if (template === 'slugbase') {
    return `using BepInEx;
using UnityEngine;

namespace ${assemblyName}
{
    [BepInPlugin("${modId}", "${name}", "${version}")]
    public class Plugin : BaseUnityPlugin
    {
        public static readonly SlugcatStats.Name SlugcatName = new SlugcatStats.Name("${modId.split('.').pop() ?? 'customcat'}");
        private bool _initialized;

        public void OnEnable()
        {
            On.RainWorld.OnModsInit += RainWorld_OnModsInit;
            On.Player.Update += Player_Update;
        }

        public void OnDisable()
        {
            On.RainWorld.OnModsInit -= RainWorld_OnModsInit;
            On.Player.Update -= Player_Update;
        }

        private void RainWorld_OnModsInit(On.RainWorld.orig_OnModsInit orig, RainWorld self)
        {
            orig(self);
            if (_initialized) return;
            _initialized = true;
            Logger.LogInfo("${name} initialized.");
        }

        private void Player_Update(On.Player.orig_Update orig, Player self, bool eu)
        {
            orig(self, eu);
            if (self.slugcatStats.name == SlugcatName && self.room != null)
            {
                // Passive agility boost when moving on wet surfaces
                if (self.submerged)
                {
                    self.airInLungs = Mathf.Min(1f, self.airInLungs + 0.002f);
                }
            }
        }
    }
}
`;
  }

  return `using BepInEx;
using UnityEngine;

namespace ${assemblyName}
{
    [BepInPlugin("${modId}", "${name}", "${version}")]
    public class Plugin : BaseUnityPlugin
    {
        private bool _isInit;

        public void OnEnable()
        {
            On.RainWorld.OnModsInit += RainWorld_OnModsInit;
            On.Player.Jump += Player_Jump;
        }

        public void OnDisable()
        {
            On.RainWorld.OnModsInit -= RainWorld_OnModsInit;
            On.Player.Jump -= Player_Jump;
        }

        private void RainWorld_OnModsInit(On.RainWorld.orig_OnModsInit orig, RainWorld self)
        {
            orig(self);
            if (_isInit) return;
            _isInit = true;
            Logger.LogInfo("${name} v${version} loaded.");
        }

        private void Player_Jump(On.Player.orig_Jump orig, Player self)
        {
            orig(self);
            // Example Rain World hook: subtle upward boost
            self.bodyChunks[0].vel.y *= 1.05f;
        }
    }
}
`;
}

export function generateSlugbaseJson(params: {
  slugId: string;
  name: string;
  description: string;
}): string {
  return JSON.stringify(
    {
      id: params.slugId,
      name: params.name,
      description: params.description,
      features: {
        color: '#D9E5C8',
        auto_grab_batflies: true,
        weight: 0.92,
        walk_speed: 1.08,
        lung_capacity: 1.25,
        start_room: 'SU_C04',
        select_menu_scene: 'Slugcat_Survivor',
        world_state: ['Survivor'],
      },
    },
    null,
    2
  );
}
