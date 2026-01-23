## Basilicfly AI Lab – ComfyUI Workflow Frontend

This project is a **Django + React** application that provides a clean UI for running **ComfyUI-based image workflows** (text‑to‑image etc.) behind a simple login.

- **Backend**: Django REST-style API (`backend/`) with session auth
- **Frontend**: React + Vite SPA (`frontend/`)
- **ComfyUI integration**: `bfs_comfyui_wrapper/` talks to a running ComfyUI server

For detailed, step‑by‑step setup on a new machine, see `INSTALLATION.md`.

---

### Quick start (development, on Windows/PowerShell)

From the project root (`bfs_comfy_app`):

#### 1. Python backend

```powershell
python -m venv .venv
.\.venv\Scripts\activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt

python backend\manage.py migrate
python backend\manage.py createsuperuser
python backend\manage.py runserver
```

The backend will be at `http://localhost:8000`.

#### 2. React frontend

Install Node.js LTS (includes npm), then:

```powershell
cd frontend
npm install
npm run dev
```

The frontend will be at `http://localhost:5173`.

You should now be able to:

- Open `http://localhost:5173`
- Log in with the Django user you created
- Navigate to **Image Generation** and run a prompt

---

### ComfyUI server

This app expects a **running ComfyUI server** that matches the configuration in `bfs_comfyui_wrapper/constants.py`.

At minimum:

- Start ComfyUI separately on the machine (or another machine reachable over the network)
- Update `bfs_comfyui_wrapper/constants.py` if your ComfyUI host/port is different
- Ensure the `text_to_image.json` workflow in `bfs_comfyui_wrapper/workflows/` is compatible with your ComfyUI install

If the ComfyUI server is offline or misconfigured, image generation endpoints will return clear error messages; see the `INSTALLATION.md` **Troubleshooting** section.

---

### More documentation

- **Installation & environment setup**: `INSTALLATION.md`
- **Backend**: Django project under `backend/`
- **Frontend**: React app under `frontend/`
- **ComfyUI integration**: package `bfs_comfyui_wrapper/`

These docs are written so you can copy the repo to another machine (or another OS) and bring it up quickly with consistent settings.
