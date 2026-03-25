import { fields, formatNumber, formatValue } from "./model.js";

export function treadCount(stepCount, endWithRiser) {
  if (stepCount == null) {
    return null;
  }

  return Math.max(0, stepCount - (endWithRiser ? 1 : 0));
}

export function runHeightFromStepGeometry(stepCount, rise, endWithRiser) {
  const runSteps = treadCount(stepCount, endWithRiser);
  if (runSteps == null || !(rise > 0)) {
    return null;
  }

  return runSteps * rise;
}

export function overallAngleFromValues(values, endWithRiser) {
  const treads = treadCount(values.stepCount, endWithRiser);

  if (values.rise != null && values.depth != null && values.depth > 0) {
    return (Math.atan(values.rise / values.depth) * 180) / Math.PI;
  }

  if (
    values.stepCount != null &&
    treads != null &&
    treads > 0 &&
    values.levelHeight != null &&
    values.projectedRun != null &&
    values.projectedRun > 0
  ) {
    const rise = values.levelHeight / values.stepCount;
    const depth = values.projectedRun / treads;
    return (Math.atan(rise / depth) * 180) / Math.PI;
  }

  return null;
}

export function isEffectivelyInteger(value, tolerance = 1e-6) {
  return Math.abs(value - Math.round(value)) < tolerance;
}

export function approximatelyEqual(a, b, tolerance = 0.05) {
  return Math.abs(a - b) <= tolerance;
}

export function solveStepCountFromRunLength(runLength, rise, depth, endWithRiser) {
  if (!(runLength > 0) || !(rise > 0) || !(depth > 0)) {
    return null;
  }

  const unitRun = Math.hypot(rise, depth);
  if (!(unitRun > 0)) {
    return null;
  }

  const runSteps = runLength / unitRun;
  return endWithRiser ? runSteps + 1 : runSteps;
}

function findIntegralityConflict(manual, endWithRiser) {
  if (manual.stepCount != null) {
    return null;
  }

  if (manual.levelHeight != null && manual.rise != null && manual.rise > 0) {
    const rawStepCount = manual.levelHeight / manual.rise;
    if (!isEffectivelyInteger(rawStepCount)) {
      return {
        keys: ["stepCount", "levelHeight", "rise"],
        kind: "non_integer_step_count",
        rawStepCount,
        message: `Korkeusero ${formatValue("levelHeight", manual.levelHeight)} ja nousu ${formatValue("rise", manual.rise)} tuottavat askelmamääräksi ${formatNumber(rawStepCount, 2)}, joka ei ole kokonaisluku.`,
      };
    }
  }

  if (manual.projectedRun != null && manual.depth != null && manual.depth > 0) {
    const rawTreads = manual.projectedRun / manual.depth;
    if (!isEffectivelyInteger(rawTreads)) {
      const rawStepCount = rawTreads + (endWithRiser ? 1 : 0);
      return {
        keys: ["stepCount", "projectedRun", "depth"],
        kind: "non_integer_step_count",
        rawStepCount,
        message: `Vaakapituus ${formatValue("projectedRun", manual.projectedRun)} ja etenemä ${formatValue("depth", manual.depth)} tuottavat askelmamääräksi ${formatNumber(rawStepCount, 2)}, joka ei ole kokonaisluku.`,
      };
    }
  }

  if (manual.runLength != null && manual.rise != null && manual.depth != null) {
    const rawStepCount = solveStepCountFromRunLength(
      manual.runLength,
      manual.rise,
      manual.depth,
      endWithRiser
    );
    if (rawStepCount == null) {
      return {
        keys: ["stepCount", "runLength", "rise", "depth"],
        kind: "impossible_geometry",
        message: "Juoksupituus, nousu ja etenemä eivät muodosta mahdollista porrasta.",
      };
    }

    if (!isEffectivelyInteger(rawStepCount)) {
      return {
        keys: ["stepCount", "runLength", "rise", "depth"],
        kind: "non_integer_step_count",
        rawStepCount,
        message: `Juoksupituus ${formatValue("runLength", manual.runLength)}, nousu ${formatValue("rise", manual.rise)} ja etenemä ${formatValue("depth", manual.depth)} tuottavat askelmamääräksi ${formatNumber(rawStepCount, 2)}, joka ei ole kokonaisluku.`,
      };
    }
  }

  return null;
}

