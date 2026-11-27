@echo off
chcp 65001 >nul
title hao的交互知识库 - 本地开发服务器
cd /d "%~dp0"

echo 正在启动 hao的交互知识库...
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:5173"
npm run dev -- --port 5173
pause
