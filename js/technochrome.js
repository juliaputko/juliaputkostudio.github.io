const canvas = document.querySelector("#chrome-canvas");
const stage = document.querySelector("#chrome-stage");
const context = canvas.getContext("2d", { willReadFrequently: true });
const hint = document.querySelector("#canvas-hint");
const statusLabel = document.querySelector("#chrome-status");
const brushButtons = [...document.querySelectorAll(".brush-button")];
const sizeInput = document.querySelector("#chrome-size");
const flowInput = document.querySelector("#chrome-flow");
const transparencyInput = document.querySelector("#chrome-transparency");
const glowInput = document.querySelector("#chrome-glow");
const colorInput = document.querySelector("#chrome-color");
const accentColorInput = document.querySelector("#chrome-accent-color");
const symmetryInput = document.querySelector("#chrome-symmetry");
const highlightInput = document.querySelector("#chrome-highlight");
const sizeValue = document.querySelector("#chrome-size-value");
const flowValue = document.querySelector("#chrome-flow-value");
const transparencyValue = document.querySelector("#chrome-transparency-value");
const glowValue = document.querySelector("#chrome-glow-value");
const undoButton = document.querySelector("#chrome-undo");
const clearButton = document.querySelector("#chrome-clear");
const downloadButton = document.querySelector("#chrome-download");

let activeBrush = "filament";
let drawing = false;
let lastPoint = null;
let strokePoints = [];
let strokeBase = null;
let initialized = false;
let resizeTimer = 0;
const history = [];
const MAX_HISTORY = 10;

const canvasSize = () => ({
  width: canvas.width / (window.devicePixelRatio > 1 ? Math.min(window.devicePixelRatio, 2) : 1),
  height: canvas.height / (window.devicePixelRatio > 1 ? Math.min(window.devicePixelRatio, 2) : 1),
});

const paintBackground = (width, height) => {
  context.save();
  context.globalAlpha = 1;
  context.shadowBlur = 0;
  context.fillStyle = "#020308";
  context.fillRect(0, 0, width, height);

  const glow = context.createRadialGradient(
    width * 0.5,
    height * 0.45,
    0,
    width * 0.5,
    height * 0.45,
    Math.max(width, height) * 0.72,
  );
  glow.addColorStop(0, "rgba(30, 36, 70, 0.42)");
  glow.addColorStop(0.55, "rgba(15, 8, 35, 0.22)");
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
  context.restore();
};

const resizeCanvas = () => {
  const rect = stage.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const oldCanvas = document.createElement("canvas");
  oldCanvas.width = canvas.width;
  oldCanvas.height = canvas.height;
  oldCanvas.getContext("2d").drawImage(canvas, 0, 0);

  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * pixelRatio);
  canvas.height = Math.round(rect.height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  paintBackground(rect.width, rect.height);

  if (initialized && oldCanvas.width && oldCanvas.height) {
    context.drawImage(oldCanvas, 0, 0, oldCanvas.width, oldCanvas.height, 0, 0, rect.width, rect.height);
  }

  initialized = true;
  history.length = 0;
  undoButton.disabled = true;
};

const saveHistory = () => {
  if (history.length >= MAX_HISTORY) history.shift();
  history.push(context.getImageData(0, 0, canvas.width, canvas.height));
  undoButton.disabled = false;
};

const getPoint = (event) => {
  const rect = canvas.getBoundingClientRect();
  return {
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
    pressure: event.pointerType === "pen" ? Math.max(0.25, event.pressure) : 0.72,
  };
};

const rotatePoint = (point, turns, width, height) => {
  const centerX = width / 2;
  const centerY = height / 2;
  let x = point.x - centerX;
  let y = point.y - centerY;

  for (let turn = 0; turn < turns; turn += 1) {
    [x, y] = [-y, x];
  }

  return { ...point, x: x + centerX, y: y + centerY };
};

const getPointSets = (points) => {
  const { width, height } = canvasSize();
  if (symmetryInput.value === "mirror") {
    return [
      points,
      points.map((point) => ({ ...point, x: width - point.x })),
    ];
  }

  if (symmetryInput.value === "quad") {
    return [0, 1, 2, 3].map((turns) =>
      points.map((point) => rotatePoint(point, turns, width, height)),
    );
  }

  return [points];
};

