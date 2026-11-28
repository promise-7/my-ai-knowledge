@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动 hao的交互知识库...
start "My_AI_Knowledge_Server" cmd /k "npm run dev -- --host"
timeout /t 3 /nobreak >nul
start "" "http://127.0.0.1:5173/my-ai-knowledge/"
exit