"""EduSahay data pipeline.

Input columns: student_id, attendance, marks, assignments
Output: (analysed_df, summary)

Score is a support-priority score: higher means the student needs
more support. Attendance max 35 + Marks max 35 + Assignments max 30.
"""

import pandas as pd


def clean_students(df):
    df = df.copy()
    df.columns = [str(c).strip().lower() for c in df.columns]

    required = ["student_id", "attendance", "marks", "assignments"]
    missing_cols = [c for c in required if c not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing columns: {missing_cols}")

    df = df[required].copy()

    df["student_id"] = df["student_id"].astype(str).str.strip()
    df = df[(df["student_id"] != "") & (df["student_id"].str.lower() != "nan")]
    df = df.drop_duplicates(subset="student_id", keep="first")

    for col in ["attendance", "marks", "assignments"]:
        df[col] = pd.to_numeric(
            df[col].astype(str).str.replace("%", "", regex=False).str.strip(),
            errors="coerce",
        )

    df = df.dropna(subset=["attendance", "marks", "assignments"])
    df = df[
        (df[["attendance", "marks", "assignments"]] >= 0).all(axis=1)
        & (df[["attendance", "marks", "assignments"]] <= 100).all(axis=1)
    ]

    return df.reset_index(drop=True)


def attendance_points(value):
    return 35 if value < 65 else 20 if value < 75 else 10 if value < 85 else 0


def marks_points(value):
    return 35 if value < 40 else 20 if value < 55 else 10 if value < 70 else 0


def assignment_points(value):
    return 30 if value < 50 else 18 if value < 70 else 8 if value < 85 else 0


def category(score):
    return "Low" if score <= 24 else "Moderate" if score <= 49 else "High"


def student_reasons(row):
    reasons = []
    attendance = row["attendance"]
    marks = row["marks"]
    assignments = row["assignments"]

    if attendance < 65:
        reasons.append(f"Attendance below 65% ({attendance:g}%)")
    elif attendance < 75:
        reasons.append(f"Attendance below 75% ({attendance:g}%)")
    elif attendance < 85:
        reasons.append(f"Attendance needs improvement ({attendance:g}%)")

    if marks < 40:
        reasons.append(f"Marks below passing level ({marks:g})")
    elif marks < 55:
        reasons.append(f"Low marks ({marks:g})")
    elif marks < 70:
        reasons.append(f"Marks need improvement ({marks:g})")

    if assignments < 50:
        reasons.append(f"Most assignments incomplete ({assignments:g}% submitted)")
    elif assignments < 70:
        reasons.append(f"Assignments incomplete ({assignments:g}% submitted)")
    elif assignments < 85:
        reasons.append(f"Some assignments pending ({assignments:g}% submitted)")

    if not reasons:
        reasons.append("Performing well in all areas")

    return reasons


def suggested_action(student_category):
    if student_category == "High":
        return "Assign a mentor and review progress weekly."
    if student_category == "Moderate":
        return "Schedule a mentoring check-in this week."
    return "Continue normal monitoring."


def analyse_students(df):
    analysed = clean_students(df)

    if analysed.empty:
        summary = {
            "total_students": 0,
            "low_count": 0,
            "moderate_count": 0,
            "high_count": 0,
            "average_attendance": 0.0,
            "average_marks": 0.0,
            "average_assignment_completion": 0.0,
        }
        analysed["score"] = pd.Series(dtype=int)
        analysed["category"] = pd.Series(dtype=str)
        analysed["reasons"] = pd.Series(dtype=object)
        analysed["suggested_action"] = pd.Series(dtype=str)
        return analysed, summary

    analysed["score"] = analysed.apply(
        lambda row: (
            attendance_points(row["attendance"])
            + marks_points(row["marks"])
            + assignment_points(row["assignments"])
        ),
        axis=1,
    )
    analysed["score"] = analysed["score"].astype(int)
    analysed["category"] = analysed["score"].apply(category)
    analysed["reasons"] = analysed.apply(student_reasons, axis=1)
    analysed["suggested_action"] = analysed["category"].apply(suggested_action)

    summary = {
        "total_students": len(analysed),
        "low_count": int((analysed["category"] == "Low").sum()),
        "moderate_count": int((analysed["category"] == "Moderate").sum()),
        "high_count": int((analysed["category"] == "High").sum()),
        "average_attendance": round(float(analysed["attendance"].mean()), 2),
        "average_marks": round(float(analysed["marks"].mean()), 2),
        "average_assignment_completion": round(
            float(analysed["assignments"].mean()), 2
        ),
    }

    return analysed, summary
