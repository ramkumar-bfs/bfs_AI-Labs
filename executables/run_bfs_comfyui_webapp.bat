@echo off

REM === Start Django backend ===
start cmd /k "call C:\Users\ramkumar\Documents\ilam\bfs_AI-Labs\.venv\Scripts\activate && python C:\Users\ramkumar\Documents\ilam\bfs_AI-Labs\backend\manage.py runserver 10.10.3.62:8000"

REM === Start frontend ===
start cmd /k "cd /d C:\Users\ramkumar\Documents\ilam\bfs_AI-Labs\frontend && npm run dev -- --host"


