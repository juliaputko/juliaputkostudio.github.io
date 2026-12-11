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

const range = (random, minimum, maximum) => minimum + random() * (maximum - minimum);
const pick = (random, values) => values[Math.floor(random() * values.length)];

const scenes = [
  {
    sky: ["#737d7d", "#aaa99f", "#cbc4b4"],
    distant: ["#6e786c", "#566056", "#414a41"],
    ground: ["#4c5842", "#29342a"],
    leaves: ["#334536", "#465446", "#5d6952", "#737760", "#2b3c30"],
    strange: ["#705960", "#766761", "#5e6c6d"],
  },
  {
    sky: ["#484b50", "#77746f", "#aaa08f"],
    distant: ["#4c5450", "#3d4540", "#2d352f"],
    ground: ["#394537", "#1e2921"],
    leaves: ["#293a2e", "#3e4e3e", "#53604c", "#686852", "#203128"],
    strange: ["#715b61", "#675f70", "#5c7470"],
  },
  {
    sky: ["#7d8988", "#a9afa4", "#cfc8b6"],
    distant: ["#778076", "#616b60", "#485047"],
    ground: ["#59624e", "#344034"],
    leaves: ["#3c4d3e", "#526251", "#66705d", "#7b7c65", "#314237"],
    strange: ["#735c60", "#7b6869", "#627173"],
  },
];

