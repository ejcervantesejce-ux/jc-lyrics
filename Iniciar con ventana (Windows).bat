@echo off
title J.C. Lyrics
cd /d "%~dp0"
where node >nul 2>nul || (echo Falta instalar Node.js: https://nodejs.org & pause & exit /b)
node server.js
pause
