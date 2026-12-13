# ScrapeLens - Setup Guide

Follow this guide to easily set up and run the ScrapeLens application on any new laptop or computer.

---

## 📌 1. System Requirements
Before starting, ensure the following software is installed on your new machine:
1. **Node.js (v20 or higher)**: Required for the React frontend.
   - Download: [nodejs.org](https://nodejs.org/) (Choose the LTS version)
2. **Python (v3.10 or higher)**: Required for the backend.
   - Download: [python.org](https://www.python.org/downloads/)
3. **PostgreSQL**: Required for the database (user accounts & scraping history).
   - Download: [EnterpriseDB PostgreSQL Installer](https://www.enterprisedb.com/downloads/postgres-postgresql-downloads)
   - *Note: Remember the superuser password you create during installation! (Recommended: `postgres`)*

---

## 🗄️ 2. Database Configuration
Once PostgreSQL is installed:
1. Open **pgAdmin 4** (installed alongside PostgreSQL).
2. Enter your master password.
3. On the left sidebar, expand **Servers** -> **PostgreSQL**.
4. Right-click on **Databases**, select **Create** -> **Database...**
5. Name the database exactly: **`scrape_lens`**
6. Click **Save**.

---

## ⚙️ 3. Backend Setup (Python)

1. Open your terminal or command prompt and navigate to the `backend` folder:
   ```powershell
   cd path\to\ScrapeLens\backend
   ```

2. **Configure Environment Variables**:
   Create a file named `.env` inside the `backend` folder and add the following:
   ```env
   PG_HOST=localhost
   PG_PORT=5432
   PG_DB=scrape_lens
   PG_USER=postgres
   PG_PASSWORD=postgres   # Change this if you used a different password during PostgreSQL install
   SECRET_KEY=my-super-secret-jwt-key
   ```

3. **Create & Activate Virtual Environment**:
   ```powershell
   python -m venv venv
   .\venv\Scripts\activate
   ```

4. **Install Dependencies**:
   ```powershell
   pip install -r requirements.txt
   playwright install
   ```

5. **Start the Server**:
   ```powershell
   python app.py
   ```
   *The backend automatically creates and updates the database tables. There is no default login: you create your own account in the next step.*

---

## 🎨 4. Frontend Setup (React)

1. Open a **new** terminal and navigate to the `scraper-ui` folder:
   ```powershell
   cd path\to\ScrapeLens\scraper-ui
   ```

2. **Install Node Dependencies**:
   ```powershell
   npm install
   ```

3. **Start the Frontend**:
   ```powershell
   npm run dev
   ```

---

## 🎉 5. Login & Verification
Open your browser at `http://localhost:5173`.

1. Click **Create account** and register with your own email and a password.
2. Sign in. You can now scrape websites.
3. ScrapeLens is now running and ready to scrape!

> **Admin panel (optional):** to see who uses your app, create an admin account with  
> `python scripts/make_admin.py your-admin@email.com` (run from the `backend` folder). Admin accounts only see the admin side.
