export const fields = [
  {
    key: "stepCount",
    label: "Askelmien määrä",
    decimals: 0,
    integer: true,
    min: 1,
    summary: true,
  },
  { key: "rise", label: "Nousu / askelma", unit: "mm", decimals: 1, min: 0 },
  { key: "depth", label: "Etenemä / askelma", unit: "mm", decimals: 1, min: 0 },
  { key: "angle", label: "Kulma", unit: "°", decimals: 2, min: 0, max: 89.9 },
  { key: "runLength", label: "Juoksupituus", unit: "mm", decimals: 1, min: 0 },
  { key: "projectedRun", label: "Vaakapituus", unit: "mm", decimals: 1, min: 0 },
  { key: "levelHeight", label: "Korkeusero", unit: "mm", decimals: 1, min: 0 },
];

export const fieldMap = new Map(fields.map((field) => [field.key, field]));

export function formatNumber(value, decimals = 1) {
  return new Intl.NumberFormat("fi-FI", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatValue(key, value) {
  const field = fieldMap.get(key);
  if (!field || value == null || !Number.isFinite(value)) {
    return "Ei tiedossa";
  }

  const decimals = field.integer ? 0 : field.decimals;
  const numeric = formatNumber(value, decimals);
  return field.unit ? `${numeric} ${field.unit}` : numeric;
}
