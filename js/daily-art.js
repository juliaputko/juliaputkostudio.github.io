const canvas = document.querySelector("#daily-canvas");
const context = canvas.getContext("2d");
const dateLabel = document.querySelector("#daily-date");
const signatureLabel = document.querySelector("#daily-signature");
const seedInput = document.querySelector("#daily-seed");
const randomizeButton = document.querySelector("#daily-randomize");
const downloadButton = document.querySelector("#daily-download");

const now = new Date();
const dateKey = [
  now.getFullYear(),
  String(now.getMonth() + 1).padStart(2, "0"),
  String(now.getDate()).padStart(2, "0"),
].join("-");

const hashText = (text) => {
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

const makeRandom = (seed) => {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};

const palette = ["#8f182f", "#c72b43", "#e46f73", "#efabb0", "#20222b", "#51627c", "#b9583d"];

const drawCurve = (random, wide) => {
  let x = random() * canvas.width;
  let y = random() * canvas.height;
  const color = palette[Math.floor(random() * palette.length)];

  context.beginPath();
  context.moveTo(x, y);

  const segments = 3 + Math.floor(random() * 5);
  for (let segment = 0; segment < segments; segment += 1) {
    const angle = random() * Math.PI * 2;
    const distance = 70 + random() * 190;
    const nextX = Math.max(-80, Math.min(canvas.width + 80, x + Math.cos(angle) * distance));
    const nextY = Math.max(-80, Math.min(canvas.height + 80, y + Math.sin(angle) * distance));
    const bend = (random() - 0.5) * 240;

    context.bezierCurveTo(
      x + Math.cos(angle + 1.2) * bend,
      y + Math.sin(angle + 1.2) * bend,
      nextX + Math.cos(angle - 1.2) * bend,
      nextY + Math.sin(angle - 1.2) * bend,
      nextX,
      nextY,
    );
    x = nextX;
    y = nextY;
  }

  context.strokeStyle = color;
  context.lineWidth = wide ? 4 + random() * 11 : 1 + random() * 3.5;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.globalAlpha = wide ? 0.72 : 0.62;
  context.stroke();
};

const drawOrganicShape = (random) => {
  const centerX = 40 + random() * (canvas.width - 80);
  const centerY = 40 + random() * (canvas.height - 80);
  let radiusX = 7 + random() * 38;
  let radiusY = 7 + random() * 38;
  if (random() > 0.5) radiusX *= 1.8 + random() * 1.6;
  else radiusY *= 1.8 + random() * 1.6;
  const pointCount = 6 + Math.floor(random() * 7);
  const points = [];

  for (let index = 0; index < pointCount; index += 1) {
    const angle = (index / pointCount) * Math.PI * 2;
    const pulse = 0.22 + random() * 1.18;
    points.push({
      x: centerX + Math.cos(angle) * radiusX * pulse,
      y: centerY + Math.sin(angle) * radiusY * pulse,
    });
  }

  const last = points[points.length - 1];
  const first = points[0];
  context.beginPath();
  context.moveTo((last.x + first.x) / 2, (last.y + first.y) / 2);
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    context.quadraticCurveTo(
      point.x,
      point.y,
      (point.x + next.x) / 2,
      (point.y + next.y) / 2,
    );
  });
  context.closePath();

  const color = palette[Math.floor(random() * palette.length)];
  context.strokeStyle = color;
  context.lineWidth = 0.7 + random() * 2.8;
  context.globalAlpha = 0.5 + random() * 0.34;
  context.stroke();
};

const drawArtwork = () => {
  const seed = Math.max(1, Number(seedInput.value) || 1);
  const random = makeRandom(hashText(`${dateKey}:${seed}`));

  context.globalAlpha = 1;
  context.globalCompositeOperation = "source-over";
  context.fillStyle = "#eee7dc";
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.globalCompositeOperation = "multiply";
  for (let index = 0; index < 24; index += 1) drawCurve(random, true);
  for (let index = 0; index < 38; index += 1) drawCurve(random, false);
  for (let index = 0; index < 72; index += 1) drawOrganicShape(random);

  for (let index = 0; index < 55; index += 1) {
    const x = random() * canvas.width;
    const y = random() * canvas.height;
    const radius = 0.8 + random() * 4.5;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = palette[Math.floor(random() * palette.length)];
    context.globalAlpha = 0.45 + random() * 0.35;
    context.fill();
  }

  context.globalCompositeOperation = "source-over";
  context.globalAlpha = 0.55;
  context.fillStyle = "#4c2630";
  context.font = "18px 'Courier New', monospace";
  context.fillText(`${dateKey} / ${seed}`, 28, canvas.height - 28);
  context.globalAlpha = 1;

  signatureLabel.textContent = `${dateKey.replaceAll("-", ".")} / ${seed}`;
};

const defaultSeed = (hashText(dateKey) % 999999) + 1;
seedInput.value = defaultSeed;
dateLabel.dateTime = dateKey;
dateLabel.textContent = now.toLocaleDateString(undefined, {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
});

seedInput.addEventListener("input", drawArtwork);

randomizeButton.addEventListener("click", () => {
  seedInput.value = Math.floor(Math.random() * 999999) + 1;
  drawArtwork();
});

downloadButton.addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `daily-art-${dateKey}-seed-${seedInput.value}.png`;
  link.click();
});

drawArtwork();