const strokeSmoothCurve = (points, width, style, alpha = 1, shadowBlur = 0, shadowColor = style) => {
  if (points.length < 2) return;

  context.beginPath();
  context.moveTo(points[0].x, points[0].y);

  if (points.length === 2) {
    context.lineTo(points[1].x, points[1].y);
  } else {
    for (let index = 1; index < points.length - 1; index += 1) {
      const current = points[index];
      const next = points[index + 1];
      const midpointX = (current.x + next.x) / 2;
      const midpointY = (current.y + next.y) / 2;
      context.quadraticCurveTo(current.x, current.y, midpointX, midpointY);
    }
    const finalPoint = points[points.length - 1];
    context.lineTo(finalPoint.x, finalPoint.y);
  }

  context.lineWidth = width;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.strokeStyle = style;
  context.globalAlpha = alpha;
  context.shadowBlur = shadowBlur;
  context.shadowColor = shadowColor;
  context.stroke();
};

const offsetPoints = (points, distance) => points.map((point, index) => {
  const previous = points[Math.max(0, index - 1)];
  const next = points[Math.min(points.length - 1, index + 1)];
  const deltaX = next.x - previous.x;
  const deltaY = next.y - previous.y;
  const length = Math.hypot(deltaX, deltaY) || 1;

  return {
    ...point,
    x: point.x - (deltaY / length) * distance,
    y: point.y + (deltaX / length) * distance,
  };
});

const organicNoise = (index, salt = 0) => {
  const value = Math.sin(index * 91.73 + salt * 271.19) * 43758.5453;
  return value - Math.floor(value);
};

const getDirection = (points, index) => {
  const previous = points[Math.max(0, index - 1)];
  const next = points[Math.min(points.length - 1, index + 1)];
  const deltaX = next.x - previous.x;
  const deltaY = next.y - previous.y;
  const length = Math.hypot(deltaX, deltaY) || 1;
  return {
    tangentX: deltaX / length,
    tangentY: deltaY / length,
    normalX: -deltaY / length,
    normalY: deltaX / length,
  };
};

const traceClosedShape = (points) => {
  if (points.length < 3) return;
  const last = points[points.length - 1];
  const first = points[0];
  context.beginPath();
  context.moveTo((last.x + first.x) / 2, (last.y + first.y) / 2);
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    context.quadraticCurveTo(point.x, point.y, (point.x + next.x) / 2, (point.y + next.y) / 2);
  });
  context.closePath();
};

const drawOrganicBody = (points, size, flow, color, glow, broad = false, showContrast = false) => {
  const left = [];
  const right = [];
  const lastIndex = Math.max(1, points.length - 1);

  points.forEach((point, index) => {
    const direction = getDirection(points, index);
    const progress = index / lastIndex;
    const taper = Math.pow(Math.max(0, Math.sin(progress * Math.PI)), 0.38);
    const pulse =
      broad
        ? 0.31 + Math.sin(index * 0.48 + 1.2) * 0.09 + organicNoise(index, 3) * 0.08
        : 0.13 + Math.sin(index * 0.62) * 0.045 + organicNoise(index, 5) * 0.035;
    const width = size * pulse * taper;

    left.push({
      x: point.x + direction.normalX * width,
      y: point.y + direction.normalY * width,
    });
    right.push({
      x: point.x - direction.normalX * width,
      y: point.y - direction.normalY * width,
    });
  });

  traceClosedShape([...left, ...right.reverse()]);
  context.fillStyle = color;
  context.globalAlpha = flow * (broad ? 0.72 : 0.9);
  context.shadowBlur = glow * 0.55;
  context.shadowColor = color;
  context.fill();

  if (showContrast) {
    context.lineWidth = Math.max(0.8, size * 0.035);
    context.strokeStyle = "#101018";
    context.globalAlpha = flow * 0.82;
    context.stroke();
  }

  if (broad && showContrast) {
    strokeSmoothCurve(
      offsetPoints(points, -size * 0.1),
      Math.max(1, size * 0.045),
      "#f4ffff",
      flow * 0.52,
      glow * 0.2,
      color,
    );
  }
};

