@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo [1/4] Staging changes...
git add .

echo [2/4] Committing changes...
git commit -m "update notes"

echo [3/4] Pushing to remote repository...
git push

echo [4/4] Building and deploying to GitHub Pages...
call npm run deploy

echo.
echo Deployment process finished.
pause