# EduSahay — Student Support Radar

Student Academic Support and Performance Analysis System

Faculty upload student attendance, marks and assignment data (CSV or manual
entry). EduSahay classifies each student as Low / Moderate / High support
priority using transparent rules, explains the reason for every student,
shows a dashboard with charts, and suggests mentoring actions.

> Decision-support only: the system never makes automatic academic decisions.
> Sample data is synthetic and anonymized (Student ID only).

## Run it (no installation, works offline)
- Simplest: double-click `index.html`
- Team development: open this folder in VS Code → open `index.html` → **Go Live**
  (Live Server extension, http://127.0.0.1:5500)

## Team & file ownership
| Member | Owns |
|---|---|
| Pradip (Lead) | `js/scoring.js`, `js/app.js`, merging Pull Requests |
| Member 2 (UI/UX) | `index.html`, `css/styles.css`, `js/charts.js` |
| Member 3 (Data) | `js/data.js` |
| Member 4 (Insights) | `js/insights.js`, `data/sample.csv`, `presentation/` |

## Scoring rule (explainable, out of 100)
Attendance max 35 + Marks max 35 + Assignments max 30.
0–24 Low · 25–49 Moderate · 50–100 High. Reasons are shown per student.

## Tech stack (all free)
HTML, CSS, JavaScript · FastAPI (Python) · localStorage · GitHub + GitHub Pages · VS Code

## AI disclosure
AI tools were used for planning, starter setup, coding assistance and
documentation, All members can
explain the code in their own files.

## FastAPI backend (optional, linked)
Frontend on Live Server port 5500 calls FastAPI on port 8000 through `js/api-client.js`.
If FastAPI is not running, the dashboard automatically falls back to local JavaScript scoring.

Install once:
```powershell
python -m pip install -r requirements.txt
```

Run backend:
```powershell
python -m uvicorn backend.main:app --reload --port 8000
```

Then open `http://127.0.0.1:8000/docs` for API testing and run the frontend with Go Live.
Endpoints: `GET /health`, `POST /api/score`, `POST /api/analyze`, `POST /api/analyze-csv`.