const drawTendrilBranches = (points, size, flow, color, glow) => {
  const interval = Math.max(4, Math.floor(points.length / 9));
  for (let index = interval; index < points.length - 2; index += interval) {
    const point = points[index];
    const direction = getDirection(points, index);
    const side = Math.floor(index / interval) % 2 === 0 ? 1 : -1;
    const length = size * (0.65 + organicNoise(index, 7) * 0.9);
    const baseWidth = Math.max(1, size * 0.09);
    const tip = {
      x: point.x + direction.normalX * length * side + direction.tangentX * length * 0.24,
      y: point.y + direction.normalY * length * side + direction.tangentY * length * 0.24,
    };
    const control = {
      x: point.x + direction.normalX * length * 0.55 * side - direction.tangentX * length * 0.12,
      y: point.y + direction.normalY * length * 0.55 * side - direction.tangentY * length * 0.12,
    };

    context.beginPath();
    context.moveTo(
      point.x - direction.tangentX * baseWidth,
      point.y - direction.tangentY * baseWidth,
    );
    context.quadraticCurveTo(control.x, control.y, tip.x, tip.y);
    context.quadraticCurveTo(
      control.x + direction.tangentX * baseWidth,
      control.y + direction.tangentY * baseWidth,
      point.x + direction.tangentX * baseWidth,
      point.y + direction.tangentY * baseWidth,
    );
    context.closePath();
    context.fillStyle = color;
    context.globalAlpha = flow * 0.84;
    context.shadowBlur = glow * 0.4;
    context.shadowColor = color;
    context.fill();
  }
};

const drawNerve = (points, size, flow, color, glow, showContrast) => {
  strokeSmoothCurve(points, Math.max(1.1, size * 0.075), color, flow, glow * 0.55, color);
  const interval = Math.max(5, Math.floor(points.length / 8));

  for (let index = interval; index < points.length - 1; index += interval) {
    const point = points[index];
    const direction = getDirection(points, index);
    [-1, 1].forEach((side, branchIndex) => {
      const length = size * (0.45 + organicNoise(index, branchIndex + 12) * 0.85);
      const tipX = point.x + direction.normalX * length * side + direction.tangentX * length * 0.35;
      const tipY = point.y + direction.normalY * length * side + direction.tangentY * length * 0.35;
      context.beginPath();
      context.moveTo(point.x, point.y);
      context.quadraticCurveTo(
        point.x + direction.normalX * length * 0.32 * side,
        point.y + direction.normalY * length * 0.32 * side,
        tipX,
        tipY,
      );
      context.strokeStyle = showContrast && branchIndex === 1 ? "#eaffff" : color;
      context.lineWidth = Math.max(0.75, size * 0.04);
      context.lineCap = "round";
      context.globalAlpha = flow * 0.76;
      context.shadowBlur = glow * 0.35;
      context.shadowColor = color;
      context.stroke();
    });
  }
};

const sampleStroke = (points, spacing) => {
  const samples = [];
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1];
    const to = points[index];
    const distance = Math.hypot(to.x - from.x, to.y - from.y);
    const steps = Math.max(1, Math.ceil(distance / spacing));
    for (let step = 0; step < steps; step += 1) {
      const amount = step / steps;
      samples.push({
        x: from.x + (to.x - from.x) * amount,
        y: from.y + (to.y - from.y) * amount,
      });
    }
  }
  samples.push(points[points.length - 1]);
  return samples;
};

const drawSpray = (points, size, flow, color, glow) => {
  const samples = sampleStroke(points, Math.max(2, size * 0.09));
  const particleCount = Math.min(28, Math.max(12, Math.round(size * 0.52)));

  samples.forEach((point, sampleIndex) => {
    for (let particle = 0; particle < particleCount; particle += 1) {
      const particleIndex = sampleIndex * particleCount + particle;
      const angle = organicNoise(particleIndex, 21) * Math.PI * 2;
      const distance = Math.sqrt(organicNoise(particleIndex, 22)) * size * 0.92;
      const radius = 0.65 + organicNoise(particleIndex, 23) * Math.max(1, size * 0.06);

      context.beginPath();
      context.arc(
        point.x + Math.cos(angle) * distance,
        point.y + Math.sin(angle) * distance,
        radius,
        0,
        Math.PI * 2,
      );
      context.fillStyle = particle % 11 === 0 ? "#ffffff" : color;
      context.globalAlpha = flow * (0.28 + organicNoise(particleIndex, 24) * 0.5);
      context.shadowBlur = glow * 0.15;
      context.shadowColor = color;
      context.fill();
    }
  });
};

