import { formatValue } from "./model.js";
import { overallAngleFromValues, treadCount } from "./solver.js";

function svgLine(x1, y1, x2, y2, extra = "") {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${extra} />`;
}

function svgText(x, y, text, extra = "") {
  return `<text x="${x}" y="${y}" ${extra}>${text}</text>`;
}

function svgLabelText(x, y, text, extra = "") {
  return svgText(
    x,
    y,
    text,
    `paint-order="stroke fill" stroke="rgba(255,255,255,0.92)" stroke-width="8" stroke-linejoin="round" ${extra}`
  );
}

function svgCadDimension(x1, y1, x2, y2, label, options = {}) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = Math.hypot(dx, dy) || 1;
  const px = -dy / length;
  const py = dx / length;
  const cap = options.cap ?? 8;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const labelOffset = options.labelOffset ?? -12;
  const textX = (x1 + x2) / 2 + px * labelOffset;
  const textY = (y1 + y2) / 2 + py * labelOffset;
  const stroke = options.stroke ?? "#1c1714";
  const textAnchor = options.textAnchor ?? "middle";

  return `
    ${svgLine(x1, y1, x2, y2, `stroke="${stroke}" stroke-width="1.5"`)}
    ${svgLine(x1 - px * cap, y1 - py * cap, x1 + px * cap, y1 + py * cap, `stroke="${stroke}" stroke-width="1.5"`)}
    ${svgLine(x2 - px * cap, y2 - py * cap, x2 + px * cap, y2 + py * cap, `stroke="${stroke}" stroke-width="1.5"`)}
    ${svgLabelText(textX, textY, label, `text-anchor="${textAnchor}" font-size="${options.fontSize ?? 16}" font-weight="600" fill="${stroke}" dominant-baseline="central" transform="rotate(${angle} ${textX} ${textY})"`)}
  `;
}

export function renderDiagramMarkup(values, endWithRiser) {
  if (
    values.stepCount == null ||
    values.rise == null ||
    values.depth == null ||
    !Number.isFinite(values.stepCount) ||
    !Number.isFinite(values.rise) ||
    !Number.isFinite(values.depth)
  ) {
    return `
      <rect x="0" y="0" width="780" height="560" rx="28" fill="rgba(255,255,255,0.72)"></rect>
      ${svgText(390, 250, "Anna riittävä yhdistelmä mittoja", 'text-anchor="middle" font-size="28" font-weight="700" fill="#1c1714"')}
      ${svgText(390, 290, "esim. askelmien määrä + nousu + etenemä", 'text-anchor="middle" font-size="18" fill="#5f544d"')}
    `;
  }

  const stepCount = Math.max(1, Math.round(values.stepCount));
  const treads = treadCount(stepCount, endWithRiser);
  if (treads == null || treads <= 0) {
    return `
      <rect x="0" y="0" width="780" height="560" rx="28" fill="rgba(255,255,255,0.72)"></rect>
      ${svgText(390, 270, "Portaiden geometrian ratkaisu ei ole vielä mielekäs.", 'text-anchor="middle" font-size="22" font-weight="700" fill="#1c1714"')}
    `;
  }

  const rise = values.rise;
  const depth = values.depth;
  const levelHeight = values.levelHeight ?? rise * stepCount;
  const projectedRun = values.projectedRun ?? depth * treads;
  const runLength = values.runLength ?? Math.hypot(levelHeight, projectedRun);
  const angle =
    overallAngleFromValues(
      {
        ...values,
        stepCount,
        rise,
        depth,
        levelHeight,
        projectedRun,
      },
      endWithRiser
    ) ?? (Math.atan(levelHeight / projectedRun) * 180) / Math.PI;

  const viewWidth = 780;
  const viewHeight = 560;
  const margin = { left: 90, right: 110, top: 70, bottom: 84 };
  const drawWidth = viewWidth - margin.left - margin.right;
  const drawHeight = viewHeight - margin.top - margin.bottom;

  // Keep the pixel scale tied to the canonical stair body, not to dimension
  // offsets or to the visible shortening caused by "Päättyy nousuun".
  const canonicalProjectedRun = stepCount * depth;
  const canonicalLevelHeight = stepCount * rise;
  const scale = Math.min(drawWidth / canonicalProjectedRun, drawHeight / canonicalLevelHeight);
  const originX = margin.left;
  const originY = viewHeight - margin.bottom;

  let stairPath = `M ${originX} ${originY}`;
  for (let i = 0; i < treads; i += 1) {
    const nextY = originY - rise * scale * (i + 1);
    const nextX = originX + depth * scale * (i + 1);
    stairPath += ` V ${nextY} H ${nextX}`;
  }
  if (endWithRiser) {
    stairPath += ` V ${originY - levelHeight * scale}`;
  }

  const topX = originX + projectedRun * scale;
  const topY = originY - levelHeight * scale;
  const leadingEdgeTopY = originY - treads * rise * scale;
  const angleRadius = 70;
  const angleStartX = originX + angleRadius;
  const angleStartY = originY;
  const angleEndX = originX + Math.cos((angle * Math.PI) / 180) * angleRadius;
  const angleEndY = originY - Math.sin((angle * Math.PI) / 180) * angleRadius;
  const angleMid = angle / 2;
  const angleHandleStartX =
    originX + Math.cos((angleMid * Math.PI) / 180) * (angleRadius + 6);
  const angleHandleStartY =
    originY - Math.sin((angleMid * Math.PI) / 180) * (angleRadius + 6);
  const angleHandleEndX = angleHandleStartX + 34;
  const angleHandleEndY = angleHandleStartY;
  const angleLabelX = angleHandleEndX + 10;
  const angleLabelY = angleHandleEndY;
  const firstRiserTopY = originY - rise * scale;
  const treadDimY = firstRiserTopY - 44;
  const topCaption = endWithRiser
    ? `${stepCount} nousua, ${treads} etenemää`
    : `${stepCount} askelmaa`;
  const riseDimX = originX - 64;
  const runUnitX = Math.cos((angle * Math.PI) / 180);
  const runUnitY = -Math.sin((angle * Math.PI) / 180);
  const runNormalX = -runUnitY;
  const runNormalY = runUnitX;
  const minClearance = Math.max(
    44,
    Math.min(96, 18 + Math.max(rise * scale, depth * scale) * 0.7)
  );
  const runDimOffset = -minClearance;
  const runWitnessInset = Math.max(10, minClearance - 26);
  const runBaseStartX = originX;
  const runBaseStartY = endWithRiser ? originY - rise * scale : originY;
  const runBaseEndX = topX;
  const runBaseEndY = topY;
  const runDimStartX = runBaseStartX + runNormalX * runDimOffset;
  const runDimStartY = runBaseStartY + runNormalY * runDimOffset;
  const runDimEndX = runBaseEndX + runNormalX * runDimOffset;
  const runDimEndY = runBaseEndY + runNormalY * runDimOffset;
  const runWitnessStartX = runBaseStartX + runNormalX * runWitnessInset;
  const runWitnessStartY = runBaseStartY + runNormalY * runWitnessInset;
  const runWitnessEndX = runBaseEndX + runNormalX * runWitnessInset;
  const runWitnessEndY = runBaseEndY + runNormalY * runWitnessInset;

  return `
    <rect x="0" y="0" width="${viewWidth}" height="${viewHeight}" rx="28" fill="rgba(255,255,255,0.72)"></rect>
    ${svgLine(originX - 18, originY, topX + 28, originY, 'stroke="#998f86" stroke-width="1.5" stroke-dasharray="6 8"')}
    ${svgLine(topX, topY - 22, topX, originY + 20, 'stroke="#998f86" stroke-width="1.5" stroke-dasharray="6 8"')}
    ${svgLine(originX, originY, topX, leadingEdgeTopY, 'stroke="#0f766e" stroke-width="6" stroke-linecap="round" opacity="0.2"')}
    <path d="${stairPath}" fill="none" stroke="#1c1714" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"></path>
    <circle cx="${originX}" cy="${originY}" r="5" fill="#1c1714"></circle>
    <circle cx="${topX}" cy="${topY}" r="5" fill="#1c1714"></circle>

    ${svgCadDimension(originX, originY + 42, topX, originY + 42, `Vaakapituus ${formatValue("projectedRun", projectedRun)}`)}
    ${svgLine(originX, originY + 28, originX, originY + 56, 'stroke="#1c1714" stroke-width="1.5"')}
    ${svgLine(topX, originY + 28, topX, originY + 56, 'stroke="#1c1714" stroke-width="1.5"')}

    ${svgCadDimension(topX + 42, originY, topX + 42, topY, `Korkeusero ${formatValue("levelHeight", levelHeight)}`)}
    ${svgLine(topX + 28, originY, topX + 56, originY, 'stroke="#1c1714" stroke-width="1.5"')}
    ${svgLine(topX + 28, topY, topX + 56, topY, 'stroke="#1c1714" stroke-width="1.5"')}

    ${svgCadDimension(runDimStartX, runDimStartY, runDimEndX, runDimEndY, `Juoksupituus ${formatValue("runLength", runLength)}`, { labelOffset: -18 })}
    ${svgLine(runWitnessStartX, runWitnessStartY, runDimStartX, runDimStartY, 'stroke="#1c1714" stroke-width="1.5"')}
    ${svgLine(runWitnessEndX, runWitnessEndY, runDimEndX, runDimEndY, 'stroke="#1c1714" stroke-width="1.5"')}

    ${svgCadDimension(originX, treadDimY, originX + depth * scale, treadDimY, `Etenemä ${formatValue("depth", depth)}`, { stroke: "#b45309", fontSize: 14, labelOffset: -16 })}
    ${svgLine(originX, firstRiserTopY, originX, treadDimY + 10, 'stroke="#b45309" stroke-width="1.5"')}
    ${svgLine(originX + depth * scale, firstRiserTopY, originX + depth * scale, treadDimY + 10, 'stroke="#b45309" stroke-width="1.5"')}

    ${svgCadDimension(riseDimX, originY, riseDimX, originY - rise * scale, `Nousu ${formatValue("rise", rise)}`, { stroke: "#b45309", fontSize: 14, labelOffset: -22 })}
    ${svgLine(originX, originY, riseDimX + 10, originY, 'stroke="#b45309" stroke-width="1.5"')}
    ${svgLine(originX, originY - rise * scale, riseDimX + 10, originY - rise * scale, 'stroke="#b45309" stroke-width="1.5"')}

    ${svgLine(originX, originY, originX + 88, originY, 'stroke="#0f766e" stroke-width="2"')}
    ${svgLine(originX, originY, originX + Math.cos((angle * Math.PI) / 180) * 88, originY - Math.sin((angle * Math.PI) / 180) * 88, 'stroke="#0f766e" stroke-width="2"')}
    <path d="M ${angleStartX} ${angleStartY} A ${angleRadius} ${angleRadius} 0 0 0 ${angleEndX} ${angleEndY}" fill="none" stroke="#0f766e" stroke-width="3"></path>
    ${svgLine(angleHandleStartX, angleHandleStartY, angleHandleEndX, angleHandleEndY, 'stroke="#0f766e" stroke-width="2"')}
    ${svgLabelText(angleLabelX, angleLabelY, `Kulma ${formatValue("angle", angle)}`, 'font-size="15" fill="#0f766e" font-weight="700" text-anchor="start" dominant-baseline="central"')}
    ${svgLabelText(topX - 6, topY - 18, topCaption, 'text-anchor="end" font-size="15" fill="#5f544d" font-weight="600"')}
  `;
}
