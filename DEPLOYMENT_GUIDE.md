# Deploying ScrapeLens (Neon + Render + Vercel)

ScrapeLens has three parts. Each one is hosted separately, and all three are free to start:

```
 Visitor's browser
        │
        ▼
 ┌──────────────┐   API calls    ┌──────────────────┐   SQL    ┌───────────────┐
 │  Vercel      │ ─────────────► │  Render          │ ───────► │  Neon         │
 │  (frontend)  │                │  (backend, Docker│          │  (PostgreSQL) │
 │  scraper-ui/ │                │   + Playwright)  │          │               │
 └──────────────┘                │  backend/        │          └───────────────┘
                                 └──────────────────┘
```

**Suggested names** (use the same name everywhere so it is easy to find things):

| Where | Name |
|---|---|
| GitHub repository | `ScrapeLens` |
| Neon project | `scrapelens` |
| Render web service | `scrapelens-api` |
| Vercel project | `scrapelens` |

> **Order matters.** Follow the steps in order. The backend needs the database first, and the
> frontend needs the backend's address.

---

## Before you start
- Your code is pushed to GitHub (on the branch you want to deploy, `main` or `main-deploy`).
- You have free accounts on [Neon](https://neon.tech), [Render](https://render.com) and
  [Vercel](https://vercel.com), each signed in with GitHub.
- Python is installed on your computer (you need it for two small commands below).

---

## Step 0 — Rename the GitHub repository (optional, do this first)
1. On GitHub open the repository → **Settings** → **General** → **Repository name**, type `ScrapeLens`,
   and click **Rename**.
2. GitHub keeps redirecting the old address, but update your computer so it uses the new one. In a
   terminal inside your project folder:
   ```
   git remote set-url origin https://github.com/<your-username>/ScrapeLens.git
   git remote -v
   ```
3. Optionally rename the project folder on your computer from `Web-Scraper` to `ScrapeLens`
   (close VS Code first, rename it, then reopen the new folder).
4. If Render or Vercel later say they cannot find the repository, open the service → **Settings** →
   reconnect the repository (see Steps 4 and 5).

---

## Step 1 — Database (Neon)
**Already have a Neon project?** Keep it. All users and job history stay as they are. To rename it:
Neon dashboard → your project → **Settings** → **General** → **Project name** → `scrapelens`.

**Starting fresh?**
1. Go to [neon.tech](https://neon.tech), sign in, click **Create project**, name it `scrapelens`, choose the
   region closest to your users, and create it.
2. On the project page click **Connect** (or open **Connection details**). Copy the connection string. It
   starts with `postgresql://` and ends with `?sslmode=require`.
3. Keep it somewhere private for the next steps. **Treat it like a password. Never put it in your code
   or in GitHub.**

The tables are created automatically the first time the backend (or the admin script below) connects.

---

## Step 2 — Make a strong SECRET_KEY
The `SECRET_KEY` signs every login. If it is weak or guessable, anyone could forge a login, including an
admin login. **The backend refuses to start on Render if it is shorter than 32 characters.**

Generate one on your computer:
```
python -c "import secrets; print(secrets.token_urlsafe(48))"
```
Copy the long text it prints. You will paste it into Render in Step 4.

> Changing the SECRET_KEY later signs everyone out. That is fine, it just means people log in again.

---

## Step 3 — Create your admin account on the live database
Do this **before** the backend goes public, so nobody else can register your admin email first.

Open a terminal in the **ScrapeLens `backend` folder** (not another project) and get ready to run the script:
```
cd d:\Study\Projects\Web-Scraper\backend
```
- **Command Prompt (cmd):** activate with `venv\Scripts\activate`, then use `python ...` below.
- **PowerShell:** no activation needed. Use `.\venv\Scripts\python.exe` wherever the commands below say `python`.
  (To activate instead, run `.\venv\Scripts\Activate.ps1`. PowerShell needs the leading `.\`.)

Point the terminal at your live database (only for this terminal window, nothing is saved):

- **Command Prompt (cmd):** `set "PG_DSN=postgresql://...your Neon connection string..."`  
  (keep the **quotation marks**. Neon strings contain `&`, which Command Prompt would otherwise cut off.)
- **PowerShell:** `$env:PG_DSN="postgresql://...your Neon connection string..."`

Create the new admin. It asks for the password, so you type it privately:
```
python scripts/make_admin.py sladmin@gmail.com
```

**Moving from an old admin?** Create the new one and remove the old one's admin access in one step:
```
python scripts/make_admin.py sladmin@gmail.com --revoke wsadmin@gmail.com
```

**Remove the old built-in test account** (it has a public password). Skip this if it does not exist:
```
python scripts/make_admin.py --delete Test@gmail.com
```
It asks you to type the email to confirm.

Useful extras:
| Goal | Command |
|---|---|
| Change an admin's password | `python scripts/make_admin.py sladmin@gmail.com --password "NewPassword"` |
| Remove admin access only | `python scripts/make_admin.py --revoke someone@email.com` |

The script never leaves the app with no admin, and refuses to delete the last admin.

Close the terminal (or run `set PG_DSN=` / `Remove-Item Env:PG_DSN`) when you are done.

---

## Step 4 — Backend on Render
1. Go to [render.com](https://render.com) → **New +** → **Web Service**.
2. Connect GitHub and choose the `ScrapeLens` repository.
3. Fill in the form:

   | Setting | Value |
   |---|---|
   | **Name** | `scrapelens-api` |
   | **Region** | Same region as your Neon database if you can |
   | **Branch** | `main` (or `main-deploy`) |
   | **Root Directory** | `backend` |
   | **Runtime / Language** | **Docker** (Render finds `backend/Dockerfile` itself) |
   | **Instance Type** | **Free** |

4. Scroll to **Environment Variables** → **Add Environment Variable**, and add:

   | Key | Value |
   |---|---|
   | `PG_DSN` | Your Neon connection string |
   | `SECRET_KEY` | The long text from Step 2 |
   | `ZIP_TTL_HOURS` | `24` (optional: how long download ZIPs are kept) |
   | `FRONTEND_ORIGINS` | Add this in Step 6, once you know your frontend address |

   **Do not add `SEED_TEST_USER`.** It creates a public test login and is for local use only.

5. Under **Advanced** set **Health Check Path** to `/api/health`.
6. Click **Create Web Service**. The first build takes several minutes because it installs a browser
   (Chromium) for scraping.
7. When the log shows the service is live, copy its address, for example
   `https://scrapelens-api.onrender.com`.
8. **Check it works:** open `https://scrapelens-api.onrender.com/api/health` in your browser. You should see
   `{"service":"scrapelens-api","status":"ok"}`.

**Already have a Render service?** You can reuse it:
- Open it → **Settings** → change the **Name** to `scrapelens-api`. Afterwards look at the address shown
  at the top of the page. If it did not change and you want the new name in the address, create a new
  service as above instead (the address is fixed when a service is created).
- Open **Environment**, update/add the variables above, then use **Manual Deploy → Deploy latest commit**.

**If the deploy fails** with `SECRET_KEY is missing or too weak`, the SECRET_KEY is shorter than 32
characters. Use the one from Step 2.

---

## Step 5 — Frontend on Vercel
1. Go to [vercel.com](https://vercel.com) → **Add New…** → **Project** → import the `ScrapeLens` repository.
2. Configure:

   | Setting | Value |
   |---|---|
   | **Project Name** | `scrapelens` |
   | **Framework Preset** | **Vite** |
   | **Root Directory** | `scraper-ui` (click **Edit** and choose the folder) |
   | **Build Command** | `npm run build` (default) |
   | **Output Directory** | `dist` (default) |

3. Open **Environment Variables** and add:

   | Name | Value |
   |---|---|
   | `VITE_API_BASE_URL` | Your Render address from Step 4, **with no slash at the end**, e.g. `https://scrapelens-api.onrender.com` |

4. Click **Deploy**. When it finishes you get an address like `https://scrapelens.vercel.app`.

> **Important:** the frontend reads `VITE_API_BASE_URL` when it is **built**. If you ever change it, you
> must **redeploy** (Deployments → the latest one → **⋯** → **Redeploy**). Changing it without
> redeploying does nothing.

**Renaming an existing Vercel project:** project → **Settings** → **General** → **Project Name**. Then open
**Settings** → **Domains** to see which addresses are active.

**Using your own domain (optional):** project → **Settings** → **Domains** → **Add**, type your domain,
and add the DNS records Vercel shows you at your domain provider. It can take a few minutes to start working.

---

## Step 6 — Tell the backend which website may use it
This stops other websites from calling your API.

1. Render → `scrapelens-api` → **Environment**.
2. Add `FRONTEND_ORIGINS` with your frontend address(es). **No slash at the end**, separated by commas if
   you have several:
   ```
   https://scrapelens.vercel.app,https://www.yourdomain.com
   ```
3. Save. Render redeploys automatically.

If you later add a custom domain, add it to this list too.

---

## Step 7 — Test everything
1. Open your frontend address. The landing page should say **ScrapeLens**.
2. Click **Get started**, create a normal test account, and sign in.
3. Run a small scrape (try `https://example.com`). Download the **ZIP** and the **Excel report**.
4. Sign out and sign in with your **admin** account. You should land on the **Admin** panel and see the
   test account you just made.
5. Sign in with the normal account again. It must **not** show any admin controls.

The first request after the site has been idle can take 30–60 seconds, because the free Render service
wakes up. That is normal.

---

## Step 8 — Keep the free backend awake (optional)
Render's free tier sleeps after about 15 minutes without visitors. To avoid the slow first request:
1. Create a free account at [uptimerobot.com](https://uptimerobot.com).
2. **Add New Monitor** → type **HTTP(s)** → URL `https://scrapelens-api.onrender.com/api/health` → interval
   **5 minutes**.

---

## Updating the app later
Push your changes to the branch Render and Vercel watch. Both redeploy automatically.
Your data is safe: users and job history live in Neon, not on Render or Vercel.

## Troubleshooting

| What you see | Why | Fix |
|---|---|---|
| **"Failed to fetch"** on login | The frontend cannot reach the backend | Check `VITE_API_BASE_URL` on Vercel (no slash, correct address) and **redeploy** |
| **`Unexpected token '<'…`** on login | The address points at something that is not the backend (a web page came back) | Fix `VITE_API_BASE_URL`; locally, make sure another app is not using port 5000 |
| Login works on one address but fails on another | `FRONTEND_ORIGINS` does not include that address | Add it (Step 6) |
| Backend crashes at start with `SECRET_KEY is missing or too weak` | The key is shorter than 32 characters | Use the key from Step 2 |
| First request is very slow | Free Render service was asleep | Wait a minute, or use Step 8 |
| "ZIP expired" in History | ZIPs are kept for 24 hours (and Render's free disk resets on restart) | Re-run the job. The text and Excel report are still available |
| Admin panel shows "Not allowed" | The account is not an admin | Run the `make_admin.py` command in Step 3 for that email |

## Limits of the free plans (good to know)
- **Render free:** sleeps when idle, 512 MB memory (very large sites may run out), and files on disk are
  not kept across restarts.
- **Neon free:** about 0.5 GB of storage. Job text and activity are small, so this lasts a long time.
- **Vercel free (Hobby):** for personal, non-commercial use.
