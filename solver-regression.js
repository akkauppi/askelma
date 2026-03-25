import { getClosestFix, solveGeometry } from "./solver.js";

const fieldNames = [
  "stepCount",
  "rise",
  "depth",
  "angle",
  "runLength",
  "projectedRun",
  "levelHeight",
];

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function approximatelyEqual(a, b, tolerance = 0.2) {
  return Math.abs(a - b) <= tolerance;
}

function subsets(values, size) {
  const result = [];

  function walk(index, current) {
    if (current.length === size) {
      result.push([...current]);
      return;
    }

    for (let i = index; i < values.length; i += 1) {
      current.push(values[i]);
      walk(i + 1, current);
      current.pop();
    }
  }

  walk(0, []);
  return result;
}

function makeBaseCase(stepCount, rise, depth, endWithRiser) {
  const treads = stepCount - (endWithRiser ? 1 : 0);
  return {
    stepCount,
    rise,
    depth,
    angle: (Math.atan(rise / depth) * 180) / Math.PI,
    runLength: Math.hypot(treads * rise, treads * depth),
    projectedRun: treads * depth,
    levelHeight: stepCount * rise,
  };
}

function assertMatchesBase(result, base, message) {
  for (const key of fieldNames) {
    assert(result.values[key] != null, `${message}: missing ${key}`);
    assert(
      approximatelyEqual(result.values[key], base[key], key === "angle" ? 0.02 : 0.2),
      `${message}: ${key} mismatch, got ${result.values[key]}, expected ${base[key]}`
    );
  }
}

function runCoverageAudit(solveGeometry) {
  const baseCases = {
    false: makeBaseCase(14, 175, 270, false),
    true: makeBaseCase(14, 175, 270, true),
  };

  const expected = {
    false: { complete3: 28, complete4: 34, partial3: 7, partial4: 1 },
    true: { complete3: 31, complete4: 35, partial3: 4, partial4: 0 },
  };

  for (const endWithRiser of [false, true]) {
    for (const size of [3, 4]) {
      const stats = { complete: 0, partial: 0, invalid: 0, warning: 0 };

      for (const keys of subsets(fieldNames, size)) {
        const manual = {};
        for (const key of keys) {
          manual[key] = baseCases[endWithRiser][key];
        }

        const result = solveGeometry(manual, endWithRiser);
        const complete = fieldNames.every((key) => result.values[key] != null);

        if (result.invalid.length > 0) {
          stats.invalid += 1;
        } else if (result.warning != null) {
          stats.warning += 1;
        } else if (complete) {
          stats.complete += 1;
        } else {
          stats.partial += 1;
        }
      }

      assert(stats.invalid === 0, `Unexpected invalid combinations for size ${size}, mode ${endWithRiser}`);
      assert(stats.warning === 0, `Unexpected warning combinations for size ${size}, mode ${endWithRiser}`);
      assert(
        stats.complete === expected[endWithRiser][`complete${size}`],
        `Unexpected complete count for size ${size}, mode ${endWithRiser}: ${stats.complete}`
      );
      assert(
        stats.partial === expected[endWithRiser][`partial${size}`],
        `Unexpected partial count for size ${size}, mode ${endWithRiser}: ${stats.partial}`
      );
    }
  }
}