const drawSpikes = (points, size, flow, color, glow, showContrast) => {
  strokeSmoothCurve(
    points,
    Math.max(1.2, size * 0.08),
    showContrast ? "#eaffff" : color,
    flow,
    glow * 0.35,
    color,
  );
  const samples = sampleStroke(points, Math.max(3.5, size * 0.13));

  for (let index = 1; index < samples.length - 1; index += 1) {
    const point = samples[index];
    const direction = getDirection(samples, index);
    const side = index % 2 === 0 ? 1 : -1;
    const length = size * (0.28 + organicNoise(index, 31) * 0.62);

    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineTo(
      point.x + direction.normalX * length * side + direction.tangentX * length * 0.14,
      point.y + direction.normalY * length * side + direction.tangentY * length * 0.14,
    );
    context.strokeStyle = showContrast && index % 5 === 0 ? "#ffffff" : color;
    context.lineWidth = Math.max(0.8, size * 0.04);
    context.lineCap = "round";
    context.globalAlpha = flow * 0.88;
    context.shadowBlur = glow * 0.5;
    context.shadowColor = color;
    context.stroke();
  }
};

const makeStrokeGradient = (points, stops) => {
  const firstPoint = points[0];
  const finalPoint = points[points.length - 1];
  const gradient = context.createLinearGradient(firstPoint.x, firstPoint.y, finalPoint.x, finalPoint.y);
  stops.forEach(([position, stopColor]) => gradient.addColorStop(position, stopColor));
  return gradient;
};

const drawMercury = (points, size, flow, color, accentColor, glow) => {
  const samples = sampleStroke(points, Math.max(3, size * 0.2));
  samples.forEach((point, index) => {
    const radius = size * (0.3 + Math.sin(index * 1.7) * 0.035);
    const gradient = context.createRadialGradient(
      point.x - radius * 0.34,
      point.y - radius * 0.4,
      radius * 0.04,
      point.x,
      point.y,
      radius,
    );
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(0.2, "#c7fbff");
    gradient.addColorStop(0.43, color);
    gradient.addColorStop(0.7, accentColor);
    gradient.addColorStop(0.88, "#dbeeff");
    gradient.addColorStop(1, "#080812");

    context.beginPath();
    context.arc(point.x, point.y, radius, 0, Math.PI * 2);
    context.fillStyle = gradient;
    context.globalAlpha = flow;
    context.shadowBlur = glow;
    context.shadowColor = color;
    context.fill();
  });
};

const drawFuzz = (points, size, flow, color, glow, showContrast) => {
  for (let strand = -6; strand <= 6; strand += 1) {
    const fuzzyPoints = points.map((point, index) => {
      const direction = getDirection(points, index);
      const distance =
        strand * size * 0.055 + (organicNoise(index, strand + 40) - 0.5) * size * 0.18;
      return {
        ...point,
        x: point.x + direction.normalX * distance,
        y: point.y + direction.normalY * distance,
      };
    });
    const strandColor = showContrast && strand % 4 === 0 ? "#ffffff" : color;
    strokeSmoothCurve(
      fuzzyPoints,
      Math.max(0.7, size * 0.022),
      strandColor,
      flow * (0.2 + (6 - Math.abs(strand)) * 0.035),
      glow * 0.35,
      color,
    );
  }
};

