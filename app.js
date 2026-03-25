import { renderDiagramMarkup } from "./diagram.js";
import { fieldMap, fields, formatNumber, formatValue } from "./model.js";
import {
  approximatelyEqual,
  getClosestFix,
  solveGeometry,
} from "./solver.js";

const form = document.querySelector("#calculatorForm");
const status = document.querySelector("#status");
const summary = document.querySelector("#summary");
const diagram = document.querySelector("#diagram");
const clearButton = document.querySelector("#clearButton");
const endWithRiserInput = document.querySelector("#endWithRiser");

const inputMap = new Map(
  [...form.querySelectorAll("input")].map((input) => [input.dataset.field, input])
);
const clearButtonMap = new Map(
  [...form.querySelectorAll("[data-clear-field]")].map((button) => [button.dataset.clearField, button])
);

// These dependency families are only used for UI ergonomics when the user
// promotes a derived value into an explicit input.
const dependencyFamilies = [
  ["levelHeight", "stepCount", "rise"],
  ["projectedRun", "stepCount", "depth"],
  ["runLength", "stepCount", "rise", "depth"],
  ["angle", "rise", "depth"],
];

const manualValues = {};
let currentResult = null;

function parseNumber(raw) {
  if (typeof raw !== "string") {
    return null;
  }

  const cleaned = raw.trim().replace(",", ".");
  if (!cleaned) {
    return null;
  }

  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

function setStatus(message, tone = "neutral") {
  status.textContent = message;
  if (tone === "neutral") {
    status.removeAttribute("data-tone");
    return;
  }
  status.dataset.tone = tone;
}

function solutionsMatch(left, right) {
  return fields.every((field) => {
    const leftValue = left[field.key];
    const rightValue = right[field.key];
    if (leftValue == null && rightValue == null) {
      return true;
    }
    if (leftValue == null || rightValue == null) {
      return false;
    }
    return approximatelyEqual(leftValue, rightValue, field.key === "angle" ? 0.02 : 0.2);
  });
}

function getUseAsInputPlan(fieldKey, result, manual, endWithRiser) {
  const value = result.values[fieldKey];
  if (value == null || manual[fieldKey] != null) {
    return null;
  }

  const manualKeys = fields
    .map((field) => field.key)
    .filter((key) => manual[key] != null && key !== fieldKey);

  if (manualKeys.length === 0) {
    return { releaseKey: null, value };
  }

  const targetFamilies = dependencyFamilies.filter((family) => family.includes(fieldKey));
  const candidates = manualKeys
    .map((key) => ({
      key,
      score: targetFamilies.some((family) => family.includes(key)) ? 0 : 1,
    }))
    .sort((a, b) => a.score - b.score);

  for (const candidate of candidates) {
    const nextManual = { ...manual, [fieldKey]: value };
    delete nextManual[candidate.key];
    const nextResult = solveGeometry(nextManual, endWithRiser);
    // Only offer the action when releasing a single prior input preserves the
    // same solved staircase without creating a warning or conflict state.
    if (
      nextResult.status?.tone !== "danger" &&
      nextResult.warning == null &&
      solutionsMatch(nextResult.values, result.values)
    ) {
      return { releaseKey: candidate.key, value };
    }
  }

  return null;
}

function renderInputs(result) {
  const isFullySolved =
    result.warning == null &&
    result.invalid.length === 0 &&
    fields.every((field) => result.values[field.key] != null);

  for (const field of fields) {
    const input = inputMap.get(field.key);
    const fieldClearButton = clearButtonMap.get(field.key);
    const manualValue = manualValues[field.key];
    const isManual = manualValue != null;
    const isInvalid = result.invalid.includes(field.key);
    const isWarning = result.warning?.keys.includes(field.key) ?? false;

    if (document.activeElement !== input) {
      input.value = isManual ? formatNumber(manualValue, field.integer ? 0 : field.decimals) : "";
    }

    input.dataset.state = isInvalid
      ? "invalid"
      : isWarning
        ? "warning"
        : isManual
          ? "manual"
          : isFullySolved
            ? "resolved"
            : "idle";

    if (fieldClearButton) {
      fieldClearButton.hidden = !isManual;
    }
  }
}

function renderSummary(result) {
  const summaryFields = ["stepCount", "rise", "depth", "angle", "projectedRun", "levelHeight", "runLength"];

  summary.innerHTML = summaryFields
    .map((key) => {
      const field = fieldMap.get(key);
      const isInvalid = result.invalid.includes(key);
      const isWarning = result.warning?.keys.includes(key) ?? false;
      const isDerived = Object.hasOwn(result.derived, key);
      const state = isInvalid ? "invalid" : isWarning ? "warning" : isDerived ? "derived" : "manual";
      const badge = isInvalid ? "Ristiriita" : isWarning ? "Varoitus" : isDerived ? "Laskettu" : "Syöte";
      const value =
        key === "stepCount" &&
        result.warning?.kind === "non_integer_step_count" &&
        result.warning.rawStepCount != null
          ? `${formatNumber(result.warning.rawStepCount, 2)} (ei kokonaisluku)`
          : formatValue(key, result.values[key]);

      const canFix =
        isWarning &&
        manualValues[key] != null &&
        getClosestFix(key, result.warning, manualValues, endWithRiserInput.checked) != null;
      const fixButton = canFix
        ? `<button class="summary-fix" type="button" data-fix-field="${key}">Korjaa lähimpään</button>`
        : "";

      const useAsInput =
        isDerived && !isInvalid && !isWarning
          ? getUseAsInputPlan(key, result, manualValues, endWithRiserInput.checked)
          : null;
      const useAsInputButton = useAsInput
        ? `<button class="summary-fix" type="button" data-adopt-field="${key}">${useAsInput.releaseKey == null ? "Käytä syötteenä" : `Käytä syötteenä, vapauta ${fieldMap.get(useAsInput.releaseKey)?.label ?? useAsInput.releaseKey}`}</button>`
        : "";

      return `<div class="summary-item" data-state="${state}"><dt>${field.label}</dt><dd>${value}</dd><span class="summary-badge">${badge}</span>${fixButton}${useAsInputButton}</div>`;
    })
    .join("");
}

function renderDiagram(result, endWithRiser) {
  diagram.innerHTML = renderDiagramMarkup(
    result.warning?.kind === "non_integer_step_count" ? {} : result.values,
    endWithRiser
  );
}

function refresh() {
  const endWithRiser = endWithRiserInput.checked;
  const result = solveGeometry(manualValues, endWithRiser);
  currentResult = result;
  renderInputs(result);
  renderSummary(result);
  renderDiagram(result, endWithRiser);
  setStatus(result.status.message, result.status.tone);
}

function updateManualField(fieldKey, rawValue) {
  const parsed = parseNumber(rawValue);
  if (parsed == null) {
    delete manualValues[fieldKey];
    return;
  }

  manualValues[fieldKey] = fieldKey === "stepCount" ? Math.round(parsed) : parsed;
}

function syncFieldValue(fieldKey, value) {
  const input = inputMap.get(fieldKey);
  const field = fieldMap.get(fieldKey);
  if (!input || !field) {
    return;
  }

  input.value = value == null ? "" : formatNumber(value, field.integer ? 0 : field.decimals);
}

form.addEventListener("input", (event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) {
    return;
  }

  updateManualField(input.dataset.field, input.value);
  refresh();
});

