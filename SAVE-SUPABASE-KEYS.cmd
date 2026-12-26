@echo off
title Connect this PC to the live database
where node >nul 2>nul || (echo Node.js was not found on this PC. & pause & exit /b 1)
node "%~dp0scripts\save-supabase-keys.mjs"
pause