const drawStroke = (points) => {
  if (points.length < 2) return;

  const opacity = 1 - Number(transparencyInput.value) / 100;
  const flow = (Number(flowInput.value) / 100) * opacity;
  const glow = Number(glowInput.value);
  const color = colorInput.value;
  const accentColor = accentColorInput.value;
  const showContrast = highlightInput.checked;
  const averagePressure =
    points.reduce((total, point) => total + point.pressure, 0) / points.length;
  const size = Number(sizeInput.value) * averagePressure;

  getPointSets(points).forEach((pointSet) => {
    if (activeBrush === "chrome") {
      strokeSmoothCurve(pointSet, size * 1.12, color, flow * 0.26, glow, color);
      strokeSmoothCurve(pointSet, size, "#080910", flow);
      strokeSmoothCurve(pointSet, size * 0.72, accentColor, flow);
      strokeSmoothCurve(pointSet, size * 0.48, "#eaffff", flow);
      strokeSmoothCurve(pointSet, size * 0.23, "#3e4661", flow);
      if (showContrast) {
        strokeSmoothCurve(pointSet, Math.max(1.1, size * 0.065), "#ffffff", flow * 0.92);
      }
      return;
    }

    if (activeBrush === "ribbon") {
      const gradient = makeStrokeGradient(pointSet, [
        [0, color],
        [0.32, "#f6ffff"],
        [0.58, accentColor],
        [1, color],
      ]);
      strokeSmoothCurve(pointSet, size * 1.12, "#070810", flow, glow, color);
      strokeSmoothCurve(pointSet, size * 0.82, gradient, flow, glow * 0.45, color);
      if (showContrast) {
        strokeSmoothCurve(pointSet, Math.max(1, size * 0.07), "#ffffff", flow * 0.8);
      }
      return;
    }

    if (activeBrush === "plasma") {
      strokeSmoothCurve(pointSet, size * 1.5, color, flow * 0.18, glow * 1.8, color);
      strokeSmoothCurve(pointSet, size * 0.62, color, flow * 0.72, glow, color);
      if (showContrast) {
        strokeSmoothCurve(pointSet, Math.max(1.5, size * 0.12), "#ffffff", flow, glow * 0.35, "#ffffff");
      }
      return;
    }

    if (activeBrush === "mercury") {
      drawMercury(pointSet, size, flow, color, accentColor, glow);
      return;
    }

    if (activeBrush === "blade") {
      strokeSmoothCurve(pointSet, size * 0.92, "#05060b", flow, glow * 0.45, color);
      strokeSmoothCurve(offsetPoints(pointSet, -size * 0.08), size * 0.65, accentColor, flow);
      strokeSmoothCurve(offsetPoints(pointSet, -size * 0.16), size * 0.34, "#f4ffff", flow);
      if (showContrast) {
        strokeSmoothCurve(offsetPoints(pointSet, -size * 0.23), Math.max(1.2, size * 0.065), "#ffffff", flow);
      }
      strokeSmoothCurve(offsetPoints(pointSet, size * 0.39), Math.max(1.2, size * 0.075), color, flow, glow, color);
      return;
    }

    if (activeBrush === "holo") {
      const gradient = makeStrokeGradient(pointSet, [
        [0, color],
        [0.22, "#ff8be8"],
        [0.45, "#f8ffff"],
        [0.68, accentColor],
        [1, color],
      ]);
      strokeSmoothCurve(pointSet, size, "#090a12", flow * 0.9, glow * 0.5, color);
      strokeSmoothCurve(pointSet, size * 0.78, gradient, flow * 0.72, glow, color);
      if (showContrast) {
        strokeSmoothCurve(offsetPoints(pointSet, -size * 0.17), size * 0.12, "#ffffff", flow * 0.76);
      }
      strokeSmoothCurve(offsetPoints(pointSet, size * 0.25), size * 0.08, color, flow, glow, color);
      return;
    }

    if (activeBrush === "fuzz") {
      drawFuzz(pointSet, size, flow, color, glow, showContrast);
      return;
    }

    if (activeBrush === "spray") {
      drawSpray(pointSet, size, flow, color, glow);
      return;
    }

    if (activeBrush === "spikes") {
      drawSpikes(pointSet, size, flow, color, glow, showContrast);
      return;
    }

    if (activeBrush === "tendril") {
      drawOrganicBody(pointSet, size, flow, color, glow, false, showContrast);
      drawTendrilBranches(pointSet, size, flow, color, glow);
      return;
    }

    if (activeBrush === "biomorph") {
      drawOrganicBody(pointSet, size, flow, color, glow, true, showContrast);
      return;
    }

    if (activeBrush === "nerve") {
      drawNerve(pointSet, size, flow, color, glow, showContrast);
      return;
    }

    if (activeBrush === "filament") {
      const strands = [
        [-0.34, color, 0.9],
        [-0.17, showContrast ? "#ffffff" : color, 0.72],
        [0, accentColor, 0.82],
        [0.17, showContrast ? "#ffffff" : color, 0.62],
        [0.34, color, 0.9],
      ];
      strands.forEach(([offset, strandColor, alpha]) => {
        strokeSmoothCurve(
          offsetPoints(pointSet, size * offset),
          Math.max(1, size * 0.055),
          strandColor,
          flow * alpha,
          glow * 0.7,
          strandColor,
        );
      });
      return;
    }

    strokeSmoothCurve(pointSet, size * 0.72, "#05060b", flow, glow * 0.3, color);
    strokeSmoothCurve(
      offsetPoints(pointSet, -size * 0.23),
      Math.max(1.3, size * 0.08),
      showContrast ? "#ffffff" : color,
      flow * 0.9,
    );
    strokeSmoothCurve(offsetPoints(pointSet, size * 0.23), Math.max(1.3, size * 0.08), color, flow, glow, color);
    strokeSmoothCurve(pointSet, Math.max(1, size * 0.035), accentColor, flow * 0.75);
  });

  context.globalAlpha = 1;
  context.shadowBlur = 0;
};

