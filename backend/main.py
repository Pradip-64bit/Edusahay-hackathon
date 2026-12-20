import csv
import io
from typing import List

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.scoring import analyze_students, score_student

app = FastAPI(title="EduSahay API", version="1.0.0")

# Frontend runs on Live Server (5500). CORS lets browser call this API (8000).
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5000",
        "http://localhost:5000",
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://127.0.0.1:8000",
        "http://localhost:8000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class StudentIn(BaseModel):
    id: str
    attendance: float = Field(ge=0, le=100)
    marks: float = Field(ge=0, le=100)
    assignments: float = Field(ge=0, le=100)

@app.get("/")
def home():
    return {"message": "EduSahay FastAPI backend is running", "docs": "/docs"}

@app.get("/health")
def health():
    return {"status": "ok"}

@app.post("/api/score")
def score_one(student: StudentIn):
    return score_student(student.model_dump())

@app.post("/api/analyze")
def analyze(students: List[StudentIn]):
    results, summary = analyze_students([s.model_dump() for s in students])
    return {"summary": summary, "students": results}

@app.post("/api/analyze-csv")
async def analyze_csv(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a CSV file")
    text = (await file.read()).decode("utf-8-sig")
    rows = list(csv.DictReader(io.StringIO(text)))
    required = {"student_id", "attendance", "marks", "assignments"}
    if not rows or not required.issubset(rows[0].keys()):
        raise HTTPException(status_code=400, detail=f"CSV must contain columns: {', '.join(sorted(required))}")
    try:
        students = [{
            "id": row["student_id"],
            "attendance": float(row["attendance"]),
            "marks": float(row["marks"]),
            "assignments": float(row["assignments"]),
        } for row in rows]
        results, summary = analyze_students(students)
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return {"summary": summary, "students": results}
