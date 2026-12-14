# Vihan Vidyapeeth × Vyut Notes — Pre-Board Result Portal (2026–27)

A fast, mobile-first **GitHub Pages + Google Sheets + Apps Script** web portal built for **Vihan Vidyapeeth** (Pakari, Vaina, Sagarpali, Ballia | CBSE Affiliation No. 2134827) so teachers can feed **Class X & Class XII Pre-Board 2026–27** marks from their phones or laptops while **Admin** and **Mr Gaurav** monitor class-wise master results in real time.

![Vihan Vidyapeeth x Vyut Notes](assets/vihan-x-vyut-banner.jpg)

---

## Features

- **Role-Based Login**: Each teacher signs in with their ID and `Vihan@<CBSE Subject Code>` password and sees only their assigned class(es) and subject(s).
- **Full Admin & Mr Gaurav Access**: Both `admin` (`Vihan@3625`) and `gaurav` (`Vihan@802`) can edit any subject, view the **Class-Wise Master Result Sheet**, track subject-wise feeding progress, export CSV, print official sheets, and inspect the **Audit Log**.
- **Fast Mobile & Desktop Marks Entry**: Live search, section filter, `Enter` / Arrow-key navigation, one-tap `AB` (Absent) button, CBSE max-marks validation, and bulk save directly to Google Sheets.
- **Zero Backend Hosting Cost**: Static frontend on **GitHub Pages** + serverless **Google Apps Script** API (`apps-script/Code.gs`) backed by Google Sheets.

---

## Login Credentials (`Teachers` Tab)

| Teacher / Account | Login ID | Role | Allowed Classes | Allowed Subjects | Password |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Admin (Principal / Exam Cell)** | `admin` | `ADMIN` | X, XII | All Subjects | `Vihan@3625` |
| **Mr Gaurav (IT)** | `gaurav` | `ADMIN` | X, XII | All Subjects (Full Admin) | `Vihan@802` |
| **Mr Alok (Hindi)** | `alok` | `TEACHER` | X, XII | Hindi | `Vihan@302` |
| **Mr Shashikant (Maths)** | `shashikant` | `TEACHER` | X, XII | Maths | `Vihan@041` |
| **Ms Priti (Biology / Science)** | `priti` | `TEACHER` | X, XII | Biology, Science | `Vihan@044` |
| **Ms Snehlata (English)** | `snehlata` | `TEACHER` | X, XII | English | `Vihan@301` |
| **Mr Nitish (Social Science)** | `nitish` | `TEACHER` | X | Social Science | `Vihan@087` |
| **Mr Nitin (Chemistry / Science)** | `nitin` | `TEACHER` | X, XII | Chemistry, Science | `Vihan@043` |
| **Mr Jitendra (Physics / Science)** | `jitendra` | `TEACHER` | X, XII | Physics, Science | `Vihan@042` |
| **Mr Umesh (Accountancy & BSt)** | `umesh` | `TEACHER` | XII | Accountancy, Business Studies | `Vihan@055` |
| **Mr Anuj (Economics)** | `anuj` | `TEACHER` | XII | Economics | `Vihan@030` |
| **Mr Shubham (Phy. Education)** | `shubham` | `TEACHER` | XII | Physical Education | `Vihan@048` |

> **Note:** All passwords and permissions are managed live from the `Teachers` tab in Google Sheets—you can change any password or subject mapping anytime without redeploying the frontend.

---

## 3-Step Deployment Guide

### Step 1 — Attach Apps Script to Your Google Sheet
1. Open your Google Sheet: **Vihan Vidyapeeth - Pre-Board Result 2026-27**.
2. Click **Extensions → Apps Script**.
3. Delete any default code in `Code.gs`, paste the entire content of `apps-script/Code.gs`, and click **Save**.
4. Click **Deploy → New deployment** → Select type **Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
5. Click **Deploy**, authorize permissions, and copy the generated **Web App URL** (`https://script.google.com/macros/s/.../exec`).

### Step 2 — Connect Frontend Config
1. Open `js/config.js`.
2. Replace `"PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE"` with your Web App URL.

### Step 3 — Push to GitHub & Enable GitHub Pages
```bash
git init
git add .
git commit -m "Initial commit: Vihan Vidyapeeth Pre-Board Result Portal"
git branch -M main
git remote add origin https://github.com/<your-username>/vihan-preboard-result-portal.git
git push -u origin main
```
Then open **Repository Settings → Pages → Branch: `main` / `/ (root)` → Save**. Your live portal URL will be ready in ~1 minute!

---

## Repository Structure

```text
vihan-preboard-result-portal/
├── index.html                  # Main SPA (Login, Marks Entry, Master Result, Audit Log)
├── css/
│   └── style.css               # Vyut Notes emerald + Vihan Vidyapeeth navy responsive UI
├── js/
│   ├── config.js               # Apps Script URL & subject metadata
│   └── app.js                  # Auth, bulk marks entry, validation, CSV export, print view
├── apps-script/
│   └── Code.gs                 # Google Apps Script JSON API for Google Sheets
├── assets/
│   ├── vyut-notes-logo.png     # Vyut Notes logo (from Google Drive)
│   ├── vihan-x-vyut-banner.jpg # Vihan Vidyapeeth x Vyut Notes banner
│   └── vihan-logo.png          # Vihan Vidyapeeth crest
├── .gitignore
└── README.md
```
