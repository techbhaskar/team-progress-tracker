# Team Daily Progress Tracker (14-Member In-Office Team)

A lightweight, zero-build web application for tracking daily team progress, running a 14-member stand-up, managing a Kanban task board, and storing data in an Excel (`.xlsx`) workbook.

## Features

1. **Daily Update (Member Entry)**
   - Select team member name (14 members pre-configured across 3 pods; editable via **Team (14)**).
   - **Date is automatically locked to Today's Date**.
   - Add a **Task** with **multiple Sub-tasks** (`+ Add Sub-task`).
   - Each Sub-task tracks: **Sub-task Name**, **Start Date**, **End Date**, **Status** (`To Do`, `In Progress`, `In Review`, `Done`), and **Remarks**.
   - Inline editing for existing tasks and sub-tasks.

2. **Daily Stand-up (14-Member Group)**
   - Live KPIs: Updated Today (`X / 14`), In Progress, In Review, Done, Overdue.
   - Filter by Pod, Updated vs. Pending, or Search.
   - Highlights overdue sub-tasks and remarks for quick 15-minute stand-ups.

3. **Simple Task Board (Kanban)**
   - 4 columns: `To Do` | `In Progress` | `In Review` | `Done`.
   - Drag-and-drop cards between columns or change status from the dropdown.
   - Filter by Member, Pod, or Search.

4. **Excel (`.xlsx`) Storage**
   - **Link `.xlsx`** (Chrome/Edge): Open or create a local/OneDrive `.xlsx` file and save changes directly back to it.
   - **Export `.xlsx`** / **Import `.xlsx`**: Works in any browser; generates a 3-sheet workbook (`Team_Progress`, `Team_Roster`, `Daily_Summary`).
   - **Browser Auto-Save**: Changes also persist automatically in `localStorage`.

---

## Deploying to a Private GitHub Repo via GitHub Actions

> **Note on Private Repos & GitHub Pages:**
> - GitHub Pages on a **private repository** requires **GitHub Pro, Team, or Enterprise**.
> - Because your actual team data lives in your local/OneDrive `.xlsx` file (and `*.xlsx` is in `.gitignore`), no sensitive team data is committed to the website bundle.

### Steps

1. **Create a new Private Repository** on GitHub (e.g., `team-progress-tracker`).
2. **Push this folder** to `main`:
   ```bash
   cd team-progress-tracker
   git init
   git add .
   git commit -m "Initial commit: Team Daily Progress Tracker"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-private-repo>.git
   git push -u origin main
   ```
3. **Enable GitHub Pages with GitHub Actions**:
   - In your GitHub repo, go to **Settings → Pages**.
   - Under **Build and deployment → Source**, select **GitHub Actions**.
   - Push any commit (or run the workflow manually from the **Actions** tab).
   - Your site will be live at `https://<your-username>.github.io/<your-private-repo>/`.

## Running Locally (No Setup Needed)

Simply double-click `index.html` in Chrome or Edge, or serve it locally with any static server:
```bash
npx serve .
```