const drawSky = (random, scene) => {
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height * 0.72);
  scene.sky.forEach((color, index) => {
    gradient.addColorStop(index / (scene.sky.length - 1), color);
  });
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);

  const sunX = range(random, 130, 870);
  const sunY = range(random, 35, 135);
  const sunRadius = range(random, 45, 105);
  const glow = context.createRadialGradient(sunX, sunY, 2, sunX, sunY, sunRadius * 2.4);
  glow.addColorStop(0, "rgba(229,224,202,0.72)");
  glow.addColorStop(0.35, "rgba(198,190,174,0.24)");
  glow.addColorStop(1, "rgba(198,190,174,0)");
  context.fillStyle = glow;
  context.fillRect(0, 0, canvas.width, canvas.height * 0.7);

  for (let cloud = 0; cloud < 1; cloud += 1) {
    const x = range(random, -100, canvas.width + 100);
    const y = range(random, 25, 155);
    context.fillStyle = `rgba(225,226,210,${range(random, 0.04, 0.13)})`;
    for (let puff = 0; puff < 5; puff += 1) {
      context.beginPath();
      context.ellipse(
        x + range(random, -85, 85),
        y + range(random, -18, 18),
        range(random, 55, 135),
        range(random, 12, 35),
        range(random, -0.15, 0.15),
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  }
};

const drawTerrain = (random, scene) => {
  const horizon = range(random, 185, 265);

  context.globalAlpha = 1;
  const ground = context.createLinearGradient(0, horizon, 0, canvas.height);
  ground.addColorStop(0, scene.ground[0]);
  ground.addColorStop(1, scene.ground[1]);
  context.fillStyle = ground;
  context.beginPath();
  context.moveTo(0, horizon);
  for (let x = 0; x <= canvas.width; x += 55) {
    context.lineTo(x, horizon + Math.sin(x * 0.018) * 13 + range(random, -9, 9));
  }
  context.lineTo(canvas.width, canvas.height);
  context.lineTo(0, canvas.height);
  context.closePath();
  context.fill();
  return horizon;
};

const drawLeaf = (x, y, width, height, angle, color, alpha = 1, shape = 0.5) => {
  context.save();
  context.translate(x, y);
  context.rotate(angle);

  if (shape < 0.28) {
    context.beginPath();
    context.moveTo(-width, 0);
    context.lineTo(-width * 0.4, -height * 1.45);
    context.lineTo(0, -height * 0.35);
    context.lineTo(width * 0.35, -height * 1.1);
    context.lineTo(width, 0);
    context.lineTo(width * 0.25, height * 0.55);
    context.lineTo(-width * 0.45, height * 1.2);
    context.closePath();
  } else if (shape < 0.55) {
    context.beginPath();
    context.moveTo(-width, 0);
    context.bezierCurveTo(
      -width * 0.6,
      -height * 1.7,
      -width * 0.05,
      -height * 0.2,
      width,
      0,
    );
    context.bezierCurveTo(
      width * 0.25,
      height * 0.15,
      -width * 0.25,
      height * 1.65,
      -width,
      0,
    );
  } else {
    context.beginPath();
    context.moveTo(-width, 0);
    context.bezierCurveTo(-width * 0.35, -height, width * 0.55, -height, width, 0);
    context.bezierCurveTo(width * 0.45, height, -width * 0.35, height, -width, 0);
  }

  context.fillStyle = color;
  context.globalAlpha = alpha;
  context.fill();
  context.beginPath();
  context.moveTo(-width * 0.75, 0);
  context.lineTo(width * 0.72, 0);
  context.strokeStyle = "rgba(214,221,176,0.22)";
  context.lineWidth = 1;
  context.stroke();
  context.restore();
};

const drawLeafCluster = (random, scene, x, y, scale, strange) => {
  for (let leaf = 0; leaf < 8; leaf += 1) {
    const angle = random() * Math.PI * 2;
    const distance = range(random, 2, 24) * scale;
    const color =
      strange && random() > 0.7 ? pick(random, scene.strange) : pick(random, scene.leaves);
    drawLeaf(
      x + Math.cos(angle) * distance,
      y + Math.sin(angle) * distance * 0.65,
      range(random, 5, 13) * scale,
      range(random, 3, 8) * scale,
      angle + range(random, -0.5, 0.5),
      color,
      range(random, 0.62, 0.94),
      random(),
    );
  }
};

const drawTree = (random, scene, tree) => {
  const barkDark = pick(random, ["#241b17", "#30231b", "#3b2b20", "#29251d"]);
  const barkLight = pick(random, ["#5e4936", "#73563b", "#694832", "#53513c"]);
  const strange = random() < 0.58;

  const branch = (x, y, length, angle, width, depth) => {
    const bend = range(random, -0.3, 0.3);
    const endX = x + Math.cos(angle) * length;
    const endY = y + Math.sin(angle) * length;
    const perpendicularX = Math.cos(angle + Math.PI / 2);
    const perpendicularY = Math.sin(angle + Math.PI / 2);
    const branchShape = random();
    context.beginPath();
    context.moveTo(x, y);
    if (branchShape < 0.34) {
      const kink = range(random, -0.5, 0.5) * length;
      context.lineTo(
        x + Math.cos(angle) * length * 0.42 + perpendicularX * kink,
        y + Math.sin(angle) * length * 0.42 + perpendicularY * kink,
      );
      context.lineTo(
        x + Math.cos(angle) * length * 0.72 - perpendicularX * kink * 0.45,
        y + Math.sin(angle) * length * 0.72 - perpendicularY * kink * 0.45,
      );
      context.lineTo(endX, endY);
    } else if (branchShape < 0.72) {
      const firstBend = range(random, -0.65, 0.65) * length;
      const secondBend = range(random, -0.65, 0.65) * length;
      context.bezierCurveTo(
        x + Math.cos(angle) * length * 0.25 + perpendicularX * firstBend,
        y + Math.sin(angle) * length * 0.25 + perpendicularY * firstBend,
        x + Math.cos(angle) * length * 0.78 + perpendicularX * secondBend,
        y + Math.sin(angle) * length * 0.78 + perpendicularY * secondBend,
        endX,
        endY,
      );
    } else {
      context.quadraticCurveTo(
        x + Math.cos(angle + bend) * length * 0.56,
        y + Math.sin(angle + bend) * length * 0.56,
        endX,
        endY,
      );
    }
    context.strokeStyle =
      strange && random() < 0.13 ? pick(random, scene.strange) : barkDark;
    context.lineWidth = width + 2;
    context.lineCap = "round";
    context.stroke();
    context.strokeStyle = barkLight;
    context.lineWidth = Math.max(1, width * 0.48);
    context.globalAlpha = 0.58;
    context.stroke();
    context.globalAlpha = 1;

    if (depth <= 0 || length < 13) {
      if (strange && random() < 0.24) {
        context.beginPath();
        context.arc(
          endX + range(random, -8, 8),
          endY + range(random, -8, 8),
          range(random, 5, 18) * tree.scale,
          0,
          Math.PI * range(random, 1.2, 2),
        );
        context.strokeStyle = pick(random, scene.strange);
        context.lineWidth = range(random, 0.8, 2.5);
        context.globalAlpha = 0.6;
        context.stroke();
        context.globalAlpha = 1;
      }
      drawLeafCluster(random, scene, endX, endY, tree.scale, strange);
      return;
    }

    const spread = range(random, 0.25, strange ? 1.18 : 0.68);
    branch(
      endX,
      endY,
      length * range(random, 0.63, 0.78),
      angle - spread,
      width * 0.68,
      depth - 1,
    );
    branch(
      endX,
      endY,
      length * range(random, 0.62, 0.79),
      angle + spread,
      width * 0.68,
      depth - 1,
    );
    if (depth > 1 && random() > (strange ? 0.38 : 0.62)) {
      branch(
        endX,
        endY,
        length * range(random, 0.58, 0.72),
        angle + range(random, -0.2, 0.2),
        width * 0.58,
        depth - 1,
      );
    }
  };

  const height = range(random, 145, 275) * tree.scale;
  branch(
    tree.x,
    tree.y,
    height * 0.38,
    -Math.PI / 2 + range(random, -0.15, 0.15),
    16 * tree.scale,
    5,
  );

  if (strange) {
    context.beginPath();
    context.ellipse(
      tree.x + range(random, -25, 25),
      tree.y - height * range(random, 0.55, 0.9),
      height * range(random, 0.18, 0.34),
      height * range(random, 0.08, 0.17),
      range(random, -0.6, 0.6),
      0,
      Math.PI * 2,
    );
    context.strokeStyle = pick(random, scene.strange);
    context.lineWidth = range(random, 1.5, 4);
    context.globalAlpha = 0.5;
    context.stroke();
    context.globalAlpha = 1;
  }
};

const drawGroundPlant = (random, scene, horizon, foreground = false) => {
  const x = range(random, 0, canvas.width);
  const y = range(random, horizon + 25, canvas.height + 20);
  const perspective = (y - horizon) / (canvas.height - horizon);
  const height = range(random, 25, foreground ? 115 : 70) * (0.45 + perspective);
  const lean = range(random, -25, 25);

  context.beginPath();
  context.moveTo(x, y);
  context.quadraticCurveTo(x + lean * 0.3, y - height * 0.55, x + lean, y - height);
  context.strokeStyle = pick(random, ["#263b26", "#3d5331", "#52623a"]);
  context.lineWidth = range(random, 1.3, 3.5) * (0.5 + perspective);
  context.stroke();

  const leafCount = 4 + Math.floor(random() * 6);
  for (let leaf = 1; leaf <= leafCount; leaf += 1) {
    const amount = leaf / (leafCount + 1);
    const leafX = x + lean * amount;
    const leafY = y - height * amount;
    const side = leaf % 2 ? -1 : 1;
    drawLeaf(
      leafX,
      leafY,
      range(random, 7, 17) * (0.5 + perspective),
      range(random, 3, 8) * (0.5 + perspective),
      side * range(random, 0.15, 0.7),
      pick(random, scene.leaves),
      0.82,
      random(),
    );
  }

  if (random() < 0.2) {
    context.beginPath();
    context.arc(x + lean, y - height, range(random, 3, 8), 0, Math.PI * 2);
    context.fillStyle = pick(random, ["#15291e", "#203526", "#29422f"]);
    context.globalAlpha = 0.78;
    context.fill();
    context.globalAlpha = 1;
  }
};

const drawFern = (random, scene, horizon) => {
  const x = range(random, 0, canvas.width);
  const y = range(random, horizon + 40, canvas.height + 15);
  const perspective = (y - horizon) / (canvas.height - horizon);
  const height = range(random, 35, 115) * (0.45 + perspective);
  const lean = range(random, -32, 32);

  context.beginPath();
  context.moveTo(x, y);
  context.quadraticCurveTo(x - lean * 0.4, y - height * 0.55, x + lean, y - height);
  context.strokeStyle = pick(random, ["#233d29", "#385234", "#53623a"]);
  context.lineWidth = range(random, 1, 2.8);
  context.stroke();

  const fronds = 5 + Math.floor(random() * 7);
  for (let index = 1; index < fronds; index += 1) {
    const amount = index / fronds;
    const centerX = x + lean * amount;
    const centerY = y - height * amount;
    const width = (1 - amount * 0.55) * range(random, 12, 27) * (0.5 + perspective);
    [-1, 1].forEach((side) => {
      drawLeaf(
        centerX + side * width * 0.45,
        centerY,
        width,
        width * range(random, 0.2, 0.42),
        side * range(random, 0.05, 0.45),
        pick(random, scene.leaves),
        0.8,
        random(),
      );
    });
  }
};

const drawRosette = (random, scene, horizon) => {
  const x = range(random, 0, canvas.width);
  const y = range(random, horizon + 80, canvas.height + 10);
  const perspective = (y - horizon) / (canvas.height - horizon);
  const radius = range(random, 15, 42) * (0.45 + perspective);
  const leaves = 7 + Math.floor(random() * 9);

  for (let index = 0; index < leaves; index += 1) {
    const angle = (index / leaves) * Math.PI * 2 + range(random, -0.18, 0.18);
    drawLeaf(
      x + Math.cos(angle) * radius * 0.35,
      y + Math.sin(angle) * radius * 0.18,
      radius * range(random, 0.55, 1.05),
      radius * range(random, 0.14, 0.34),
      angle,
      pick(random, scene.leaves),
      range(random, 0.7, 0.92),
      random(),
    );
  }

  if (random() < 0.35) {
    context.beginPath();
    context.arc(x, y, radius * 0.18, 0, Math.PI * 2);
    context.fillStyle = pick(random, ["#14271c", "#1d3323", "#29432e"]);
    context.fill();
  }
};

const drawGrassClump = (random, scene, horizon) => {
  const x = range(random, 0, canvas.width);
  const y = range(random, horizon + 20, canvas.height + 15);
  const perspective = (y - horizon) / (canvas.height - horizon);
  const blades = 7 + Math.floor(random() * 13);

  context.strokeStyle = pick(random, scene.leaves);
  context.lineWidth = range(random, 0.7, 2.2) * (0.5 + perspective);
  context.globalAlpha = 0.78;
  for (let blade = 0; blade < blades; blade += 1) {
    const height = range(random, 20, 90) * (0.45 + perspective);
    const lean = range(random, -40, 40);
    context.beginPath();
    context.moveTo(x + range(random, -9, 9), y);
    context.quadraticCurveTo(x + lean * 0.35, y - height * 0.55, x + lean, y - height);
    context.stroke();
  }
  context.globalAlpha = 1;
};

const drawReedPatch = (random, scene, horizon) => {
  const centerX = range(random, 0, canvas.width);
  const baseY = range(random, horizon + 40, canvas.height + 10);
  const perspective = (baseY - horizon) / (canvas.height - horizon);
  const reeds = 3 + Math.floor(random() * 8);

  for (let reed = 0; reed < reeds; reed += 1) {
    const x = centerX + range(random, -24, 24);
    const height = range(random, 45, 150) * (0.45 + perspective);
    const tipX = x + range(random, -18, 18);
    context.beginPath();
    context.moveTo(x, baseY);
    context.quadraticCurveTo(x + range(random, -12, 12), baseY - height * 0.6, tipX, baseY - height);
    context.strokeStyle = pick(random, ["#31462d", "#4d5a31", "#6e7041"]);
    context.lineWidth = range(random, 1, 2.5);
    context.stroke();
    context.beginPath();
    context.ellipse(
      tipX,
      baseY - height - 7,
      range(random, 3, 6),
      range(random, 9, 18),
      range(random, -0.2, 0.2),
      0,
      Math.PI * 2,
    );
    context.fillStyle = random() < 0.18 ? pick(random, scene.strange) : "#564536";
    context.fill();
  }
};

const drawSucculent = (random, scene, horizon) => {
  const x = range(random, 15, canvas.width - 15);
  const y = range(random, horizon + 100, canvas.height + 10);
  const perspective = (y - horizon) / (canvas.height - horizon);
  const height = range(random, 35, 115) * (0.5 + perspective);
  const width = range(random, 8, 20) * (0.5 + perspective);
  const color = pick(random, ["#42604a", "#58745b", "#6e8061", "#3c5943"]);

  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x + range(random, -8, 8), y - height);
  context.stroke();

  [-1, 1].forEach((side) => {
    if (random() < 0.22) return;
    const armY = y - height * range(random, 0.35, 0.72);
    context.beginPath();
    context.moveTo(x, armY);
    context.quadraticCurveTo(
      x + side * width * 2.3,
      armY,
      x + side * width * 2.3,
      armY - height * range(random, 0.18, 0.38),
    );
    context.stroke();
  });

  if (random() < 0.45) {
    context.fillStyle = pick(random, ["#14271c", "#1d3323", "#29432e"]);
    context.beginPath();
    context.arc(x, y - height - width * 0.35, width * 0.55, 0, Math.PI * 2);
    context.fill();
  }
};

