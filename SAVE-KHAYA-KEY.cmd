@echo off
title Save the Khaya key
where node >nul 2>nul || (echo Node.js was not found on this PC. & pause & exit /b 1)
node "%~dp0scripts\save-khaya-key.mjs"
pause
