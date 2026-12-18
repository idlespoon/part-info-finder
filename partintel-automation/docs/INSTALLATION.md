# Installation — PartIntel Automation (n8n) Build 0.1.0

## Critical: where to install

This pack was prepared on a **Cursor Cloud Agent remote Linux VM**, not your personal PC.

**Do not assume Docker was installed for you.** Run these steps on your **local development machine** (Windows with Docker Desktop recommended).

## Prerequisites (local machine)

- ~4 GB free RAM, ~10 GB free disk
- For Windows: Windows 10/11 + WSL2 + hardware virtualization enabled in BIOS/UEFI
- Docker Desktop (Windows/macOS) or Docker Engine + Compose plugin (Linux)

## 1. Install Docker Desktop (Windows)

1. Download the official installer: https://docs.docker.com/desktop/setup/install/windows-install/  
2. Install with the **WSL2** backend.  
3. Restart if prompted.  
4. Open Docker Desktop and wait until it shows **Running**.

Validate in PowerShell:

```powershell
docker --version
docker compose version
docker info
docker run --rm hello-world
```

If any command fails, fix Docker Desktop / WSL2 before continuing.

## 2. Place this project

Copy the entire `partintel-automation` folder to a local path, for example:

`D:\Program Files (x86)\Grok\Projects\Big Business\partintel-automation`

or a shorter path without spaces if you prefer:

`C:\Users\<you>\dev\partintel-automation`

## 3. Create secrets

PowerShell (from the project folder):

```powershell
cd path\to\partintel-automation
powershell -ExecutionPolicy Bypass -File .\scripts\generate-env.ps1
```

macOS/Linux/WSL:

```bash
cd path/to/partintel-automation
chmod +x scripts/*.sh
./scripts/generate-env.sh
```

This creates `.env` with `N8N_ENCRYPTION_KEY` (not printed). Store a backup of that key in your password manager.

## 4. Start n8n

```powershell
docker compose pull
docker compose up -d
docker compose ps
docker compose logs -f --tail=50
```

Open: http://127.0.0.1:5679  

Complete the **owner account setup** in the browser yourself. Do not share that password with the agent.

## 5. Import health-check workflow

1. In n8n: **Workflows → Import from File**  
2. Select `workflows/partintel-automation-health-check.json`  
3. Open **PartIntel - Automation Health Check**  
4. Click **Execute workflow**  
5. Confirm JSON output `status: "success"`

## 6. Verify persistence

```powershell
docker compose restart
```

Confirm the workflow and owner account remain after restart.

## 7. Stop / start

```powershell
docker compose stop
docker compose start
# or
docker compose down   # keeps named volume partintel_n8n_data
```

## What this pack does NOT do

- Install Docker on the cloud agent VM  
- Expose n8n publicly  
- Connect to PartIntel Neon production  
- Enable paid AI nodes or public webhooks  
- Create your admin password
