# Vihan Vidyapeeth × Vyut Notes — Pre-Board Result Portal (2026–27)

A fast, mobile-first **GitHub Pages + Google Sheets + Apps Script** web portal built for **Vihan Vidyapeeth** (Pakari, Vaina, Sagarpali, Ballia | CBSE Affiliation No. 2134827) so teachers can feed **Class X & Class XII Pre-Board 2026–27** marks from their phones or laptops while **Admin** and **Mr Gaurav** monitor class-wise master results in real time.

![Vihan Vidyapeeth x Vyut Notes](assets/vihan-x-vyut-banner.jpg)

---

## Features

- **Role-Based Login**: Each teacher signs in with their ID and `Vihan@<CBSE Subject Code>` password and sees only their assigned class(es) and subject(s).
- **Full Admin & Mr Gaurav Access**: Both `admin` (`Vihan@3625`) and `gaurav` (`Vihan@802`) can edit any subject, view the **Class-Wise Master Result Sheet**, track subject-wise feeding progress, export CSV, print official sheets, and inspect the **Audit Log**.
- **Fast Mobile & Desktop Marks Entry**: Live search, section filter, `Enter` / Arrow-key navigation, one-tap `AB` (Absent) button, CBSE max-marks validation, and bulk save directly to Google Sheets.
- **Zero Backend Hosting Cost**: Static frontend on **GitHub Pages** + serverless **Google Apps Script** API (`apps-script/Code.gs`) backed by Google Sheets.
