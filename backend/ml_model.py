"""EduSahay ML second opinion.

A simple Decision Tree trained on data/training_data.csv (1,000 synthetic
student records). It does NOT replace Rishi's rule-based pipeline:
the rule category stays primary, ML only adds a second opinion.

Added columns:
    ml_category    Low / Moderate / High (or None if ML cannot load)
    ml_confidence  0.00 to 1.00 (or None)
    model_agrees   True when ML category == rule-based category
"""

from pathlib import Path

import pandas as pd

FEATURES = ["attendance", "marks", "assignments"]

_model = None
_model_accuracy = None
_model_error = None


def _training_file():
    # backend/ml_model.py -> project root is one folder above backend/
    project_root = Path(__file__).resolve().parent.parent
    candidates = [
        project_root / "data" / "training_data.csv",
        Path.cwd() / "data" / "training_data.csv",
    ]
    for path in candidates:
        if path.exists():
            return path
    return candidates[0]


def _load_model():
    """Train once, then reuse. Returns (model, test_accuracy)."""
    global _model, _model_accuracy, _model_error
    if _model is not None or _model_error is not None:
        return _model, _model_accuracy

    try:
        from sklearn.model_selection import train_test_split
        from sklearn.tree import DecisionTreeClassifier

        data = pd.read_csv(_training_file())
        X = data[FEATURES]
        y = data["category"]

        # 80% train, 20% test. Accuracy is measured on the test part
        # the model has not seen during training.
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.20, random_state=42, stratify=y
        )

        model = DecisionTreeClassifier(
            max_depth=4, min_samples_leaf=10, random_state=42
        )
        model.fit(X_train, y_train)

        _model = model
        _model_accuracy = round(float(model.score(X_test, y_test)), 4)
    except Exception as exc:  # ML must never break the core website
        _model_error = str(exc)
        _model = None
        _model_accuracy = None

    return _model, _model_accuracy


def model_accuracy():
    """Held-out synthetic-test accuracy, or None if ML cannot load."""
    _, accuracy = _load_model()
    return accuracy


def add_ml_predictions(df):
    """Add ml_category, ml_confidence and model_agrees to analysed df."""
    result = df.copy()

    if result.empty:
        result["ml_category"] = pd.Series(dtype=object)
        result["ml_confidence"] = pd.Series(dtype=object)
        result["model_agrees"] = pd.Series(dtype=bool)
        return result

    model, _ = _load_model()
    if model is None:
        result["ml_category"] = None
        result["ml_confidence"] = None
        result["model_agrees"] = False
        return result

    predictions = model.predict(result[FEATURES])
    probabilities = model.predict_proba(result[FEATURES])

    result["ml_category"] = predictions
    result["ml_confidence"] = [round(float(max(row)), 4) for row in probabilities]
    result["model_agrees"] = result["ml_category"] == result["category"]
    return result
