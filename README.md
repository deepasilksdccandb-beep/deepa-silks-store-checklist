# Deepa Silks — Store Operations Checklist

A daily store-operations checklist for **Deepa Silks, Dharmapuri**. Staff sign in with a PIN
and complete their assigned tasks, with photos where required. Admins track completion,
missed tasks, remarks and photos.

- **Frontend:** static HTML/CSS/JS on GitHub Pages
- **Backend:** Google Apps Script
- **Data:** Google Sheets, with photos in a private Google Drive folder

## Features

- PIN login, with admin access checked on the server
- Role-based task lists
- Yes/No, rating, photo and text tasks
- Daily, Weekly (Fridays) and Monthly (28th) frequency
- Staff can use **Download PDF report** after completing their checklist
- Admin page: overview, tasks, staff, photos and settings
- Overview: performance charts for any period and floor, with a one-page PDF (Admin and Super Admin)
- A position with no active person is not counted as missed

## Google Sheet

| Tab | Holds |
|---|---|
| `Users` | Name, PIN, Role, Active, Access, Floor |
| `Checklist_Config` | Tasks, assigned role, type, frequency |
| `Submissions` | Every entry staff submit |
| `Settings` | Store name, location, opening and closing time, `No_Data_Dates` |
| `Staff_History` | When each person was switched on or off (created by the app) |

- `Access` (Staff, Admin, Super Admin) decides who opens the admin page. If blank, only the role `Admin` does.
- Switch people on or off from the app, so that old reports stay the same.
- `No_Data_Dates` lists days with no records, such as `2026-12-26 to 2026-12-29`. They are not counted as missed.
- A task with a role is shown only to users with that role. Leave it empty to show it to everyone.
- To reset a PIN, type a new 4-digit number (not starting with 0). Use a different PIN for each person.
  It is scrambled at that person's first login.

## Setup

Apps Script needs `backend/DEEPA_BACKEND.gs`, `backend/deepa-core.gs` and
`backend/appsscript.json`, with these Script Properties:

| Property | Value |
|---|---|
| `SS_ID` | Google Sheet ID |
| `PHOTO_FOLDER_ID` | Drive folder ID for photos |

Deploy as a web app (execute as **Me**, access **Anyone**). Save the web app URL as the
GitHub Actions variable `DEEPA_API_ENDPOINT`, then run **Test and Deploy to GitHub Pages**.

Never commit PINs, sheet IDs or folder IDs to this repository.

## Development

Needs Node 18.17 or later.

```
npm run lint
npm test
npm run build
```

To change the footer logo, replace `images/cb-logo.png` with a transparent PNG.

## More

See [docs/](docs/) for architecture, API, security, deployment and troubleshooting.
