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
    <PackageReference Include="BepInEx.BaseLib" Version="${builderConfig.bepinexVersion}" PrivateAssets="all" Condition="!Exists('$(RainWorldLibs)/BepInEx.dll')" />
    <Reference Include="BepInEx" Condition="Exists('$(RainWorldLibs)/BepInEx.dll')">
      <HintPath>$(RainWorldLibs)/BepInEx.dll</HintPath>
      <Private>false</Private>
    </Reference>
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

export function generateBuildBat(params: {
  modId: string;
  assemblyName: string;
  version: string;
  targetFramework: string;
}): string {
  const { modId, assemblyName, version, targetFramework } = params;
  return `@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul
title RainForge Builder - ${assemblyName} v${version}

echo =====================================================
echo   RainForge Local Builder: ${assemblyName} v${version}
echo =====================================================
echo.

where dotnet >nul 2>nul
if errorlevel 1 (
    echo [ERROR] .NET SDK not found!
    echo Install .NET 8 SDK first:
    echo   winget install Microsoft.DotNet.SDK.8
    echo Or download from: https://dotnet.microsoft.com/download
    pause
    exit /b 1
)

if not exist "refs" mkdir "refs"

:: Check if user placed DLLs in here\\ folder next to script
if exist "here\\*.dll" (
    copy /Y "here\\*.dll" "refs\\" >nul 2>nul
)

:: Auto-detect Rain World Steam folder if refs are missing
set "RW_DIR="
for %%D in (
    "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Rain World"
    "C:\\Program Files\\Steam\\steamapps\\common\\Rain World"
    "D:\\SteamLibrary\\steamapps\\common\\Rain World"
    "E:\\SteamLibrary\\steamapps\\common\\Rain World"
    "F:\\SteamLibrary\\steamapps\\common\\Rain World"
    "D:\\Games\\Rain World"
) do (
    if exist "%%~D\\RainWorld_Data\\Managed\\UnityEngine.dll" (
        set "RW_DIR=%%~D"
    )
)

if defined RW_DIR (
    echo [OK] Found Rain World at: !RW_DIR!
    if not exist "refs\\PUBLIC-Assembly-CSharp.dll" if exist "!RW_DIR!\\BepInEx\\utils\\PUBLIC-Assembly-CSharp.dll" copy /Y "!RW_DIR!\\BepInEx\\utils\\PUBLIC-Assembly-CSharp.dll" "refs\\" >nul
    if not exist "refs\\Assembly-CSharp.dll" if exist "!RW_DIR!\\RainWorld_Data\\Managed\\Assembly-CSharp.dll" copy /Y "!RW_DIR!\\RainWorld_Data\\Managed\\Assembly-CSharp.dll" "refs\\" >nul
    if not exist "refs\\HOOKS-Assembly-CSharp.dll" if exist "!RW_DIR!\\BepInEx\\plugins\\HOOKS-Assembly-CSharp.dll" copy /Y "!RW_DIR!\\BepInEx\\plugins\\HOOKS-Assembly-CSharp.dll" "refs\\" >nul
    if not exist "refs\\HOOKS-Assembly-CSharp.dll" if exist "!RW_DIR!\\BepInEx\\utils\\HOOKS-Assembly-CSharp.dll" copy /Y "!RW_DIR!\\BepInEx\\utils\\HOOKS-Assembly-CSharp.dll" "refs\\" >nul
    if not exist "refs\\UnityEngine.dll" if exist "!RW_DIR!\\RainWorld_Data\\Managed\\UnityEngine.dll" copy /Y "!RW_DIR!\\RainWorld_Data\\Managed\\UnityEngine.dll" "refs\\" >nul
    if not exist "refs\\UnityEngine.CoreModule.dll" if exist "!RW_DIR!\\RainWorld_Data\\Managed\\UnityEngine.CoreModule.dll" copy /Y "!RW_DIR!\\RainWorld_Data\\Managed\\UnityEngine.CoreModule.dll" "refs\\" >nul
    if not exist "refs\\UnityEngine.JSONSerializeModule.dll" if exist "!RW_DIR!\\RainWorld_Data\\Managed\\UnityEngine.JSONSerializeModule.dll" copy /Y "!RW_DIR!\\RainWorld_Data\\Managed\\UnityEngine.JSONSerializeModule.dll" "refs\\" >nul
    if not exist "refs\\BepInEx.dll" if exist "!RW_DIR!\\BepInEx\\core\\BepInEx.dll" copy /Y "!RW_DIR!\\BepInEx\\core\\BepInEx.dll" "refs\\" >nul
)

set "HAS_AC=0"
if exist "refs\\PUBLIC-Assembly-CSharp.dll" set "HAS_AC=1"
if exist "refs\\Assembly-CSharp.dll" set "HAS_AC=1"

if "!HAS_AC!"=="0" (
    echo [!] Rain World DLLs not found in refs\\ folder.
    echo.
    echo Copy these 5 files into the "refs" folder next to build_mod.bat:
    echo   1. PUBLIC-Assembly-CSharp.dll ^(from Rain World\\BepInEx\\utils\\^) or Assembly-CSharp.dll
    echo   2. HOOKS-Assembly-CSharp.dll ^(from Rain World\\BepInEx\\plugins\\^)
    echo   3. UnityEngine.dll ^(from Rain World\\RainWorld_Data\\Managed\\^)
    echo   4. UnityEngine.CoreModule.dll ^(from Rain World\\RainWorld_Data\\Managed\\^)
    echo   5. UnityEngine.JSONSerializeModule.dll ^(from Rain World\\RainWorld_Data\\Managed\\^)
    echo   ^(Optional offline: BepInEx.dll from Rain World\\BepInEx\\core\\^)
    echo.
    pause
    exit /b 1
)

echo [1/3] Restoring packages...
dotnet restore "${assemblyName}.csproj" -p:RainWorldLibs="%CD%\\refs"
if errorlevel 1 (
    echo [ERROR] Restore failed!
    pause
    exit /b 1
)

echo [2/3] Compiling ${assemblyName}.dll (Release)...
dotnet build "${assemblyName}.csproj" -c Release --no-restore -p:RainWorldLibs="%CD%\\refs"
if errorlevel 1 (
    echo [ERROR] Build failed! Check C# compiler output above.
    pause
    exit /b 1
)

echo [3/3] Packaging mod into build_output\\${modId}\\ ...
set "OUT_DIR=build_output\\${modId}"
if exist "!OUT_DIR!" rmdir /s /q "!OUT_DIR!"
mkdir "!OUT_DIR!\\plugins"
copy /Y "bin\\Release\\${targetFramework}\\${assemblyName}.dll" "!OUT_DIR!\\plugins\\" >nul
if exist "bin\\Release\\${targetFramework}\\${assemblyName}.pdb" copy /Y "bin\\Release\\${targetFramework}\\${assemblyName}.pdb" "!OUT_DIR!\\plugins\\" >nul
copy /Y "modinfo.json" "!OUT_DIR!\\" >nul
if exist "thumbnail.png" copy /Y "thumbnail.png" "!OUT_DIR!\\" >nul
if exist "sprites" xcopy /E /I /Y "sprites" "!OUT_DIR!\\sprites\\" >nul
if exist "slugbase" xcopy /E /I /Y "slugbase" "!OUT_DIR!\\slugbase\\" >nul

if defined RW_DIR (
    set "GAME_MOD_DIR=!RW_DIR!\\RainWorld_Data\\StreamingAssets\\mods\\${modId}"
    echo.
    echo Installing directly into Rain World mods folder:
    echo   !GAME_MOD_DIR!
    if exist "!GAME_MOD_DIR!" rmdir /s /q "!GAME_MOD_DIR!"
    xcopy /E /I /Y "!OUT_DIR!" "!GAME_MOD_DIR!\\" >nul
    echo [DONE] Installed! Launch Rain World and enable "${modId}" in Remix.
) else (
    echo.
    echo [DONE] Built mod is ready in: %CD%\\!OUT_DIR!
    echo Copy the "${modId}" folder into:
    echo   Rain World\\RainWorld_Data\\StreamingAssets\\mods\\
)

echo.
pause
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