const drawBroadLeafPlant = (random, scene, horizon) => {
  const x = range(random, 0, canvas.width);
  const y = range(random, horizon + 90, canvas.height + 20);
  const perspective = (y - horizon) / (canvas.height - horizon);
  const leaves = 3 + Math.floor(random() * 5);

  for (let index = 0; index < leaves; index += 1) {
    const angle = range(random, -2.7, -0.45);
    const stemLength = range(random, 28, 95) * (0.45 + perspective);
    const leafX = x + Math.cos(angle) * stemLength;
    const leafY = y + Math.sin(angle) * stemLength;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(leafX, leafY);
    context.strokeStyle = "#304931";
    context.lineWidth = range(random, 1.5, 3.5);
    context.stroke();
    drawLeaf(
      leafX,
      leafY,
      range(random, 18, 38) * (0.45 + perspective),
      range(random, 10, 25) * (0.45 + perspective),
      angle,
      pick(random, scene.leaves),
      0.86,
      random() * 0.5,
    );
  }
};

const drawFlowerPatch = (random, scene, horizon) => {
  const centerX = range(random, 0, canvas.width);
  const baseY = range(random, horizon + 50, canvas.height + 10);
  const perspective = (baseY - horizon) / (canvas.height - horizon);
  const flowers = 3 + Math.floor(random() * 7);

  for (let flower = 0; flower < flowers; flower += 1) {
    const x = centerX + range(random, -35, 35);
    const height = range(random, 20, 85) * (0.5 + perspective);
    const radius = range(random, 3, 8) * (0.5 + perspective);
    context.beginPath();
    context.moveTo(x, baseY);
    context.quadraticCurveTo(x + range(random, -12, 12), baseY - height * 0.55, x, baseY - height);
    context.strokeStyle = "#3e5637";
    context.lineWidth = range(random, 1, 2);
    context.stroke();
    const petals = 4 + Math.floor(random() * 5);
    context.fillStyle = pick(random, ["#14271c", "#1d3323", "#29432e"]);
    for (let petal = 0; petal < petals; petal += 1) {
      const angle = (petal / petals) * Math.PI * 2;
      context.beginPath();
      context.ellipse(
        x + Math.cos(angle) * radius,
        baseY - height + Math.sin(angle) * radius,
        radius,
        radius * 0.45,
        angle,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
  }
};

const drawLilyPatch = (random, scene, horizon) => {
  const centerX = range(random, 0, canvas.width);
  const baseY = range(random, horizon + 65, canvas.height + 15);
  const perspective = (baseY - horizon) / (canvas.height - horizon);
  const blossoms = 2 + Math.floor(random() * 5);

  for (let blossom = 0; blossom < blossoms; blossom += 1) {
    const x = centerX + range(random, -45, 45);
    const height = range(random, 45, 125) * (0.5 + perspective);
    const flowerY = baseY - height;
    const flowerSize = range(random, 8, 18) * (0.5 + perspective);

    context.beginPath();
    context.moveTo(x, baseY);
    context.quadraticCurveTo(
      x + range(random, -18, 18),
      baseY - height * 0.55,
      x + range(random, -7, 7),
      flowerY,
    );
    context.strokeStyle = pick(random, ["#344a32", "#4a5d3d", "#596443"]);
    context.lineWidth = range(random, 1.2, 2.8);
    context.stroke();

    const petalColor = pick(random, [
      "#c5c0ae",
      "#aaa397",
      "#9a878a",
      ...scene.strange,
    ]);
    const petals = 5 + Math.floor(random() * 3);
    for (let petal = 0; petal < petals; petal += 1) {
      const angle = (petal / petals) * Math.PI * 2 + range(random, -0.12, 0.12);
      const directionX = Math.cos(angle);
      const directionY = Math.sin(angle) * 0.62;
      const perpendicularX = -Math.sin(angle);
      const perpendicularY = Math.cos(angle) * 0.62;
      const length = flowerSize * range(random, 1.15, 1.65);
      const width = flowerSize * range(random, 0.42, 0.68);
      const baseX = x + directionX * flowerSize * 0.12;
      const baseY = flowerY + directionY * flowerSize * 0.12;
      const shoulderX = x + directionX * length * 0.48;
      const shoulderY = flowerY + directionY * length * 0.48;
      const tipX = x + directionX * length;
      const tipY = flowerY + directionY * length;
      const leftX = shoulderX + perpendicularX * width;
      const leftY = shoulderY + perpendicularY * width;
      const rightX = shoulderX - perpendicularX * width;
      const rightY = shoulderY - perpendicularY * width;

      const petalGradient = context.createLinearGradient(baseX, baseY, tipX, tipY);
      petalGradient.addColorStop(0, "#ddd7c5");
      petalGradient.addColorStop(0.42, petalColor);
      petalGradient.addColorStop(1, "#4c4942");
      context.beginPath();
      context.moveTo(baseX, baseY);
      context.lineTo(leftX, leftY);
      context.lineTo(tipX, tipY);
      context.lineTo(rightX, rightY);
      context.closePath();
      context.fillStyle = petalGradient;
      context.globalAlpha = 0.9;
      context.fill();

      context.beginPath();
      context.moveTo(baseX, baseY);
      context.lineTo(leftX, leftY);
      context.lineTo(tipX, tipY);
      context.closePath();
      context.fillStyle = "rgba(235,231,211,0.2)";
      context.fill();

      context.beginPath();
      context.moveTo(baseX, baseY);
      context.lineTo(tipX, tipY);
      context.strokeStyle = "rgba(45,42,37,0.52)";
      context.lineWidth = Math.max(0.8, flowerSize * 0.07);
      context.stroke();

      context.strokeStyle = "rgba(35,32,29,0.5)";
      context.lineWidth = Math.max(0.7, flowerSize * 0.055);
      context.strokeRect(
        tipX - flowerSize * 0.04,
        tipY - flowerSize * 0.04,
        flowerSize * 0.08,
        flowerSize * 0.08,
      );
    }
    context.globalAlpha = 1;

    context.fillStyle = "#342d27";
    for (let stamen = 0; stamen < 3; stamen += 1) {
      context.beginPath();
      context.arc(
        x + range(random, -3, 3),
        flowerY + range(random, -3, 3),
        range(random, 1, 2.4),
        0,
        Math.PI * 2,
      );
      context.fill();
    }

    [-1, 1].forEach((side) => {
      drawLeaf(
        x + side * flowerSize * 0.45,
        baseY - height * range(random, 0.25, 0.55),
        flowerSize * range(random, 1.2, 2.1),
        flowerSize * range(random, 0.15, 0.32),
        side * range(random, 0.2, 0.7),
        pick(random, scene.leaves),
        0.85,
        range(random, 0.55, 1),
      );
    });
  }
};

const drawBamboo = (random, scene, horizon) => {
  const centerX = range(random, 0, canvas.width);
  const baseY = range(random, horizon + 40, canvas.height + 30);
  const perspective = (baseY - horizon) / (canvas.height - horizon);
  const stalks = 3 + Math.floor(random() * 6);

  for (let stalk = 0; stalk < stalks; stalk += 1) {
    const x = centerX + range(random, -35, 35);
    const height = range(random, 90, 245) * (0.45 + perspective);
    const width = range(random, 3, 8) * (0.5 + perspective);
    const lean = range(random, -24, 24);
    context.strokeStyle = pick(random, ["#354936", "#485844", "#5b634c"]);
    context.lineWidth = width;
    context.lineCap = "butt";
    context.beginPath();
    context.moveTo(x, baseY);
    context.lineTo(x + lean, baseY - height);
    context.stroke();

    const joints = 4 + Math.floor(random() * 5);
    for (let joint = 1; joint < joints; joint += 1) {
      const amount = joint / joints;
      const jointX = x + lean * amount;
      const jointY = baseY - height * amount;
      context.beginPath();
      context.moveTo(jointX - width, jointY);
      context.lineTo(jointX + width, jointY);
      context.strokeStyle = "#1f3025";
      context.lineWidth = Math.max(1, width * 0.25);
      context.stroke();

      if (random() < 0.72) {
        const side = joint % 2 ? -1 : 1;
        const branchLength = range(random, 15, 42) * (0.5 + perspective);
        context.beginPath();
        context.moveTo(jointX, jointY);
        context.lineTo(jointX + side * branchLength, jointY - branchLength * 0.45);
        context.strokeStyle = "#314331";
        context.lineWidth = Math.max(1, width * 0.3);
        context.stroke();
        for (let leaf = 0; leaf < 3; leaf += 1) {
          drawLeaf(
            jointX + side * branchLength * range(random, 0.45, 1),
            jointY - branchLength * range(random, 0.2, 0.65),
            range(random, 7, 15) * (0.5 + perspective),
            range(random, 1.8, 4.5) * (0.5 + perspective),
            side * range(random, 0.1, 0.65),
            pick(random, scene.leaves),
            0.84,
            range(random, 0.55, 1),
          );
        }
      }
    }
  }
};

const drawLotus = (random, scene, horizon) => {
  const x = range(random, 0, canvas.width);
  const y = range(random, horizon + 80, canvas.height + 20);
  const perspective = (y - horizon) / (canvas.height - horizon);
  const size = range(random, 10, 25) * (0.5 + perspective);

  context.beginPath();
  context.ellipse(
    x + range(random, -15, 15),
    y,
    size * 1.9,
    size * 0.55,
    range(random, -0.3, 0.3),
    0,
    Math.PI * 2,
  );
  context.fillStyle = pick(random, ["#394b3b", "#4d5d49", "#5d6954"]);
  context.globalAlpha = 0.82;
  context.fill();

  const layers = 2 + Math.floor(random() * 2);
  for (let layer = layers; layer >= 1; layer -= 1) {
    const petals = 5 + layer * 2;
    for (let petal = 0; petal < petals; petal += 1) {
      const angle = (petal / petals) * Math.PI * 2;
      const radius = size * layer * 0.42;
      const tipX = x + Math.cos(angle) * radius;
      const tipY = y - size * 0.8 + Math.sin(angle) * radius * 0.38;
      context.beginPath();
      context.moveTo(x, y - size * 0.55);
      context.lineTo(
        tipX - Math.sin(angle) * size * 0.35,
        tipY + Math.cos(angle) * size * 0.18,
      );
      context.lineTo(tipX, tipY - size * 0.5);
      context.lineTo(
        tipX + Math.sin(angle) * size * 0.35,
        tipY - Math.cos(angle) * size * 0.18,
      );
      context.closePath();
      context.fillStyle =
        layer === 1
          ? "#304c36"
          : pick(random, ["#14271c", "#1d3323", "#29432e", "#36513a"]);
      context.globalAlpha = 0.74;
      context.fill();
    }
  }
  context.globalAlpha = 1;
};

const drawCrane = (random, horizon) => {
  const x = range(random, 80, canvas.width - 80);
  const y = range(random, 25, Math.max(45, horizon - 45));
  const size = range(random, 12, 27);
  const facing = random() > 0.5 ? 1 : -1;

  context.fillStyle = "rgba(40,42,38,0.82)";
  context.beginPath();
  context.ellipse(x, y, size, size * 0.38, range(random, -0.2, 0.2), 0, Math.PI * 2);
  context.fill();

  context.strokeStyle = "rgba(34,36,33,0.86)";
  context.lineWidth = Math.max(1.2, size * 0.13);
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(x + facing * size * 0.75, y - size * 0.05);
  context.bezierCurveTo(
    x + facing * size * 1.15,
    y - size * 0.4,
    x + facing * size * 0.9,
    y - size * 1.15,
    x + facing * size * 1.38,
    y - size * 1.38,
  );
  context.stroke();
  context.beginPath();
  context.moveTo(x - size * 0.25, y + size * 0.25);
  context.lineTo(x - size * 0.35, y + size * 1.45);
  context.moveTo(x + size * 0.15, y + size * 0.25);
  context.lineTo(x + size * 0.28, y + size * 1.5);
  context.stroke();
};

const drawDragonfly = (random, scene, horizon) => {
  const x = range(random, 20, canvas.width - 20);
  const y = range(random, horizon - 10, canvas.height - 30);
  const size = range(random, 4, 10);
  context.strokeStyle = "#222922";
  context.lineWidth = 1.4;
  context.beginPath();
  context.moveTo(x, y - size);
  context.lineTo(x, y + size);
  context.stroke();
  context.fillStyle = pick(random, scene.strange);
  context.globalAlpha = 0.38;
  [-1, 1].forEach((side) => {
    context.beginPath();
    context.ellipse(x + side * size, y - size * 0.3, size * 1.35, size * 0.38, side * 0.35, 0, Math.PI * 2);
    context.fill();
  });
  context.globalAlpha = 1;
};

const drawCat = (random, horizon) => {
  const x = range(random, 70, canvas.width - 70);
  const y = range(random, horizon + 180, canvas.height - 25);
  const perspective = (y - horizon) / (canvas.height - horizon);
  const size = range(random, 18, 30) * (0.65 + perspective);
  const facing = random() > 0.5 ? 1 : -1;
  const fur = pick(random, ["#090b0a", "#171a18", "#262822", "#302d28"]);

  context.fillStyle = fur;
  context.beginPath();
  context.ellipse(x, y - size * 0.7, size * 0.72, size, -facing * 0.16, 0, Math.PI * 2);
  context.fill();

  const headX = x + facing * size * 0.28;
  const headY = y - size * 1.65;
  context.beginPath();
  context.arc(headX, headY, size * 0.5, 0, Math.PI * 2);
  context.fill();

  context.beginPath();
  context.moveTo(headX - size * 0.42, headY - size * 0.25);
  context.lineTo(headX - size * 0.26, headY - size * 0.82);
  context.lineTo(headX - size * 0.02, headY - size * 0.4);
  context.closePath();
  context.moveTo(headX + size * 0.42, headY - size * 0.25);
  context.lineTo(headX + size * 0.25, headY - size * 0.82);
  context.lineTo(headX + size * 0.02, headY - size * 0.4);
  context.closePath();
  context.fill();

  context.strokeStyle = fur;
  context.lineWidth = size * 0.18;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(x - facing * size * 0.52, y - size * 0.82);
  context.bezierCurveTo(
    x - facing * size * 1.25,
    y - size * 1.25,
    x - facing * size * 1.4,
    y - size * 2.15,
    x - facing * size * 0.75,
    y - size * 2.35,
  );
  context.stroke();

  context.strokeStyle = "#0c0e0c";
  context.lineWidth = size * 0.14;
  context.beginPath();
  context.moveTo(x - size * 0.32, y - size * 0.3);
  context.lineTo(x - size * 0.4, y);
  context.moveTo(x + size * 0.28, y - size * 0.3);
  context.lineTo(x + size * 0.38, y);
  context.stroke();

  context.fillStyle = "#a9aa78";
  [-1, 1].forEach((side) => {
    context.beginPath();
    context.ellipse(
      headX + side * size * 0.19,
      headY - size * 0.05,
      size * 0.055,
      size * 0.095,
      0,
      0,
      Math.PI * 2,
    );
    context.fill();
  });
};

const drawVine = (random, scene, horizon) => {
  let x = range(random, 0, canvas.width);
  let y = range(random, horizon + 120, canvas.height + 30);
  const points = [{ x, y }];
  const segments = 5 + Math.floor(random() * 7);
  const direction = random() > 0.5 ? 1 : -1;

  context.beginPath();
  context.moveTo(x, y);
  for (let segment = 0; segment < segments; segment += 1) {
    const nextX = x + direction * range(random, 18, 58) + range(random, -28, 28);
    const nextY = y - range(random, 22, 65);
    const curl = range(random, 25, 75) * (segment % 2 ? -1 : 1);
    context.bezierCurveTo(x + curl, y - 10, nextX - curl, nextY + 10, nextX, nextY);
    x = nextX;
    y = nextY;
    points.push({ x, y });
  }
  context.strokeStyle =
    random() < 0.2
      ? "#080a08"
      : pick(random, ["#183322", "#2d4d2e", "#4e6136", "#59643a"]);
  context.lineWidth = range(random, 1.4, 4.2);
  context.globalAlpha = range(random, 0.65, 0.95);
  context.stroke();
  context.globalAlpha = 1;

  points.slice(1).forEach((point, index) => {
    const side = index % 2 ? -1 : 1;
    drawLeaf(
      point.x + side * range(random, 3, 12),
      point.y,
      range(random, 7, 18),
      range(random, 4, 11),
      side * range(random, 0.2, 1),
      random() < 0.16 ? pick(random, scene.strange) : pick(random, scene.leaves),
      range(random, 0.7, 0.95),
      random(),
    );
  });

  if (random() < 0.45) {
    context.beginPath();
    context.arc(x, y, range(random, 4, 10), 0, Math.PI * 2);
    context.fillStyle = pick(random, scene.strange);
    context.globalAlpha = 0.75;
    context.fill();
    context.globalAlpha = 1;
  }
};

const drawMushroom = (random, scene, horizon) => {
  const x = range(random, 20, canvas.width - 20);
  const y = range(random, horizon + 90, canvas.height - 10);
  const size = range(random, 6, 20);
  context.fillStyle = "#b8aa87";
  context.fillRect(x - size * 0.14, y - size * 1.1, size * 0.28, size * 1.1);
  context.beginPath();
  context.ellipse(x, y - size, size, size * 0.42, 0, Math.PI, 0);
  context.fillStyle = random() < 0.25 ? pick(random, scene.strange) : "#765744";
  context.fill();
};

const drawArtwork = () => {
  const seed = Math.max(1, Number(seedInput.value) || 1);
  const random = makeRandom(hashText(`${dateKey}:${seed}`));
  const scene = pick(random, scenes);

  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalAlpha = 1;
  context.globalCompositeOperation = "source-over";
  context.save();
  context.setTransform(1.55, 0, 0, 1.55, -275, -175);
  drawSky(random, scene);
  const horizon = drawTerrain(random, scene);

  const trees = Array.from({ length: 7 + Math.floor(random() * 6) }, () => {
    const y = range(random, horizon + 15, canvas.height - 50);
    return {
      x: range(random, 20, canvas.width - 20),
      y,
      scale: 0.42 + ((y - horizon) / (canvas.height - horizon)) * 0.95,
    };
  }).sort((first, second) => first.y - second.y);

  trees.forEach((tree) => drawTree(random, scene, tree));
  for (let index = 0; index < 58; index += 1) {
    drawGroundPlant(random, scene, horizon, index > 38);
  }
  for (let index = 0; index < 24; index += 1) drawFern(random, scene, horizon);
  for (let index = 0; index < 18; index += 1) drawRosette(random, scene, horizon);
  for (let index = 0; index < 22; index += 1) drawGrassClump(random, scene, horizon);
  for (let index = 0; index < 12; index += 1) drawReedPatch(random, scene, horizon);
  for (let index = 0; index < 14; index += 1) drawBroadLeafPlant(random, scene, horizon);
  for (let index = 0; index < 13; index += 1) drawFlowerPatch(random, scene, horizon);
  for (let index = 0; index < 18; index += 1) drawLilyPatch(random, scene, horizon);
  for (let index = 0; index < 9; index += 1) drawBamboo(random, scene, horizon);
  for (let index = 0; index < 12; index += 1) drawLotus(random, scene, horizon);
  for (let index = 0; index < 11; index += 1) drawDragonfly(random, scene, horizon);
  for (let index = 0; index < 18; index += 1) drawVine(random, scene, horizon);
  if (random() < 0.36) drawCat(random, horizon);

  for (let index = 0; index < 240; index += 1) {
    const x = range(random, 0, canvas.width);
    const y = range(random, 0, canvas.height);
    const radius = range(random, 0.3, 1.7);
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fillStyle = y > horizon ? "rgba(219,207,166,0.2)" : "rgba(255,241,207,0.16)";
    context.fill();
  }
  context.restore();

  const vignette = context.createRadialGradient(500, 450, 260, 500, 500, 720);
  vignette.addColorStop(0, "rgba(10,18,12,0)");
  vignette.addColorStop(1, "rgba(7,12,9,0.48)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, canvas.width, canvas.height);

  context.globalAlpha = 0.7;
  context.fillStyle = "#e7dfc8";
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