function buildSolvedValues(stepCount, rise, depth, endWithRiser) {
  const treads = treadCount(stepCount, endWithRiser);
  if (!(stepCount > 0) || !(treads > 0) || !(rise > 0) || !(depth > 0)) {
    return null;
  }

  const levelHeight = stepCount * rise;
  const projectedRun = treads * depth;
  // In "Päättyy nousuun" mode the run dimension follows the leading-edge line
  // from the first rise top to the last rise top, so both axes use tread count.
  const runHeight = runHeightFromStepGeometry(stepCount, rise, endWithRiser);

  return {
    stepCount,
    rise,
    depth,
    angle: (Math.atan(rise / depth) * 180) / Math.PI,
    runLength: Math.hypot(runHeight, projectedRun),
    projectedRun,
    levelHeight,
  };
}

function deriveSolutionForStepCount(stepCount, manual, endWithRiser) {
  const treads = treadCount(stepCount, endWithRiser);
  if (!(stepCount > 0) || !(treads > 0)) {
    return null;
  }

  let rise = manual.rise ?? (manual.levelHeight != null ? manual.levelHeight / stepCount : null);
  let depth = manual.depth ?? (manual.projectedRun != null ? manual.projectedRun / treads : null);
  const angleRad = manual.angle != null ? (manual.angle * Math.PI) / 180 : null;
  const runLength = manual.runLength;

  for (let i = 0; i < 4; i += 1) {
    if (angleRad != null && rise != null && depth == null) {
      depth = rise / Math.tan(angleRad);
    }

    if (angleRad != null && depth != null && rise == null) {
      rise = depth * Math.tan(angleRad);
    }

    if (runLength != null && rise != null && depth == null) {
      const runHeight = runHeightFromStepGeometry(stepCount, rise, endWithRiser);
      const term = runLength ** 2 - runHeight ** 2;
      if (term < -0.05) {
        return null;
      }
      depth = Math.sqrt(Math.max(term, 0)) / treads;
    }

    if (runLength != null && depth != null && rise == null) {
      const term = runLength ** 2 - (treads * depth) ** 2;
      if (term < -0.05) {
        return null;
      }
      rise = Math.sqrt(Math.max(term, 0)) / treads;
    }

    if (runLength != null && angleRad != null && rise == null && depth == null) {
      const tanAngle = Math.tan(angleRad);
      if (!(tanAngle > 0)) {
        return null;
      }
      const denominator = Math.sqrt(treads ** 2 + (treads / tanAngle) ** 2);
      rise = runLength / denominator;
      depth = rise / tanAngle;
    }
  }

  if (!(rise > 0) || !(depth > 0)) {
    return null;
  }

  const values = buildSolvedValues(stepCount, rise, depth, endWithRiser);
  if (values == null) {
    return null;
  }

  for (const key of Object.keys(manual)) {
    if (manual[key] == null) {
      continue;
    }

    if (key === "stepCount") {
      if (values.stepCount !== manual.stepCount) {
        return null;
      }
      continue;
    }

    if (!approximatelyEqual(values[key], manual[key], key === "angle" ? 0.02 : 0.2)) {
      return null;
    }
  }

  return values;
}

function solveExactGeometry(manual, endWithRiser) {
  if (manual.stepCount != null) {
    return deriveSolutionForStepCount(manual.stepCount, manual, endWithRiser);
  }

  const candidates = [];
  for (let stepCount = endWithRiser ? 2 : 1; stepCount <= 400; stepCount += 1) {
    const values = deriveSolutionForStepCount(stepCount, manual, endWithRiser);
    if (values != null) {
      candidates.push(values);
      if (candidates.length > 1) {
        return null;
      }
    }
  }

  return candidates[0] ?? null;
}