function runKnownPermutationAudit(solveGeometry) {
  const testCases = [
    {
      name: "normal: stepCount + rise + depth",
      manual: { stepCount: 14, rise: 175, depth: 270 },
      endWithRiser: false,
      expected: makeBaseCase(14, 175, 270, false),
    },
    {
      name: "normal: stepCount + rise + angle",
      manual: { stepCount: 14, rise: 175, angle: (Math.atan(175 / 270) * 180) / Math.PI },
      endWithRiser: false,
      expected: makeBaseCase(14, 175, 270, false),
    },
    {
      name: "normal: stepCount + depth + runLength",
      manual: { stepCount: 14, depth: 270, runLength: Math.hypot(14 * 175, 14 * 270) },
      endWithRiser: false,
      expected: makeBaseCase(14, 175, 270, false),
    },
    {
      name: "normal: rise + depth + runLength",
      manual: { rise: 175, depth: 270, runLength: Math.hypot(14 * 175, 14 * 270) },
      endWithRiser: false,
      expected: makeBaseCase(14, 175, 270, false),
    },
    {
      name: "normal: rise + depth + projectedRun",
      manual: { rise: 175, depth: 270, projectedRun: 14 * 270 },
      endWithRiser: false,
      expected: makeBaseCase(14, 175, 270, false),
    },
    {
      name: "normal: rise + depth + levelHeight",
      manual: { rise: 175, depth: 270, levelHeight: 14 * 175 },
      endWithRiser: false,
      expected: makeBaseCase(14, 175, 270, false),
    },
    {
      name: "endWithRiser: stepCount + rise + depth",
      manual: { stepCount: 14, rise: 175, depth: 270 },
      endWithRiser: true,
      expected: makeBaseCase(14, 175, 270, true),
    },
    {
      name: "endWithRiser: stepCount + angle + runLength",
      manual: { stepCount: 14, angle: (Math.atan(175 / 270) * 180) / Math.PI, runLength: Math.hypot(13 * 175, 13 * 270) },
      endWithRiser: true,
      expected: makeBaseCase(14, 175, 270, true),
    },
    {
      name: "endWithRiser: rise + depth + runLength",
      manual: { rise: 175, depth: 270, runLength: Math.hypot(13 * 175, 13 * 270) },
      endWithRiser: true,
      expected: makeBaseCase(14, 175, 270, true),
    },
    {
      name: "endWithRiser: rise + depth + projectedRun",
      manual: { rise: 175, depth: 270, projectedRun: 13 * 270 },
      endWithRiser: true,
      expected: makeBaseCase(14, 175, 270, true),
    },
    {
      name: "endWithRiser: rise + depth + levelHeight",
      manual: { rise: 175, depth: 270, levelHeight: 14 * 175 },
      endWithRiser: true,
      expected: makeBaseCase(14, 175, 270, true),
    },
  ];

  for (const testCase of testCases) {
    const result = solveGeometry(testCase.manual, testCase.endWithRiser);
    assert(result.invalid.length === 0, `${testCase.name}: unexpected invalid result`);
    assert(result.warning == null, `${testCase.name}: unexpected warning result`);
    assertMatchesBase(result, testCase.expected, testCase.name);
  }
}

function runWarningAndFixAudit(solveGeometry, getClosestFix) {
  const warningCases = [
    {
      name: "non-integer levelHeight + rise",
      manual: { levelHeight: 2500, rise: 175 },
      endWithRiser: false,
      fixableFields: ["levelHeight", "rise"],
    },
    {
      name: "non-integer projectedRun + depth normal",
      manual: { projectedRun: 3500, depth: 270 },
      endWithRiser: false,
      fixableFields: ["projectedRun", "depth"],
    },
    {
      name: "non-integer projectedRun + depth endWithRiser",
      manual: { projectedRun: 3500, depth: 270 },
      endWithRiser: true,
      fixableFields: ["projectedRun", "depth"],
    },
    {
      name: "non-integer runLength + rise + depth normal",
      manual: { runLength: 11000, rise: 170, depth: 300 },
      endWithRiser: false,
      fixableFields: ["runLength", "rise", "depth"],
    },
    {
      name: "non-integer runLength + rise + depth endWithRiser",
      manual: { runLength: 10750, rise: 170, depth: 300 },
      endWithRiser: true,
      fixableFields: ["runLength", "rise", "depth"],
    },
  ];

  for (const testCase of warningCases) {
    const result = solveGeometry(testCase.manual, testCase.endWithRiser);
    assert(result.warning?.kind === "non_integer_step_count", `${testCase.name}: expected warning`);
    assert(result.invalid.length === 0, `${testCase.name}: unexpected invalid result`);
    assert(result.warning.rawStepCount != null, `${testCase.name}: missing raw step count`);

    for (const fieldKey of testCase.fixableFields) {
      const fixedValue = getClosestFix(fieldKey, result.warning, testCase.manual, testCase.endWithRiser);
      assert(fixedValue != null, `${testCase.name}: expected fix value for ${fieldKey}`);

      const fixedManual = { ...testCase.manual, [fieldKey]: fixedValue };
      const fixedResult = solveGeometry(fixedManual, testCase.endWithRiser);
      assert(fixedResult.warning == null, `${testCase.name}: warning did not clear after fixing ${fieldKey}`);
      assert(fixedResult.invalid.length === 0, `${testCase.name}: invalid after fixing ${fieldKey}`);
      assert(fixedResult.values.stepCount != null, `${testCase.name}: missing stepCount after fixing ${fieldKey}`);
    }
  }
}

