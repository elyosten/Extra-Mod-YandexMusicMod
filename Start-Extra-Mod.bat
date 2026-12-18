@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Extra Mod 0.1.0
pushd "%~dp0release\Extra-Mod-0.1.0-win-x64" || goto missing
if not exist "Extra Mod.exe" goto missing
if not exist "resources\app.asar" goto missing
start "" /wait "Extra Mod.exe"
set "result=%errorlevel%"
popd
if "%result%"=="0" exit /b 0
echo Extra Mod exited with code %result%.
pause
exit /b %result%

:missing
echo Could not find the application. Run Build-Extra-Mod.bat first.
pause
exit /b 1
