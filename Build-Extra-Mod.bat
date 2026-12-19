@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Extra Mod 0.2.0 - Windows x64
pushd "%~dp0" || exit /b 1
set "PATH=%CD%\.build-tools\bin;%CD%\.build-tools\node-v22.19.0-win-x64;%USERPROFILE%\.bun\bin;%PATH%"
set "npm_config_cache=%CD%\.build-tools\npm-cache"
set "ELECTRON_BUILDER_CACHE=%CD%\.build-tools\eb-cache"
echo [1/4] Checking build tools for Extra Mod 0.2.0...
if not exist ".build-tools\bin" mkdir ".build-tools\bin"
if not exist ".build-tools\bin" goto failed
where bun.exe >nul 2>&1
if errorlevel 1 call :getbun
if errorlevel 1 goto failed
bun --version || goto failed
node -e "process.exit(parseInt(process.versions.node) > 22 || (parseInt(process.versions.node) === 22 && Number(process.versions.node.split('.')[1]) >= 12) ? 0 : 1)" >nul 2>&1
if errorlevel 1 call :getnode
if errorlevel 1 goto failed
where npx.cmd >nul 2>&1
if errorlevel 1 call :getnode
if errorlevel 1 goto failed
node --version || goto failed
echo [2/4] Installing project dependencies...
bun install || goto failed
echo [3/4] Building Extra Mod from the stable Windows client...
bun run start || goto failed
echo [4/4] Checking installer...
if not exist "release\Extra-Mod-Setup-0.2.0.exe" goto failed
echo.
echo SUCCESS: "%CD%\release\Extra-Mod-Setup-0.2.0.exe"
start "" explorer.exe "%CD%\release"
popd
pause
exit /b 0

:getbun
echo Downloading local Bun 1.3.9 from the npm registry...
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $d=(Invoke-RestMethod 'https://registry.npmjs.org/@oven%%2fbun-windows-x64-baseline/1.3.9' -TimeoutSec 45).dist; $p=Join-Path $PWD '.build-tools\bun.tgz'; Invoke-WebRequest -UseBasicParsing -Uri $d.tarball -OutFile $p -TimeoutSec 300; $hash=[Convert]::ToBase64String([Security.Cryptography.SHA512]::Create().ComputeHash([IO.File]::ReadAllBytes($p))); if ('sha512-'+$hash -cne $d.integrity) {throw 'Bun integrity check failed'}"
if errorlevel 1 exit /b 1
tar.exe -xzf ".build-tools\bun.tgz" -C ".build-tools" --strip-components 1 package/bin/bun.exe
if errorlevel 1 exit /b 1
if not exist ".build-tools\bin\bun.exe" exit /b 1
exit /b 0

:getnode
echo Downloading local Node.js 22.19.0 from nodejs.org...
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference='Stop'; $ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; $url='https://nodejs.org/dist/v22.19.0/'; $name='node-v22.19.0-win-x64.zip'; $p=Join-Path $PWD '.build-tools\node.zip'; $s=(Invoke-WebRequest -UseBasicParsing ($url+'SHASUMS256.txt') -TimeoutSec 45).Content; Invoke-WebRequest -UseBasicParsing ($url+$name) -OutFile $p -TimeoutSec 300; $hash=(Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash; if (-not $s.Contains($hash.ToLowerInvariant()+'  '+$name)) {throw 'Node integrity check failed'}; Expand-Archive -LiteralPath $p -DestinationPath '.build-tools' -Force"
exit /b %errorlevel%

:failed
echo.
echo BUILD FAILED. See the error above.
if exist "release\current.txt" echo Use Start-Extra-Mod.bat to launch the last complete portable build.
echo The installer was not updated successfully.
popd
pause
exit /b 1
