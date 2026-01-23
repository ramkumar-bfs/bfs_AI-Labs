## Installation & Deployment Guide – Basilicfly AI Lab

This document explains how to set up the **Basilicfly AI Lab** app on a new machine (Windows, macOS, or Linux), including the Django backend, React frontend, and ComfyUI integration.

---

### 1. Prerequisites

- **Python**: 3.10+ (3.11/3.12 also fine)
- **Node.js**: LTS version (18+ recommended) with `npm`
- **Git**: to clone or update the repository
- **ComfyUI server**:
  - A working ComfyUI installation (local or remote)
  - HTTP API and WebSocket endpoints enabled (standard ComfyUI behavior)

> All commands below assume the project root directory is `bfs_comfy_app`.

---

### 2. Clone or copy the project

If using Git:

```bash
git clone <your-repo-url> bfs_comfy_app
cd bfs_comfy_app
```

If you received a ZIP or folder copy, simply place it on the target machine and `cd` into it.

---

### 3. Python virtual environment & backend dependencies

Create and activate a virtual environment, then install dependencies.

#### Windows (PowerShell)

```powershell
cd bfs_comfy_app
python -m venv .venv
.\.venv\Scripts\activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

#### macOS / Linux

```bash
cd bfs_comfy_app
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
```

This installs:

- `django`
- `django-cors-headers`
- `websocket-client`
- any other backend dependencies required by `bfs_comfyui_wrapper`

---

### 4. Configure ComfyUI integration

The Django backend uses `bfs_comfyui_wrapper` to talk to a running ComfyUI instance.

1. Open `bfs_comfyui_wrapper/constants.py`.
2. Check and, if necessary, update:
   - ComfyUI **HTTP** endpoint (e.g. `http://127.0.0.1:8188`)
   - ComfyUI **WebSocket** endpoint (e.g. `ws://127.0.0.1:8188/ws`)
3. Ensure ComfyUI is configured and running with access to the workflow JSON file:
   - `bfs_comfyui_wrapper/workflows/text_to_image.json`

You can verify connectivity later using the Django diagnostic endpoints:

- `GET /api/image/check-imports/`
- `GET /api/image/check-server/`

---

### 5. Initialize the Django backend

With the virtual environment active and from the project root:

```bash
python backend/manage.py migrate
python backend/manage.py createsuperuser   # follow the prompts
```

> `db.sqlite3` (the default SQLite database) will be created in `backend/` if it does not already exist.

Now start the development server:

```bash
python backend/manage.py runserver
```

The backend should be available at `http://localhost:8000`.

---

### 6. Frontend (React + Vite) setup

From the project root:

```bash
cd frontend
npm install
npm run dev
```

By default, the React dev server runs at:

- `http://localhost:5173`

The Vite config is already wired to proxy `/api` calls to the Django backend on `http://localhost:8000`, and CORS/CSRF are configured in `backend/config/settings.py` for this origin.

---

### 7. Logging in and using the app

1. Ensure **both** servers are running:
   - Django: `http://localhost:8000`
   - React: `http://localhost:5173`
2. Open the frontend in a browser: `http://localhost:5173`.
3. Log in using the Django superuser (or any staff/user you created).
4. Navigate via the sidebar:
   - **Home**: Overview and ComfyUI workflow description
   - **Workflow → Image Generation**: text‑to‑image interface
5. On the **Image Generation** page:
   - Enter a prompt and click **Generate**
   - A progress bar will show generation status
   - The generated image will appear when finished
   - Progress is persisted using `localStorage` so you can navigate away and back

---

### 8. Running against a remote ComfyUI server

If ComfyUI is not on the same machine:

1. In `bfs_comfyui_wrapper/constants.py`, set the host to the remote machine’s IP or hostname.
2. Make sure:
   - The Django backend can reach the ComfyUI port (firewall rules, VPN, etc.).
   - The workflow JSON (`text_to_image.json`) matches the remote ComfyUI configuration.

If the connection fails, the `/api/image/check-server/` endpoint will report details such as:

- Connection refused / timeout
- Wrong URL/port

---

### 9. Production notes (high level)

For a real deployment (beyond local dev), you should:

- Use a production‑grade WSGI/ASGI server for Django (e.g. `gunicorn` or `uvicorn` behind Nginx/Apache).
- Serve the frontend as a static build:
  ```bash
  cd frontend
  npm run build
  ```
  Then serve the built files from `frontend/dist` via Nginx/Apache or a CDN.
- Configure `ALLOWED_HOSTS`, HTTPS, and any required environment variables.
- Consider moving job state from in‑memory dictionaries to Redis or another persistent store.

These steps will depend on your specific infrastructure (Docker, bare metal, cloud VM, etc.).

---

### 10. Troubleshooting

**Common issues:**

- **`ModuleNotFoundError: websocket`**  
  Ensure the virtual environment is active and `websocket-client` is installed via `requirements.txt`.

- **ComfyUI connection errors (`WinError 10061`, `Connection refused`, `timeout`)**  
  - Check that ComfyUI is running.
  - Verify host/port in `bfs_comfyui_wrapper/constants.py`.
  - Use `/api/image/check-server/` to test connectivity.

- **HTTP 400 / workflow errors from ComfyUI**  
  - Ensure `text_to_image.json` matches your ComfyUI version and models.
  - The backend attempts to inject the prompt into nodes with `text`/`prompt` inputs; if your workflow differs heavily, adjust the JSON or the wrapper.

- **Frontend cannot log in / CSRF issues**  
  - Confirm CORS and CSRF settings in `backend/config/settings.py` (`CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`) include your frontend URL.
  - Access the backend with a browser and ensure cookies are being set.

If you need to move this app to multiple machines, repeat the steps in sections 2–8 on each machine, adjusting only:

- Python/Node installation paths
- ComfyUI server URL
- Any environment‑specific Django settings (e.g. `ALLOWED_HOSTS`).

