def attendance_points(v):
    return 0 if v >= 85 else 10 if v >= 75 else 20 if v >= 65 else 35

def marks_points(v):
    return 0 if v >= 70 else 10 if v >= 55 else 20 if v >= 40 else 35

def assignment_points(v):
    return 0 if v >= 85 else 8 if v >= 70 else 18 if v >= 50 else 30

def score_student(student):
    attendance = float(student["attendance"])
    marks = float(student["marks"])
    assignments = float(student["assignments"])
    for name, value in [("attendance", attendance), ("marks", marks), ("assignments", assignments)]:
        if not 0 <= value <= 100:
            raise ValueError(f"{name} must be between 0 and 100")
    breakdown = {
        "attendance": attendance_points(attendance),
        "marks": marks_points(marks),
        "assignments": assignment_points(assignments),
    }
    score = sum(breakdown.values())
    category = "Low" if score <= 24 else "Moderate" if score <= 49 else "High"
    reasons = []
    if breakdown["attendance"]: reasons.append("Low attendance")
    if breakdown["marks"]: reasons.append("Low marks")
    if breakdown["assignments"]: reasons.append("Incomplete assignments")
    return {
        "id": str(student.get("id") or student.get("student_id")),
        "attendance": attendance,
        "marks": marks,
        "assignments": assignments,
        "score": score,
        "category": category,
        "category_label": f"{category} Support Priority",
        "breakdown": breakdown,
        "reasons": reasons or ["Good overall performance"],
    }

def analyze_students(students):
    results = sorted((score_student(s) for s in students), key=lambda x: x["score"], reverse=True)
    summary = {
        "total": len(results),
        "low": sum(r["category"] == "Low" for r in results),
        "moderate": sum(r["category"] == "Moderate" for r in results),
        "high": sum(r["category"] == "High" for r in results),
    }
    return results, summary