function validateManualValues(manual) {
  const values = {};

  for (const field of fields) {
    const value = manual[field.key];
    if (value == null) {
      continue;
    }

    if (field.integer && !Number.isInteger(value)) {
      return {
        values,
        derived: {},
        status: { tone: "danger", message: "Askelmien määrän pitää olla kokonaisluku." },
        invalid: [field.key],
      };
    }

    if (field.key === "stepCount" && value < 1) {
      return {
        values,
        derived: {},
        status: { tone: "danger", message: "Askelmien määrän pitää olla vähintään 1." },
        invalid: [field.key],
      };
    }

    if (field.min != null && value <= field.min && field.key !== "stepCount") {
      return {
        values,
        derived: {},
        status: { tone: "danger", message: `Kentän "${field.label}" pitää olla positiivinen.` },
        invalid: [field.key],
      };
    }

    if (field.key === "angle" && (value <= 0 || value >= 90)) {
      return {
        values,
        derived: {},
        status: { tone: "danger", message: "Kulman pitää olla välillä 0-90°." },
        invalid: [field.key],
      };
    }

    values[field.key] = value;
  }

  return null;
}

// The fallback branch keeps partial solving alive for under-defined input sets.
// Exact solutions are preferred first; this path only fills values that can be
// derived without inventing a unique staircase when the input set is ambiguous.
export function solveGeometry(manual, endWithRiser) {
  const validationError = validateManualValues(manual);
  if (validationError != null) {
    return validationError;
  }

  const values = {};
  const derived = {};
  const messages = [];
  const invalid = new Set();
  const warning = findIntegralityConflict(manual, endWithRiser);
  const angleIsManual = manual.angle != null;

  for (const field of fields) {
    if (manual[field.key] != null) {
      values[field.key] = manual[field.key];
    }
  }

  if (warning == null) {
    const exactValues = solveExactGeometry(manual, endWithRiser);
    if (exactValues != null) {
      const exactDerived = {};
      for (const field of fields) {
        if (manual[field.key] == null && exactValues[field.key] != null) {
          exactDerived[field.key] = exactValues[field.key];
        }
      }

      return {
        values: exactValues,
        derived: exactDerived,
        invalid: [],
        warning: null,
        status: { tone: "neutral", message: "Kaikki mitat on ratkaistu." },
      };
    }
  }

  const angleRad = () => (values.angle != null ? (values.angle * Math.PI) / 180 : null);

  let changed = true;
  let passes = 0;

  while (changed && passes < 20) {
    changed = false;
    passes += 1;
    const treads = treadCount(values.stepCount, endWithRiser);

    if (values.stepCount != null && values.rise != null && values.levelHeight == null) {
      values.levelHeight = values.stepCount * values.rise;
      derived.levelHeight = values.levelHeight;
      changed = true;
    }

    if (values.stepCount != null && values.levelHeight != null && values.rise == null) {
      values.rise = values.levelHeight / values.stepCount;
      derived.rise = values.rise;
      changed = true;
    }

    if (treads != null && values.depth != null && values.projectedRun == null) {
      values.projectedRun = treads * values.depth;
      derived.projectedRun = values.projectedRun;
      changed = true;
    }

    if (treads != null && treads > 0 && values.projectedRun != null && values.depth == null) {
      values.depth = values.projectedRun / treads;
      derived.depth = values.depth;
      changed = true;
    }

    if (values.rise != null && values.depth != null && values.angle == null) {
      values.angle = (Math.atan(values.rise / values.depth) * 180) / Math.PI;
      derived.angle = values.angle;
      changed = true;
    }

    if (values.angle != null && values.rise != null && values.depth == null) {
      values.depth = values.rise / Math.tan(angleRad());
      derived.depth = values.depth;
      changed = true;
    }

    if (values.angle != null && values.depth != null && values.rise == null) {
      values.rise = values.depth * Math.tan(angleRad());
      derived.rise = values.rise;
      changed = true;
    }

    if (values.levelHeight != null && values.projectedRun != null && values.angle == null) {
      values.angle = (Math.atan(values.levelHeight / values.projectedRun) * 180) / Math.PI;
      derived.angle = values.angle;
      changed = true;
    }

    if (values.angle != null && values.projectedRun != null && values.levelHeight == null) {
      values.levelHeight = values.projectedRun * Math.tan(angleRad());
      derived.levelHeight = values.levelHeight;
      changed = true;
    }

    if (values.angle != null && values.levelHeight != null && values.projectedRun == null) {
      values.projectedRun = values.levelHeight / Math.tan(angleRad());
      derived.projectedRun = values.projectedRun;
      changed = true;
    }

    if (values.levelHeight != null && values.projectedRun != null && values.runLength == null) {
      values.runLength = Math.hypot(values.levelHeight, values.projectedRun);
      derived.runLength = values.runLength;
      changed = true;
    }

    if (
      values.runLength != null &&
      values.projectedRun != null &&
      values.levelHeight == null &&
      values.runLength > values.projectedRun
    ) {
      values.levelHeight = Math.sqrt(values.runLength ** 2 - values.projectedRun ** 2);
      derived.levelHeight = values.levelHeight;
      changed = true;
    }

    if (
      values.runLength != null &&
      values.levelHeight != null &&
      values.projectedRun == null &&
      values.runLength > values.levelHeight
    ) {
      values.projectedRun = Math.sqrt(values.runLength ** 2 - values.levelHeight ** 2);
      derived.projectedRun = values.projectedRun;
      changed = true;
    }

    if (values.runLength != null && values.angle != null && values.levelHeight == null) {
      values.levelHeight = values.runLength * Math.sin(angleRad());
      derived.levelHeight = values.levelHeight;
      changed = true;
    }

    if (values.runLength != null && values.angle != null && values.projectedRun == null) {
      values.projectedRun = values.runLength * Math.cos(angleRad());
      derived.projectedRun = values.projectedRun;
      changed = true;
    }

    if (
      values.levelHeight != null &&
      values.runLength != null &&
      values.angle == null &&
      values.runLength > values.levelHeight
    ) {
      values.angle = (Math.asin(values.levelHeight / values.runLength) * 180) / Math.PI;
      derived.angle = values.angle;
      changed = true;
    }

    if (
      values.projectedRun != null &&
      values.runLength != null &&
      values.angle == null &&
      values.runLength > values.projectedRun
    ) {
      values.angle = (Math.acos(values.projectedRun / values.runLength) * 180) / Math.PI;
      derived.angle = values.angle;
      changed = true;
    }

    if (values.stepCount == null && values.levelHeight != null && values.rise != null && values.rise > 0) {
      const ratio = values.levelHeight / values.rise;
      if (Math.abs(ratio - Math.round(ratio)) < 1e-6) {
        values.stepCount = Math.round(ratio);
        derived.stepCount = values.stepCount;
        changed = true;
      }
    }

    if (values.stepCount == null && values.projectedRun != null && values.depth != null && values.depth > 0) {
      const baseCount = values.projectedRun / values.depth;
      const candidate = Math.round(baseCount + (endWithRiser ? 1 : 0));
      const candidateTreads = treadCount(candidate, endWithRiser);
      if (
        candidateTreads != null &&
        Math.abs(values.projectedRun - candidateTreads * values.depth) < 1e-6
      ) {
        values.stepCount = candidate;
        derived.stepCount = values.stepCount;
        changed = true;
      }
    }

    if (
      values.stepCount == null &&
      values.runLength != null &&
      values.rise != null &&
      values.depth != null &&
      warning == null
    ) {
      const solvedStepCount = solveStepCountFromRunLength(
        values.runLength,
        values.rise,
        values.depth,
        endWithRiser
      );
      if (solvedStepCount != null && isEffectivelyInteger(solvedStepCount)) {
        values.stepCount = Math.max(1, Math.round(solvedStepCount));
        derived.stepCount = values.stepCount;
        changed = true;
      }
    }

    if (!angleIsManual) {
      const overallAngle = overallAngleFromValues(values, endWithRiser);
      if (overallAngle != null && Math.abs((values.angle ?? Number.NaN) - overallAngle) > 1e-9) {
        values.angle = overallAngle;
        derived.angle = values.angle;
        changed = true;
      }
    }
  }

  const epsilon = 0.01;
  const treads = treadCount(values.stepCount, endWithRiser);
  const relations = [
    {
      keys: ["levelHeight", "stepCount", "rise"],
      expectedKey: "levelHeight",
      expected: values.stepCount != null && values.rise != null ? values.stepCount * values.rise : null,
    },
    {
      keys: ["projectedRun", "stepCount", "depth"],
      expectedKey: "projectedRun",
      expected: treads != null && values.depth != null ? treads * values.depth : null,
    },
    {
      keys: ["runLength", "levelHeight", "projectedRun"],
      expectedKey: "runLength",
      expected: values.levelHeight != null && values.projectedRun != null ? Math.hypot(values.levelHeight, values.projectedRun) : null,
    },
    {
      keys: ["angle", "rise", "depth"],
      expectedKey: "angle",
      expected: overallAngleFromValues(values, endWithRiser),
    },
  ];

  for (const relation of relations) {
    if (values[relation.expectedKey] == null || relation.expected == null) {
      continue;
    }

    if (Math.abs(values[relation.expectedKey] - relation.expected) > epsilon) {
      for (const key of relation.keys) {
        if (values[key] != null || manual[key] != null || key === "stepCount") {
          invalid.add(key);
        }
      }
    }
  }

  if (values.runLength != null && values.projectedRun != null && values.runLength <= values.projectedRun) {
    invalid.add("runLength");
    invalid.add("projectedRun");
  }

  if (values.runLength != null && values.levelHeight != null && values.runLength <= values.levelHeight) {
    invalid.add("runLength");
    invalid.add("levelHeight");
  }

  if (invalid.size > 0) {
    return {
      values,
      derived,
      invalid: [...invalid],
      warning: null,
      status: {
        tone: "danger",
        message: "Annetut arvot ovat ristiriidassa keskenään. Tarkista syötteet.",
      },
    };
  }

  if (warning != null) {
    return {
      values,
      derived,
      invalid: [],
      warning,
      status: { tone: "warning", message: warning.message },
    };
  }

  const knownCount = Object.values(values).filter((value) => value != null).length;
  if (knownCount < 2) {
    messages.push("Syötä vähintään kaksi toisiinsa liittyvää arvoa.");
  } else if (
    values.levelHeight == null &&
    values.projectedRun == null &&
    values.angle == null &&
    values.stepCount == null
  ) {
    messages.push("Tarvitaan lisää arvoja ennen kuin koko porraskuva voidaan ratkaista.");
  } else if (knownCount < fields.length) {
    messages.push("Puuttuvat arvot on laskettu aina kun se on ollut yksikäsitteisesti mahdollista.");
  } else {
    messages.push("Kaikki mitat on ratkaistu.");
  }

  return {
    values,
    derived,
    invalid: [...invalid],
    warning: null,
    status: { tone: "neutral", message: messages.join(" ") },
  };
}

