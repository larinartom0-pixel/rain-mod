@echo off
setlocal EnableDelayedExpansion
chcp 65001 >nul
title RainForge Builder - LivingCycles v0.1.0

echo =====================================================
echo   RainForge Local Builder: LivingCycles v0.1.0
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

:: Check if user placed DLLs in here\ folder next to script
if exist "here\*.dll" (
    copy /Y "here\*.dll" "refs\" >nul 2>nul
)

:: Auto-detect Rain World Steam folder if refs are missing
set "RW_DIR="
for %%D in (
    "C:\Program Files (x86)\Steam\steamapps\common\Rain World"
    "C:\Program Files\Steam\steamapps\common\Rain World"
    "D:\SteamLibrary\steamapps\common\Rain World"
    "E:\SteamLibrary\steamapps\common\Rain World"
    "F:\SteamLibrary\steamapps\common\Rain World"
    "D:\Games\Rain World"
) do (
    if exist "%%~D\RainWorld_Data\Managed\UnityEngine.dll" (
        set "RW_DIR=%%~D"
    )
)

if defined RW_DIR (
    echo [OK] Found Rain World at: !RW_DIR!
    if not exist "refs\PUBLIC-Assembly-CSharp.dll" if exist "!RW_DIR!\BepInEx\utils\PUBLIC-Assembly-CSharp.dll" copy /Y "!RW_DIR!\BepInEx\utils\PUBLIC-Assembly-CSharp.dll" "refs\" >nul
    if not exist "refs\Assembly-CSharp.dll" if exist "!RW_DIR!\RainWorld_Data\Managed\Assembly-CSharp.dll" copy /Y "!RW_DIR!\RainWorld_Data\Managed\Assembly-CSharp.dll" "refs\" >nul
    if not exist "refs\HOOKS-Assembly-CSharp.dll" if exist "!RW_DIR!\BepInEx\plugins\HOOKS-Assembly-CSharp.dll" copy /Y "!RW_DIR!\BepInEx\plugins\HOOKS-Assembly-CSharp.dll" "refs\" >nul
    if not exist "refs\HOOKS-Assembly-CSharp.dll" if exist "!RW_DIR!\BepInEx\utils\HOOKS-Assembly-CSharp.dll" copy /Y "!RW_DIR!\BepInEx\utils\HOOKS-Assembly-CSharp.dll" "refs\" >nul
    if not exist "refs\UnityEngine.dll" if exist "!RW_DIR!\RainWorld_Data\Managed\UnityEngine.dll" copy /Y "!RW_DIR!\RainWorld_Data\Managed\UnityEngine.dll" "refs\" >nul
    if not exist "refs\UnityEngine.CoreModule.dll" if exist "!RW_DIR!\RainWorld_Data\Managed\UnityEngine.CoreModule.dll" copy /Y "!RW_DIR!\RainWorld_Data\Managed\UnityEngine.CoreModule.dll" "refs\" >nul
    if not exist "refs\UnityEngine.JSONSerializeModule.dll" if exist "!RW_DIR!\RainWorld_Data\Managed\UnityEngine.JSONSerializeModule.dll" copy /Y "!RW_DIR!\RainWorld_Data\Managed\UnityEngine.JSONSerializeModule.dll" "refs\" >nul
    if not exist "refs\BepInEx.dll" if exist "!RW_DIR!\BepInEx\core\BepInEx.dll" copy /Y "!RW_DIR!\BepInEx\core\BepInEx.dll" "refs\" >nul
)

set "HAS_AC=0"
if exist "refs\PUBLIC-Assembly-CSharp.dll" set "HAS_AC=1"
if exist "refs\Assembly-CSharp.dll" set "HAS_AC=1"

if "!HAS_AC!"=="0" (
    echo [!] Rain World DLLs not found in refs\ folder.
    echo.
    echo Copy these 5 files into the "refs" folder next to build_mod.bat:
    echo   1. PUBLIC-Assembly-CSharp.dll ^(from Rain World\BepInEx\utils\^) or Assembly-CSharp.dll
    echo   2. HOOKS-Assembly-CSharp.dll ^(from Rain World\BepInEx\plugins\^)
    echo   3. UnityEngine.dll ^(from Rain World\RainWorld_Data\Managed\^)
    echo   4. UnityEngine.CoreModule.dll ^(from Rain World\RainWorld_Data\Managed\^)
    echo   5. UnityEngine.JSONSerializeModule.dll ^(from Rain World\RainWorld_Data\Managed\^)
    echo   ^(Optional offline: BepInEx.dll from Rain World\BepInEx\core\^)
    echo.
    pause
    exit /b 1
)

echo [1/3] Restoring packages...
dotnet restore "LivingCycles.csproj" -p:RainWorldLibs="%CD%\refs"
if errorlevel 1 (
    echo [ERROR] Restore failed!
    pause
    exit /b 1
)

echo [2/3] Compiling LivingCycles.dll (Release)...
dotnet build "LivingCycles.csproj" -c Release --no-restore -p:RainWorldLibs="%CD%\refs"
if errorlevel 1 (
    echo [ERROR] Build failed! Check C# compiler output above.
    pause
    exit /b 1
)

echo [3/3] Packaging mod into build_output\living.cycles\ ...
set "OUT_DIR=build_output\living.cycles"
if exist "!OUT_DIR!" rmdir /s /q "!OUT_DIR!"
mkdir "!OUT_DIR!\plugins"
copy /Y "bin\Release\net48\LivingCycles.dll" "!OUT_DIR!\plugins\" >nul
if exist "bin\Release\net48\LivingCycles.pdb" copy /Y "bin\Release\net48\LivingCycles.pdb" "!OUT_DIR!\plugins\" >nul
copy /Y "modinfo.json" "!OUT_DIR!\" >nul
if exist "thumbnail.png" copy /Y "thumbnail.png" "!OUT_DIR!\" >nul
if exist "sprites" xcopy /E /I /Y "sprites" "!OUT_DIR!\sprites\" >nul
if exist "slugbase" xcopy /E /I /Y "slugbase" "!OUT_DIR!\slugbase\" >nul

if defined RW_DIR (
    set "GAME_MOD_DIR=!RW_DIR!\RainWorld_Data\StreamingAssets\mods\living.cycles"
    echo.
    echo Installing directly into Rain World mods folder:
    echo   !GAME_MOD_DIR!
    if exist "!GAME_MOD_DIR!" rmdir /s /q "!GAME_MOD_DIR!"
    xcopy /E /I /Y "!OUT_DIR!" "!GAME_MOD_DIR!\" >nul
    echo [DONE] Installed! Launch Rain World and enable "living.cycles" in Remix.
) else (
    echo.
    echo [DONE] Built mod is ready in: %CD%\!OUT_DIR!
    echo Copy the "living.cycles" folder into:
    echo   Rain World\RainWorld_Data\StreamingAssets\mods\
)

echo.
pause
