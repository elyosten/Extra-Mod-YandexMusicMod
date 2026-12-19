@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Extra Mod 0.2.0 - Windows x64
pushd "%~dp0" || exit /b 1
set "PATH=%CD%\.build-tools\bin;%CD%\.build-tools\node-v22.19.0-win-x64;%USERPROFILE%\.bun\bin;%PATH%"
set "npm_config_cache=%CD%\.build-tools\npm-cache"
set "ELECTRON_BUILDER_CACHE=%CD%\.build-tools\eb-cache"
if not exist "release\current.txt" goto missing
set /p "folder="<"release\current.txt"
if not exist "release\%folder%\resources\app.asar" goto missing
if not exist ".versions\5.132.0\mod\package.json" goto missing
pushd ".versions\5.132.0\mod" || goto missing
call npx.cmd --yes electron-builder@26.0.12 --prepackaged "..\..\..\release\%folder%" --win nsis --x64 --publish never
if errorlevel 1 goto failed
copy /Y "dist\Extra-Mod-Setup-0.2.0.exe" "..\..\..\release\Extra-Mod-Setup-0.2.0.exe" || goto failed
popd
echo Installer ready in release.
popd
pause
exit /b 0
:failed
popd
echo Installer failed. The portable application is still available.
popd
pause
exit /b 1
:missing
echo Run Build-Extra-Mod.bat first.
popd
pause
exit /b 1