export function getClosestFix(fieldKey, warning, manual, endWithRiser) {
  if (!warning || warning.kind !== "non_integer_step_count" || warning.rawStepCount == null) {
    return null;
  }

  const stepCount = Math.max(1, Math.round(warning.rawStepCount));
  const treadTotal = treadCount(stepCount, endWithRiser);

  if (fieldKey === "levelHeight" && manual.levelHeight != null && manual.rise != null) {
    return stepCount * manual.rise;
  }

  if (fieldKey === "rise") {
    if (manual.levelHeight != null) {
      return manual.levelHeight / stepCount;
    }
    if (manual.runLength != null && manual.depth != null) {
      if (!endWithRiser) {
        const unit = manual.runLength / stepCount;
        const squared = unit ** 2 - manual.depth ** 2;
        return squared > 0 ? Math.sqrt(squared) : null;
      }
      if (treadTotal > 0) {
        const squared = manual.runLength ** 2 - (treadTotal * manual.depth) ** 2;
        return squared > 0 ? Math.sqrt(squared) / treadTotal : null;
      }
    }
  }

  if (fieldKey === "projectedRun" && manual.projectedRun != null && manual.depth != null && treadTotal != null) {
    return treadTotal * manual.depth;
  }

  if (fieldKey === "depth") {
    if (manual.projectedRun != null && treadTotal > 0) {
      return manual.projectedRun / treadTotal;
    }
    if (manual.runLength != null && manual.rise != null) {
      if (!endWithRiser) {
        const unit = manual.runLength / stepCount;
        const squared = unit ** 2 - manual.rise ** 2;
        return squared > 0 ? Math.sqrt(squared) : null;
      }
      if (treadTotal > 0) {
        const runHeight = runHeightFromStepGeometry(stepCount, manual.rise, endWithRiser);
        const squared = manual.runLength ** 2 - runHeight ** 2;
        return squared > 0 ? Math.sqrt(squared) / treadTotal : null;
      }
    }
  }

  if (
    fieldKey === "runLength" &&
    manual.runLength != null &&
    manual.rise != null &&
    manual.depth != null &&
    treadTotal != null
  ) {
    return Math.hypot(treadTotal * manual.rise, treadTotal * manual.depth);
  }

  return null;
}