const beginStroke = (event) => {
  if (event.button !== undefined && event.button !== 0) return;
  drawing = true;
  saveHistory();
  lastPoint = getPoint(event);
  strokePoints = [lastPoint];
  strokeBase = document.createElement("canvas");
  strokeBase.width = canvas.width;
  strokeBase.height = canvas.height;
  strokeBase.getContext("2d").drawImage(canvas, 0, 0);
  canvas.setPointerCapture(event.pointerId);
  hint.classList.add("is-hidden");
  statusLabel.textContent = `${activeBrush.toUpperCase()} ACTIVE`;
};

const continueStroke = (event) => {
  if (!drawing) return;
  event.preventDefault();
  const point = getPoint(event);
  if (Math.hypot(point.x - lastPoint.x, point.y - lastPoint.y) < 1.5) return;
  strokePoints.push(point);
  lastPoint = point;

  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(strokeBase, 0, 0);
  context.restore();
  drawStroke(strokePoints);
};

const endStroke = (event) => {
  if (!drawing) return;
  drawing = false;
  lastPoint = null;
  strokePoints = [];
  strokeBase = null;
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  statusLabel.textContent = "POINTER READY";
};

brushButtons.forEach((button) => {
  button.addEventListener("click", () => {
    activeBrush = button.dataset.brush;
    brushButtons.forEach((item) => item.classList.toggle("is-active", item === button));
    statusLabel.textContent = `${activeBrush.toUpperCase()} SELECTED`;
  });
});

[
  [sizeInput, sizeValue, (value) => value],
  [flowInput, flowValue, (value) => `${value}%`],
  [transparencyInput, transparencyValue, (value) => `${value}%`],
  [glowInput, glowValue, (value) => value],
].forEach(([input, output, format]) => {
  input.addEventListener("input", () => {
    output.value = format(input.value);
  });
});

canvas.addEventListener("pointerdown", beginStroke);
canvas.addEventListener("pointermove", continueStroke);
canvas.addEventListener("pointerup", endStroke);
canvas.addEventListener("pointercancel", endStroke);

undoButton.addEventListener("click", () => {
  const previous = history.pop();
  if (!previous) return;
  context.putImageData(previous, 0, 0);
  undoButton.disabled = history.length === 0;
  statusLabel.textContent = "UNDONE";
});

clearButton.addEventListener("click", () => {
  saveHistory();
  const { width, height } = canvasSize();
  paintBackground(width, height);
  hint.classList.remove("is-hidden");
  statusLabel.textContent = "FIELD CLEARED";
});

downloadButton.addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `technochrome-${Date.now()}.png`;
  link.click();
  statusLabel.textContent = "PNG EXPORTED";
});

window.addEventListener("resize", () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(resizeCanvas, 180);
});

resizeCanvas();
