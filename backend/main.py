"""EduSahay FastAPI backend connected to Rishi's data pipeline.

Copy this file's contents into backend/main.py on the
rishi-features-dec21 branch after backend/pipeline.py and
backend/ml_model.py are present. It keeps Pradeep's current
endpoint names so the existing frontend does not need to change:

GET  /
GET  /health
POST /api/score
POST /api/analyze
POST /api/analyze-csv
"""

import io
from typing import List, Optional

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.ml_model import add_ml_predictions, model_accuracy
from backend.pipeline import (
    analyse_students,
    assignment_points,
    attendance_points,
    marks_points,
)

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


SUBJECT_FIELDS = ["maths", "science", "hindi", "english", "marathi"]


class StudentIn(BaseModel):
    id: str
    attendance: float = Field(ge=0, le=100)
    marks: float = Field(ge=0, le=100)
    assignments: float = Field(ge=0, le=100)
    maths: Optional[float] = Field(default=None, ge=0, le=100)
    science: Optional[float] = Field(default=None, ge=0, le=100)
    hindi: Optional[float] = Field(default=None, ge=0, le=100)
    english: Optional[float] = Field(default=None, ge=0, le=100)
    marathi: Optional[float] = Field(default=None, ge=0, le=100)


def student_to_row(student):
    row = {
        "student_id": student.id,
        "attendance": student.attendance,
        "marks": student.marks,
        "assignments": student.assignments,
    }
    for subject in SUBJECT_FIELDS:
        row[subject] = getattr(student, subject)
    return row


def clean_number(value):
    """JSON-safe number: NaN/None becomes None."""
    if value is None or pd.isna(value):
        return None
    return float(value)


def run_pipeline(df: pd.DataFrame):
    """Run Rishi's pipeline and convert output to the frontend format."""
    try:
        analysed, pipeline_summary = analyse_students(df)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    # ML second opinion. Rule-based category stays primary.
    analysed = add_ml_predictions(analysed)

    # Help-first order: highest support score first.
    analysed = analysed.sort_values("score", ascending=False)

    students = []
    for row in analysed.to_dict(orient="records"):
        students.append(
            {
                # Existing frontend uses "id".
                "id": row["student_id"],
                "student_id": row["student_id"],
                "attendance": float(row["attendance"]),
                "marks": float(row["marks"]),
                "assignments": float(row["assignments"]),
                "score": int(row["score"]),
                "category": row["category"],
                "category_label": f"{row['category']} Support Priority",
                "breakdown": {
                    "attendance": attendance_points(row["attendance"]),
                    "marks": marks_points(row["marks"]),
                    "assignments": assignment_points(row["assignments"]),
                },
                "reasons": row["reasons"],
                "suggested_action": row["suggested_action"],
                "ml_category": row["ml_category"],
                "ml_confidence": clean_number(row["ml_confidence"]),
                "model_agrees": bool(row["model_agrees"]),
                "maths": clean_number(row.get("maths")),
                "science": clean_number(row.get("science")),
                "hindi": clean_number(row.get("hindi")),
                "english": clean_number(row.get("english")),
                "marathi": clean_number(row.get("marathi")),
                "subject_grades": row.get("subject_grades") or {},
                "weakest_subject": row.get("weakest_subject"),
                "strongest_subject": row.get("strongest_subject"),
            }
        )

    # Existing frontend uses total/low/moderate/high.
    # Extra KPI fields come from Rishi's pipeline summary.
    summary = {
        "total": pipeline_summary["total_students"],
        "low": pipeline_summary["low_count"],
        "moderate": pipeline_summary["moderate_count"],
        "high": pipeline_summary["high_count"],
        "total_students": pipeline_summary["total_students"],
        "low_count": pipeline_summary["low_count"],
        "moderate_count": pipeline_summary["moderate_count"],
        "high_count": pipeline_summary["high_count"],
        "average_attendance": pipeline_summary["average_attendance"],
        "average_marks": pipeline_summary["average_marks"],
        "average_assignment_completion": pipeline_summary[
            "average_assignment_completion"
        ],
        # Accuracy on held-out synthetic test data (not real students).
        "model_accuracy": model_accuracy(),
        "ml_agree_count": int(analysed["model_agrees"].sum())
        if not analysed.empty
        else 0,
        "subject_averages": pipeline_summary.get("subject_averages", {}),
        "subject_counts": pipeline_summary.get("subject_counts", {}),
        "grade_distribution": pipeline_summary.get("grade_distribution", {}),
        "overall_grade_distribution": pipeline_summary.get(
            "overall_grade_distribution", {}
        ),
        "weakest_subject_class": pipeline_summary.get("weakest_subject_class"),
        "strongest_subject_class": pipeline_summary.get("strongest_subject_class"),
        "has_subject_data": pipeline_summary.get("has_subject_data", False),
    }

    return {"summary": summary, "students": students}


@app.get("/")
def home():
    return {"message": "EduSahay FastAPI backend is running", "docs": "/docs"}


@app.get("/health")
def health():
    return {"status": "ok", "pipeline": "backend.pipeline.analyse_students"}


@app.post("/api/score")
def score_one(student: StudentIn):
    df = pd.DataFrame([student_to_row(student)])
    result = run_pipeline(df)
    return result["students"][0]


@app.post("/api/analyze")
def analyze(students: List[StudentIn]):
    df = pd.DataFrame([student_to_row(student) for student in students])
    return run_pipeline(df)


@app.post("/api/analyze-csv")
async def analyze_csv(file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a CSV file")

    contents = await file.read()
    try:
        df = pd.read_csv(io.BytesIO(contents))
    except Exception as exc:
        raise HTTPException(
            status_code=400, detail="Could not read the uploaded CSV file"
        ) from exc

    return run_pipeline(df)
