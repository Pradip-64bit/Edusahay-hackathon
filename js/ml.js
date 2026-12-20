// Owner: Pradip (Backend / ML)
// Lightweight machine-learning model that runs fully in the browser.
// Model: logistic regression trained with gradient descent on a synthetic
// historical dataset. It predicts the probability that a student needs
// academic support. The explainable rule-based category remains the primary
// decision-support output; ML is an additional signal for faculty review.

const EduSahayML = (() => {
  const FEATURES = [
    { key: 'attendance', label: 'Attendance' },
    { key: 'marks', label: 'Marks' },
    { key: 'assignments', label: 'Assignments' },
    { key: 'subjectAverage', label: 'Subject average' },
    { key: 'marksDecline', label: 'Marks decline' },
  ];

  // Deterministic random generator so every demo run trains the same model.
  function mulberry32(seed) {
    return function random() {
      let value = (seed += 0x6d2b79f5);
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function round(value, digits = 3) {
    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
  }

  function extractFeatures(student) {
    const subjectValues = ['maths', 'physics', 'chemistry', 'english']
      .map((key) => student[key])
      .filter((value) => Number.isFinite(value));
    const subjectAverage = subjectValues.length
      ? subjectValues.reduce((sum, value) => sum + value, 0) / subjectValues.length
      : student.marks;
    const marksDecline = Number.isFinite(student.previous_marks)
      ? clamp(student.previous_marks - student.marks, -30, 40)
      : 0;

    return {
      attendance: student.attendance,
      marks: student.marks,
      assignments: student.assignments,
      subjectAverage,
      marksDecline,
    };
  }

  // Synthetic historical records: features + known support outcome label.
  // Label 1 = student needed support, label 0 = student did not.
  // A latent risk pattern plus noise is used so the model must learn weights
  // from data instead of simply copying the rule-based thresholds.
  function generateTrainingData(count = 600, seed = 20261220) {
    const random = mulberry32(seed);
    const records = [];

    for (let i = 0; i < count; i += 1) {
      const attendance = clamp(35 + random() * 65, 0, 100);
      const marks = clamp(15 + random() * 85, 0, 100);
      const assignments = clamp(20 + random() * 80, 0, 100);
      const subjectAverage = clamp(marks + (random() * 24 - 12), 0, 100);
      const marksDecline = clamp(random() * 35 - 8, -30, 40);

      const latentRisk =
        (100 - attendance) * 0.34 +
        (100 - marks) * 0.36 +
        (100 - assignments) * 0.24 +
        (100 - subjectAverage) * 0.16 +
        Math.max(0, marksDecline) * 0.55;
      const noise = (random() - 0.5) * 28;
      const label = latentRisk + noise >= 43 ? 1 : 0;

      records.push({
        features: { attendance, marks, assignments, subjectAverage, marksDecline },
        label,
      });
    }

    return records;
  }

  function shuffle(records, seed) {
    const random = mulberry32(seed);
    const copy = [...records];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function featureVector(features) {
    return FEATURES.map((feature) => features[feature.key]);
  }

  function sigmoid(value) {
    return 1 / (1 + Math.exp(-value));
  }

  function trainLogisticRegression(records, options = {}) {
    const epochs = options.epochs || 900;
    const learningRate = options.learningRate || 0.35;
    const l2 = options.l2 || 0.001;

    const shuffled = shuffle(records, 987654);
    const splitIndex = Math.floor(shuffled.length * 0.8);
    const train = shuffled.slice(0, splitIndex);
    const test = shuffled.slice(splitIndex);

    const means = FEATURES.map((feature) =>
      train.reduce((sum, record) => sum + record.features[feature.key], 0) / train.length
    );
    const stdDevs = FEATURES.map((feature, index) => {
      const variance =
        train.reduce((sum, record) => sum + (record.features[feature.key] - means[index]) ** 2, 0) /
        train.length;
      return Math.sqrt(variance) || 1;
    });

    const standardize = (features) =>
      featureVector(features).map((value, index) => (value - means[index]) / stdDevs[index]);

    let weights = FEATURES.map(() => 0);
    let bias = 0;

    for (let epoch = 0; epoch < epochs; epoch += 1) {
      const gradients = FEATURES.map(() => 0);
      let biasGradient = 0;

      train.forEach((record) => {
        const x = standardize(record.features);
        const prediction = sigmoid(
          x.reduce((sum, value, index) => sum + value * weights[index], bias)
        );
        const error = prediction - record.label;
        x.forEach((value, index) => {
          gradients[index] += error * value;
        });
        biasGradient += error;
      });

      weights = weights.map(
        (weight, index) =>
          weight - learningRate * (gradients[index] / train.length + l2 * weight)
      );
      bias -= learningRate * (biasGradient / train.length);
    }

    const model = { weights, bias, means, stdDevs, features: FEATURES };

    function predictProbabilityFromFeatures(features) {
      const x = standardize(features);
      return sigmoid(x.reduce((sum, value, index) => sum + value * weights[index], bias));
    }

    const confusion = { tp: 0, tn: 0, fp: 0, fn: 0 };
    test.forEach((record) => {
      const predicted = predictProbabilityFromFeatures(record.features) >= 0.5 ? 1 : 0;
      if (predicted === 1 && record.label === 1) confusion.tp += 1;
      else if (predicted === 0 && record.label === 0) confusion.tn += 1;
      else if (predicted === 1 && record.label === 0) confusion.fp += 1;
      else confusion.fn += 1;
    });

    const accuracy = (confusion.tp + confusion.tn) / test.length;
    const precision = confusion.tp / Math.max(1, confusion.tp + confusion.fp);
    const recall = confusion.tp / Math.max(1, confusion.tp + confusion.fn);
    const f1 = (2 * precision * recall) / Math.max(0.000001, precision + recall);

    return {
      ...model,
      metrics: {
        trainingRecords: train.length,
        testRecords: test.length,
        accuracy: round(accuracy),
        precision: round(precision),
        recall: round(recall),
        f1Score: round(f1),
        confusion,
      },
      coefficients: FEATURES.map((feature, index) => ({
        ...feature,
        weight: round(weights[index]),
        importance: round(Math.abs(weights[index])),
      })).sort((a, b) => b.importance - a.importance),
    };
  }

  let cachedModel = null;

  function getModel() {
    if (!cachedModel) {
      cachedModel = trainLogisticRegression(generateTrainingData());
    }
    return cachedModel;
  }

  function mlCategoryForProbability(probability) {
    if (probability >= 0.66) return 'High';
    if (probability >= 0.33) return 'Moderate';
    return 'Low';
  }

  function predictStudent(student, model = getModel()) {
    const features = extractFeatures(student);
    const standardized = FEATURES.map(
      (feature, index) => (features[feature.key] - model.means[index]) / model.stdDevs[index]
    );
    const logit = standardized.reduce(
      (sum, value, index) => sum + value * model.weights[index],
      model.bias
    );
    const probability = sigmoid(logit);
    const category = mlCategoryForProbability(probability);

    const contributions = FEATURES.map((feature, index) => ({
      ...feature,
      value: round(features[feature.key], 1),
      contribution: round(standardized[index] * model.weights[index]),
    })).sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));

    return {
      probability: round(probability),
      probabilityPercent: round(probability * 100, 1),
      category,
      categoryLabel: `${category} ML Support Signal`,
      needsSupport: probability >= 0.5,
      features,
      contributions,
      topFactors: contributions.slice(0, 3),
      modelMetrics: model.metrics,
    };
  }

  function compareWithRule(student, ruleResult, model = getModel()) {
    const prediction = predictStudent(student, model);
    return {
      ...prediction,
      ruleCategory: ruleResult.category,
      agreesWithRule: prediction.category === ruleResult.category,
      note:
        prediction.category === ruleResult.category
          ? 'ML signal agrees with the explainable rule-based category.'
          : 'ML signal differs from the rule-based category; faculty should review the reasons before acting.',
    };
  }

  return {
    FEATURES,
    extractFeatures,
    generateTrainingData,
    trainLogisticRegression,
    getModel,
    predictStudent,
    compareWithRule,
    mlCategoryForProbability,
  };
})();

if (typeof window !== 'undefined') window.EduSahayML = EduSahayML;
if (typeof module !== 'undefined' && module.exports) module.exports = EduSahayML;
