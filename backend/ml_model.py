"""EduSahay ML second opinion - scikit-learn Decision Tree.

Main ML code is scikit-learn (simple to explain to judges):

    from sklearn.tree import DecisionTreeClassifier
    model = DecisionTreeClassifier(max_depth=4, min_samples_leaf=10, random_state=42)
    model.fit(X_train, y_train)
    prediction = model.predict(X_test)
    accuracy = model.score(X_test, y_test)

Features: attendance, marks, assignments.
Target: category (Low / Moderate / High support priority).
Training data: data/training_data.csv, 1,000 synthetic records.
Split: stratified 80% train / 20% test, random_state=42.
Confidence: predict_proba() probability of predicted category.
Rule-based category stays primary; ML is only a second opinion.

Fallback: on Rishi's Windows laptop, Application Control blocks
scikit-learn's DLL (_argkmin), so sklearn import fails there.
Only then, the pure-Python Decision Tree at the bottom of this
file runs automatically - same algorithm, same parameters
(max_depth=4, min_samples_leaf=10) - so the demo never stops.
On a normal laptop, scikit-learn path runs and fallback is unused.

Contract:
    add_ml_predictions(df) -> df with ml_category, ml_confidence,
                              model_agrees
    model_accuracy()       -> held-out synthetic-test accuracy or None
    model_error()          -> None if sklearn ran; fallback reason
                              text if fallback ran; error if both failed
"""

import random
from collections import Counter
from pathlib import Path

import pandas as pd

FEATURES = ["attendance", "marks", "assignments"]
CLASSES = ["Low", "Moderate", "High"]
MAX_DEPTH = 4
MIN_SAMPLES_LEAF = 10
SEED = 42

_model = None          # ("sklearn", model) or ("fallback", tree)
_model_accuracy = None
_model_error = None
_load_attempted = False


def _training_file():
    project_root = Path(__file__).resolve().parent.parent
    candidates = [
        project_root / "data" / "training_data.csv",
        Path.cwd() / "data" / "training_data.csv",
    ]
    for path in candidates:
        if path.exists():
            return path
    return candidates[0]


# ------------------------------------------------------------------
# MAIN ML CODE: scikit-learn Decision Tree (explain this to judges)
# ------------------------------------------------------------------
def _train_sklearn_model(data):
    """Train scikit-learn Decision Tree. Returns (model, accuracy)."""
    from sklearn.metrics import accuracy_score
    from sklearn.model_selection import train_test_split
    from sklearn.tree import DecisionTreeClassifier

    X = data[FEATURES]
    y = data["category"]
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )
    model = DecisionTreeClassifier(
        max_depth=4, min_samples_leaf=10, random_state=42
    )
    model.fit(X_train, y_train)
    prediction = model.predict(X_test)
    accuracy = accuracy_score(y_test, prediction)
    return model, round(float(accuracy), 4)


def _predict_sklearn(model, values):
    """Return (category, confidence) using predict_proba()."""
    probabilities = model.predict_proba([list(values)])[0]
    best_index = int(probabilities.argmax())
    category = str(model.classes_[best_index])
    confidence = round(float(probabilities[best_index]), 4)
    return category, confidence


# ------------------------------------------------------------------
# FALLBACK ONLY if scikit-learn DLL blocked by Windows.
# Same Decision Tree logic (max_depth=4, min_samples_leaf=10,
# Gini splits) written in pure Python. Not used when sklearn works.
# ------------------------------------------------------------------
def _gini(labels):
    """Gini impurity: 0 = pure (one class), higher = mixed."""
    n = len(labels)
    if n == 0:
        return 0.0
    counts = Counter(labels)
    return 1.0 - sum((c / n) ** 2 for c in counts.values())


def _best_split(rows):
    """rows: list of (feature_values tuple, label). Return best split.

    Tries every midpoint threshold of every feature, keeps splits
    where both sides have at least MIN_SAMPLES_LEAF rows, and picks
    the split with lowest weighted Gini impurity.
    """
    best = None  # (weighted_gini, feature_index, threshold, left, right)
    n = len(rows)
    for fi in range(len(FEATURES)):
        values = sorted({row[0][fi] for row in rows})
        thresholds = [(a + b) / 2 for a, b in zip(values, values[1:])]
        for threshold in thresholds:
            left = [r for r in rows if r[0][fi] <= threshold]
            right = [r for r in rows if r[0][fi] > threshold]
            if len(left) < MIN_SAMPLES_LEAF or len(right) < MIN_SAMPLES_LEAF:
                continue
            weighted = (
                len(left) * _gini([r[1] for r in left])
                + len(right) * _gini([r[1] for r in right])
            ) / n
            if best is None or weighted < best[0]:
                best = (weighted, fi, threshold, left, right)
    return best


