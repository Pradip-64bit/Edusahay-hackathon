"""EduSahay data pipeline.

Input columns: student_id, attendance, marks, assignments
Optional subject columns: maths, science, hindi, english, marathi
Output: (analysed_df, summary)

Score is a support-priority score: higher means the student needs
more support. Attendance max 35 + Marks max 35 + Assignments max 30.
"""

import pandas as pd

SUBJECT_COLUMNS = ["maths", "science", "hindi", "english", "marathi"]
GRADE_BANDS = [("A+", 90), ("A", 80), ("B", 70), ("C", 60), ("D", 50), ("F", 0)]


def grade_for_marks(value):
    """90-100 A+, 80-89 A, 70-79 B, 60-69 C, 50-59 D, below 50 F."""
    if value is None or pd.isna(value):
        return None
    for grade, minimum in GRADE_BANDS:
        if value >= minimum:
            return grade
    return "F"


def clean_students(df):
    df = df.copy()
    df.columns = [str(c).strip().lower() for c in df.columns]

    required = ["student_id", "attendance", "marks", "assignments"]
    missing_cols = [c for c in required if c not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing columns: {missing_cols}")

    subjects = [c for c in SUBJECT_COLUMNS if c in df.columns]
    df = df[required + subjects].copy()

    df["student_id"] = df["student_id"].astype(str).str.strip()
    df = df[(df["student_id"] != "") & (df["student_id"].str.lower() != "nan")]
    df = df.drop_duplicates(subset="student_id", keep="first")

    for col in ["attendance", "marks", "assignments"]:
        df[col] = pd.to_numeric(
            df[col].astype(str).str.replace("%", "", regex=False).str.strip(),
            errors="coerce",
        )

    # Optional subjects: bad/out-of-range value becomes missing for that
    # subject only; the whole student is NOT dropped.
    for col in subjects:
        df[col] = pd.to_numeric(
            df[col].astype(str).str.replace("%", "", regex=False).str.strip(),
            errors="coerce",
        )
        df.loc[(df[col] < 0) | (df[col] > 100), col] = pd.NA
        df[col] = df[col].astype(float)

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



def _subject_grades_for_row(row):
    grades = {}
    for subject in SUBJECT_COLUMNS:
        if subject not in row or pd.isna(row[subject]):
            continue
        marks = float(row[subject])
        grades[subject] = {"marks": marks, "grade": grade_for_marks(marks)}
    return grades


def _weakest_strongest(subject_grades):
    if not subject_grades:
        return None, None
    weakest_subject = min(subject_grades, key=lambda s: subject_grades[s]["marks"])
    strongest_subject = max(subject_grades, key=lambda s: subject_grades[s]["marks"])
    weakest = {"subject": weakest_subject, **subject_grades[weakest_subject]}
    strongest = {"subject": strongest_subject, **subject_grades[strongest_subject]}
    return weakest, strongest


def _subject_summary(analysed):
    averages, counts = {}, {}
    distribution = {grade: 0 for grade, _ in GRADE_BANDS}
    for subject in SUBJECT_COLUMNS:
        if subject not in analysed.columns:
            continue
        values = analysed[subject].dropna()
        if values.empty:
            continue
        averages[subject] = round(float(values.mean()), 2)
        counts[subject] = int(values.count())
        for value in values:
            distribution[grade_for_marks(float(value))] += 1
    weakest_class = None
    strongest_class = None
    if averages:
        weak = min(averages, key=averages.get)
        strong = max(averages, key=averages.get)
        weakest_class = {"subject": weak, "average": averages[weak]}
        strongest_class = {"subject": strong, "average": averages[strong]}
    return {
        "subject_averages": averages,
        "subject_counts": counts,
        "grade_distribution": distribution,
        "weakest_subject_class": weakest_class,
        "strongest_subject_class": strongest_class,
        "has_subject_data": bool(averages),
    }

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
            "subject_averages": {},
            "subject_counts": {},
            "grade_distribution": {grade: 0 for grade, _ in GRADE_BANDS},
            "overall_grade_distribution": {grade: 0 for grade, _ in GRADE_BANDS},
            "weakest_subject_class": None,
            "strongest_subject_class": None,
            "has_subject_data": False,
        }
        analysed["score"] = pd.Series(dtype=int)
        analysed["category"] = pd.Series(dtype=str)
        analysed["reasons"] = pd.Series(dtype=object)
        analysed["suggested_action"] = pd.Series(dtype=str)
        analysed["subject_grades"] = pd.Series(dtype=object)
        analysed["weakest_subject"] = pd.Series(dtype=object)
        analysed["strongest_subject"] = pd.Series(dtype=object)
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
    analysed["subject_grades"] = analysed.apply(_subject_grades_for_row, axis=1)
    weakest_strongest = analysed["subject_grades"].apply(_weakest_strongest)
    analysed["weakest_subject"] = [item[0] for item in weakest_strongest]
    analysed["strongest_subject"] = [item[1] for item in weakest_strongest]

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
    summary.update(_subject_summary(analysed))
    overall = {grade: 0 for grade, _ in GRADE_BANDS}
    for value in analysed["marks"]:
        overall[grade_for_marks(float(value))] += 1
    summary["overall_grade_distribution"] = overall

    return analysed, summary
