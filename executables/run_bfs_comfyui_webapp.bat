@echo off

REM === Start Django backend ===
start cmd /k "call C:\Users\pipeline\Documents\development\comfyui_webapp\.venv\Scripts\activate && python C:\Users\pipeline\Documents\development\comfyui_webapp\bfs_AI-Labs\backend\manage.py runserver 10.10.3.62:8000"

REM === Start frontend ===
start cmd /k "cd /d C:\Users\pipeline\Documents\development\comfyui_webapp\bfs_AI-Labs\frontend && npm run dev -- --host"