function runInvalidGeometryAudit(solveGeometry) {
  const invalidCases = [
    {
      name: "angle out of range",
      manual: { angle: 90 },
      endWithRiser: false,
      invalidKeys: ["angle"],
    },
    {
      name: "stepCount not integer",
      manual: { stepCount: 12.5 },
      endWithRiser: false,
      invalidKeys: ["stepCount"],
    },
    {
      name: "impossible runLength with fixed step geometry",
      manual: { stepCount: 14, rise: 175, depth: 270, runLength: 3000 },
      endWithRiser: false,
      invalidKeys: ["runLength"],
    },
    {
      name: "impossible runLength with fixed step geometry endWithRiser",
      manual: { stepCount: 14, rise: 175, depth: 270, runLength: 3000 },
      endWithRiser: true,
      invalidKeys: ["runLength"],
    },
  ];

  for (const testCase of invalidCases) {
    const result = solveGeometry(testCase.manual, testCase.endWithRiser);
    assert(result.status.tone === "danger", `${testCase.name}: expected danger status`);
    for (const key of testCase.invalidKeys) {
      assert(result.invalid.includes(key), `${testCase.name}: expected invalid key ${key}`);
    }
  }
}

function runToggleInvariantAudit(solveGeometry) {
  const normal = solveGeometry({ stepCount: 14, rise: 175, depth: 270 }, false);
  const endWithRiser = solveGeometry({ stepCount: 14, rise: 175, depth: 270 }, true);

  assert(normal.invalid.length === 0 && normal.warning == null, "normal toggle baseline should solve");
  assert(endWithRiser.invalid.length === 0 && endWithRiser.warning == null, "endWithRiser toggle baseline should solve");
  assert(
    approximatelyEqual(normal.values.levelHeight, endWithRiser.values.levelHeight),
    "levelHeight should stay invariant when toggling endWithRiser for fixed stepCount/rise/depth"
  );
  assert(
    approximatelyEqual(normal.values.angle, endWithRiser.values.angle, 0.02),
    "leading-edge angle should stay invariant when toggling endWithRiser for fixed stepCount/rise/depth"
  );
  assert(
    endWithRiser.values.projectedRun < normal.values.projectedRun,
    "projectedRun should shorten in endWithRiser mode"
  );
  assert(
    endWithRiser.values.runLength < normal.values.runLength,
    "runLength should shorten in endWithRiser mode"
  );
}

function main() {
  runCoverageAudit(solveGeometry);
  runKnownPermutationAudit(solveGeometry);
  runWarningAndFixAudit(solveGeometry, getClosestFix);
  runInvalidGeometryAudit(solveGeometry);
  runToggleInvariantAudit(solveGeometry);
  console.log("solver-regression: ok");
}

try {
  main();
} catch (error) {
  console.error(error);
  process.exit(1);
}