def _build_tree(rows, depth=0):
    """Return a node dict. Leaf: counts. Split: feature/threshold/children."""
    counts = Counter(r[1] for r in rows)
    node = {"counts": dict(counts), "samples": len(rows)}
    if depth >= MAX_DEPTH or len(counts) == 1 or len(rows) < 2 * MIN_SAMPLES_LEAF:
        return node
    split = _best_split(rows)
    if split is None:
        return node
    _, fi, threshold, left, right = split
    # Only split if it actually reduces impurity.
    if split[0] >= _gini([r[1] for r in rows]):
        return node
    node["feature"] = fi
    node["threshold"] = threshold
    node["left"] = _build_tree(left, depth + 1)
    node["right"] = _build_tree(right, depth + 1)
    return node


def _predict_one(tree, values):
    """Return (category, confidence) for one student."""
    node = tree
    while "feature" in node:
        if values[node["feature"]] <= node["threshold"]:
            node = node["left"]
        else:
            node = node["right"]
    counts = node["counts"]
    total = sum(counts.values())
    category = max(CLASSES, key=lambda c: counts.get(c, 0))
    confidence = round(counts.get(category, 0) / total, 4) if total else 0.0
    return category, confidence


def _stratified_split(rows):
    """80/20 split keeping class proportions, deterministic seed 42."""
    rng = random.Random(SEED)
    train, test = [], []
    for cls in CLASSES:
        cls_rows = [r for r in rows if r[1] == cls]
        rng.shuffle(cls_rows)
        test_count = round(len(cls_rows) * 0.20)
        test.extend(cls_rows[:test_count])
        train.extend(cls_rows[test_count:])
    return train, test

def _load_model():
    """Train once, then reuse. sklearn first, fallback if blocked."""
    global _model, _model_accuracy, _model_error, _load_attempted
    if _load_attempted:
        return _model, _model_accuracy
    _load_attempted = True
    try:
        data = pd.read_csv(_training_file())
    except Exception as exc:  # ML must never break the core website
        _model_error = str(exc)
        return None, None

    # 1) Main path: scikit-learn.
    try:
        model, accuracy = _train_sklearn_model(data)
        _model = ("sklearn", model)
        _model_accuracy = accuracy
        _model_error = None
        return _model, _model_accuracy
    except Exception as sklearn_exc:
        sklearn_error = str(sklearn_exc)

    # 2) Fallback path: pure-Python Decision Tree, same logic.
    try:
        rows = [
            (tuple(float(row[f]) for f in FEATURES), str(row["category"]))
            for _, row in data.iterrows()
        ]
        train, test = _stratified_split(rows)
        tree = _build_tree(train)
        correct = sum(
            1 for values, label in test if _predict_one(tree, values)[0] == label
        )
        _model = ("fallback", tree)
        _model_accuracy = round(correct / len(test), 4) if test else None
        _model_error = (
            "scikit-learn blocked, using pure-Python fallback: "
            + sklearn_error
        )
    except Exception as exc:
        _model = None
        _model_accuracy = None
        _model_error = str(exc)
    return _model, _model_accuracy


def model_accuracy():
    """Held-out synthetic-test accuracy, or None if ML cannot load."""
    _, accuracy = _load_model()
    return accuracy


def model_error():
    """None if sklearn ran; fallback reason if fallback ran."""
    _load_model()
    return _model_error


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

    kind, trained = model
    categories, confidences = [], []
    for _, row in result.iterrows():
        values = tuple(float(row[f]) for f in FEATURES)
        if kind == "sklearn":
            category, confidence = _predict_sklearn(trained, values)
        else:
            category, confidence = _predict_one(trained, values)
        categories.append(category)
        confidences.append(confidence)

    result["ml_category"] = categories
    result["ml_confidence"] = confidences
    result["model_agrees"] = result["ml_category"] == result["category"]
    return result
