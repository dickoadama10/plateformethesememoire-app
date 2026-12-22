@echo off
setlocal
cd /d "%~dp0"

where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo Node.js et npm sont requis pour lancer SavoirCI.
  echo Installez Node.js, puis relancez ce fichier.
  pause
  exit /b 1
)

if not exist "node_modules\vite\bin\vite.js" (
  echo Les dependances du projet ne sont pas installees.
  echo Dans ce dossier, executez : npm install
  pause
  exit /b 1
)

echo Demarrage de SavoirCI dans votre navigateur...
npm.cmd run dev -- --open
pause