form.addEventListener("focusout", (event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement)) {
    return;
  }

  const fieldKey = input.dataset.field;
  if (!fieldKey) {
    return;
  }

  syncFieldValue(fieldKey, manualValues[fieldKey] ?? null);
});

form.addEventListener("click", (event) => {
  const button = event.target;
  if (!(button instanceof HTMLElement)) {
    return;
  }

  const fieldKey = button.dataset.clearField;
  if (!fieldKey) {
    return;
  }

  delete manualValues[fieldKey];
  syncFieldValue(fieldKey, null);
  refresh();
});

clearButton.addEventListener("click", () => {
  for (const key of Object.keys(manualValues)) {
    delete manualValues[key];
  }

  form.reset();
  endWithRiserInput.checked = false;
  refresh();
});

endWithRiserInput.addEventListener("change", refresh);

summary.addEventListener("click", (event) => {
  const button = event.target;
  if (!(button instanceof HTMLElement)) {
    return;
  }

  const fixField = button.dataset.fixField;
  if (fixField) {
    if (!currentResult?.warning) {
      return;
    }

    const fixedValue = getClosestFix(
      fixField,
      currentResult.warning,
      manualValues,
      endWithRiserInput.checked
    );
    if (fixedValue == null) {
      return;
    }

    manualValues[fixField] = fixedValue;
    syncFieldValue(fixField, fixedValue);
    refresh();
    return;
  }

  const adoptField = button.dataset.adoptField;
  if (!adoptField || !currentResult) {
    return;
  }

  const plan = getUseAsInputPlan(
    adoptField,
    currentResult,
    manualValues,
    endWithRiserInput.checked
  );
  if (plan == null) {
    return;
  }

  if (plan.releaseKey != null) {
    delete manualValues[plan.releaseKey];
    syncFieldValue(plan.releaseKey, null);
  }

  manualValues[adoptField] = plan.value;
  syncFieldValue(adoptField, plan.value);
  refresh();
});

refresh();
