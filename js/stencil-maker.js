const fileInput = document.querySelector("#stencil-file");
const dropzone = document.querySelector("#stencil-dropzone");
const thresholdInput = document.querySelector("#stencil-threshold");
const detailInput = document.querySelector("#stencil-detail");
const contrastInput = document.querySelector("#stencil-contrast");
const zoomInput = document.querySelector("#stencil-zoom");
const thresholdValue = document.querySelector("#threshold-value");
const detailValue = document.querySelector("#detail-value");
const contrastValue = document.querySelector("#contrast-value");
const zoomValue = document.querySelector("#zoom-value");
const invertInput = document.querySelector("#stencil-invert");
const transparentInput = document.querySelector("#stencil-transparent");
const formatInput = document.querySelector("#stencil-format");
const centerButton = document.querySelector("#stencil-center");
const resetButton = document.querySelector("#stencil-reset");
const downloadButton = document.querySelector("#stencil-download");
const modeButtons = [...document.querySelectorAll(".stencil-mode")];
const canvas = document.querySelector("#stencil-canvas");
const previewEmpty = document.querySelector("#preview-empty");
const previewHelp = document.querySelector("#preview-help");
const sizeLabel = document.querySelector("#stencil-size");
const context = canvas.getContext("2d", { willReadFrequently: true });

const MAX_DIMENSION = 4096;
const IMAGE_DATABASE = "stencil-maker";
const IMAGE_STORE = "images";
const SAVED_IMAGE_KEY = "uploaded-image";
const DEFAULTS = {
  mode: "linework",
  level: 128,
  detail: 1,
  contrast: 30,
  zoom: 100,
  invert: false,
  transparent: false,
  format: "image/png",
};
let sourceImage = null;
let sourceName = "stencil";
let currentMode = DEFAULTS.mode;
let renderTimer = 0;
let panX = 0;
let panY = 0;
let draggingImage = false;
let dragStartX = 0;
let dragStartY = 0;
let dragStartPanX = 0;
let dragStartPanY = 0;

const makeThreshold = (gray, level) => {
  const result = new Uint8Array(gray.length);
  for (let index = 0; index < gray.length; index += 1) {
    result[index] = gray[index] < level ? 0 : 255;
  }
  return result;
};

const dilateBlack = (binary, width, height, radius) => {
  if (radius < 1) return binary;

  const result = new Uint8Array(binary.length);
  result.fill(255);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (binary[y * width + x] !== 0) continue;

      for (let offsetY = -radius; offsetY <= radius; offsetY += 1) {
        for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
          if (offsetX * offsetX + offsetY * offsetY > radius * radius) continue;
          const targetX = x + offsetX;
          const targetY = y + offsetY;
          if (targetX >= 0 && targetX < width && targetY >= 0 && targetY < height) {
            result[targetY * width + targetX] = 0;
          }
        }
      }
    }
  }

  return result;
};

const makeLinework = (gray, width, height, level, detail) => {
  const binary = makeThreshold(gray, level);
  const result = new Uint8Array(binary.length);
  const radius = Math.max(1, detail);
  const integralWidth = width + 1;
  const whiteIntegral = new Uint32Array((width + 1) * (height + 1));
  result.fill(255);

  for (let y = 0; y < height; y += 1) {
    let rowWhite = 0;
    for (let x = 0; x < width; x += 1) {
      if (binary[y * width + x] === 255) rowWhite += 1;
      whiteIntegral[(y + 1) * integralWidth + x + 1] =
        rowWhite + whiteIntegral[y * integralWidth + x + 1];
    }
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      if (binary[index] !== 0) continue;

      const left = Math.max(0, x - radius);
      const top = Math.max(0, y - radius);
      const right = Math.min(width - 1, x + radius);
      const bottom = Math.min(height - 1, y + radius);
      const whiteCount =
        whiteIntegral[(bottom + 1) * integralWidth + right + 1] -
        whiteIntegral[(bottom + 1) * integralWidth + left] -
        whiteIntegral[top * integralWidth + right + 1] +
        whiteIntegral[top * integralWidth + left];
      const touchesEdge =
        x < radius || x >= width - radius || y < radius || y >= height - radius;

      if (touchesEdge || whiteCount > 0) result[index] = 0;
    }
  }

  return result;
};

const makeContour = (gray, width, height, level, detail) => {
  const result = new Uint8Array(gray.length);
  const levels = Math.max(2, Math.min(8, Math.floor(detail * 2) + 3));
  const step = 255 / levels;
  result.fill(255);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      const band = Math.floor(gray[index] / step);
      let isEdge = false;

      if (x < width - 1 && band !== Math.floor(gray[index + 1] / step)) isEdge = true;
      if (y < height - 1 && band !== Math.floor(gray[index + width] / step)) isEdge = true;
      if (
        x < width - 1 &&
        y < height - 1 &&
        band !== Math.floor(gray[index + width + 1] / step)
      ) {
        isEdge = true;
      }
      if (
        x > 0 &&
        y < height - 1 &&
        band !== Math.floor(gray[index + width - 1] / step)
      ) {
        isEdge = true;
      }

      if (isEdge && gray[index] < level + 60) result[index] = 0;
    }
  }

  return result;
};

const makeAdaptive = (gray, width, height, level, detail) => {
  const result = new Uint8Array(gray.length);
  const blockSize = detail * 4 + 3;
  const halfBlock = Math.floor(blockSize / 2);
  const offset = (255 - level) / 25;
  const integralWidth = width + 1;
  const integral = new Float64Array((width + 1) * (height + 1));

  for (let y = 0; y < height; y += 1) {
    let rowSum = 0;
    for (let x = 0; x < width; x += 1) {
      rowSum += gray[y * width + x];
      integral[(y + 1) * integralWidth + x + 1] =
        rowSum + integral[y * integralWidth + x + 1];
    }
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const left = Math.max(0, x - halfBlock);
      const top = Math.max(0, y - halfBlock);
      const right = Math.min(width - 1, x + halfBlock);
      const bottom = Math.min(height - 1, y + halfBlock);
      const count = (right - left + 1) * (bottom - top + 1);
      const sum =
        integral[(bottom + 1) * integralWidth + right + 1] -
        integral[(bottom + 1) * integralWidth + left] -
        integral[top * integralWidth + right + 1] +
        integral[top * integralWidth + left];
      const localMean = sum / count;
      const index = y * width + x;
      result[index] = gray[index] < localMean - offset ? 0 : 255;
    }
  }

  return result;
};

const makeDots = (gray, width, height, level, detail) => {
  const result = new Uint8Array(gray.length);
  const spacing = Math.max(4, detail + 3);
  const maximumRadius = spacing * 0.45;
  const levelMultiplier = level / 128;
  result.fill(255);

  for (let cellY = 0; cellY < height; cellY += spacing) {
    for (let cellX = 0; cellX < width; cellX += spacing) {
      const centerX = cellX + Math.floor(spacing / 2);
      const centerY = cellY + Math.floor(spacing / 2);
      if (centerX >= width || centerY >= height) continue;

      const darkness = (1 - gray[centerY * width + centerX] / 255) * levelMultiplier;
      if (darkness < 0.05) continue;

      const radius = Math.floor(maximumRadius * Math.sqrt(Math.min(1, darkness)));
      if (radius < 1) {
        result[centerY * width + centerX] = 0;
        continue;
      }

      for (let offsetY = -radius; offsetY <= radius; offsetY += 1) {
        const targetY = centerY + offsetY;
        if (targetY < 0 || targetY >= height) continue;
        for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
          const targetX = centerX + offsetX;
          if (
            targetX >= 0 &&
            targetX < width &&
            offsetX * offsetX + offsetY * offsetY <= radius * radius
          ) {
            result[targetY * width + targetX] = 0;
          }
        }
      }
    }
  }

  return result;
};

const makeLines = (gray, width, height, level, detail) => {
  const result = new Uint8Array(gray.length);
  const spacing = Math.max(3, detail + 2);
  const center = spacing / 2;
  result.fill(255);

  for (let y = 0; y < height; y += 1) {
    const distanceFromCenter = Math.abs((y % spacing) - center);
    for (let x = 0; x < width; x += 1) {
      const darkness = (1 - gray[y * width + x] / 255) * (level / 128);
      const thickness = spacing * 0.9 * Math.min(1, darkness);
      if (distanceFromCenter <= thickness / 2) result[y * width + x] = 0;
    }
  }

  return result;
};

const makeCrosshatch = (gray, width, height, level, detail) => {
  const result = new Uint8Array(gray.length);
  const spacing = Math.max(4, detail + 3);
  result.fill(255);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      const darkness = (1 - gray[index] / 255) * (level / 128);

      if (darkness > 0.2) {
        const thickness = Math.max(1, Math.floor(spacing * 0.3 * Math.min(1, darkness)));
        if ((x + y) % spacing < thickness) result[index] = 0;
      }

      if (darkness > 0.5) {
        const thickness = Math.max(
          1,
          Math.floor(spacing * 0.3 * Math.min(1, darkness - 0.3)),
        );
        if ((x - y + width) % spacing < thickness) result[index] = 0;
      }

      if (darkness > 0.8) result[index] = 0;
    }
  }

  return result;
};

const makeStipple = (gray, width, height, level, detail) => {
  const result = new Uint8Array(gray.length);
  const cellSize = Math.max(3, 8 - detail);
  const levelMultiplier = level / 128;
  let seed = 42;
  result.fill(255);

  const random = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };

  const drawSquare = (centerX, centerY, radius) => {
    for (let offsetY = -radius; offsetY <= radius; offsetY += 1) {
      for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
        const x = centerX + offsetX;
        const y = centerY + offsetY;
        if (x >= 0 && x < width && y >= 0 && y < height) result[y * width + x] = 0;
      }
    }
  };

  for (let cellY = 0; cellY < height; cellY += cellSize) {
    for (let cellX = 0; cellX < width; cellX += cellSize) {
      const sampleX = Math.min(cellX + Math.floor(cellSize / 2), width - 1);
      const sampleY = Math.min(cellY + Math.floor(cellSize / 2), height - 1);
      const darkness = (1 - gray[sampleY * width + sampleX] / 255) * levelMultiplier;

      if (random() < darkness) {
        const x = cellX + Math.floor(random() * cellSize);
        const y = cellY + Math.floor(random() * cellSize);
        drawSquare(x, y, darkness > 0.7 ? 1 : 0);
        if (darkness > 0.4 && darkness <= 0.7 && x + 1 < width && y + 1 < height) {
          result[y * width + x + 1] = 0;
          result[(y + 1) * width + x] = 0;
          result[(y + 1) * width + x + 1] = 0;
        }
      }

      if (darkness > 0.6 && random() < darkness - 0.4) {
        const x = cellX + Math.floor(random() * cellSize);
        const y = cellY + Math.floor(random() * cellSize);
        if (x < width && y < height) result[y * width + x] = 0;
      }
    }
  }

  return result;
};

const scheduleRender = () => {
  window.clearTimeout(renderTimer);
  renderTimer = window.setTimeout(() => requestAnimationFrame(renderStencil), 45);
};

const getOutputSize = () => {
  const scale = Math.min(
    1,
    MAX_DIMENSION / Math.max(sourceImage.naturalWidth, sourceImage.naturalHeight),
  );
  return {
    width: Math.max(1, Math.round(sourceImage.naturalWidth * scale)),
    height: Math.max(1, Math.round(sourceImage.naturalHeight * scale)),
    scale,
  };
};

const clampPan = (width, height, zoom) => {
  const maximumX = (width * zoom) / 2;
  const maximumY = (height * zoom) / 2;
  panX = Math.max(-maximumX, Math.min(maximumX, panX));
  panY = Math.max(-maximumY, Math.min(maximumY, panY));
};

const openImageDatabase = () =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(IMAGE_DATABASE, 1);
    request.addEventListener("upgradeneeded", () => {
      if (!request.result.objectStoreNames.contains(IMAGE_STORE)) {
        request.result.createObjectStore(IMAGE_STORE);
      }
    });
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  });

const saveUploadedImage = async (file) => {
  if (!("indexedDB" in window)) return;

  try {
    const database = await openImageDatabase();
    await new Promise((resolve, reject) => {
      const transaction = database.transaction(IMAGE_STORE, "readwrite");
      transaction.objectStore(IMAGE_STORE).put(file, SAVED_IMAGE_KEY);
      transaction.addEventListener("complete", resolve);
      transaction.addEventListener("error", () => reject(transaction.error));
    });
    database.close();
  } catch (error) {
    console.warn("The uploaded image could not be saved locally.", error);
  }
};

const restoreUploadedImage = async () => {
  if (!("indexedDB" in window)) return null;

  try {
    const database = await openImageDatabase();
    const file = await new Promise((resolve, reject) => {
      const request = database
        .transaction(IMAGE_STORE, "readonly")
        .objectStore(IMAGE_STORE)
        .get(SAVED_IMAGE_KEY);
      request.addEventListener("success", () => resolve(request.result ?? null));
      request.addEventListener("error", () => reject(request.error));
    });
    database.close();
    return file;
  } catch (error) {
    console.warn("The uploaded image could not be restored.", error);
    return null;
  }
};

const renderStencil = () => {
  if (!sourceImage) return;

  const { width, height, scale } = getOutputSize();
  const zoom = Number(zoomInput.value) / 100;
  clampPan(width, height, zoom);

  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;

  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  const drawnWidth = sourceImage.naturalWidth * scale * zoom;
  const drawnHeight = sourceImage.naturalHeight * scale * zoom;
  context.drawImage(
    sourceImage,
    (canvas.width - drawnWidth) / 2 + panX,
    (canvas.height - drawnHeight) / 2 + panY,
    drawnWidth,
    drawnHeight,
  );

  const sourceData = context.getImageData(0, 0, canvas.width, canvas.height);
  const pixels = sourceData.data;
  const gray = new Float32Array(canvas.width * canvas.height);
  const contrast = Number(contrastInput.value);
  const contrastFactor = (259 * (contrast + 255)) / (255 * (259 - contrast));

  for (let index = 0; index < gray.length; index += 1) {
    const pixelIndex = index * 4;
    const red = Math.max(
      0,
      Math.min(255, contrastFactor * (pixels[pixelIndex] - 128) + 128),
    );
    const green = Math.max(
      0,
      Math.min(255, contrastFactor * (pixels[pixelIndex + 1] - 128) + 128),
    );
    const blue = Math.max(
      0,
      Math.min(255, contrastFactor * (pixels[pixelIndex + 2] - 128) + 128),
    );
    gray[index] = 0.299 * red + 0.587 * green + 0.114 * blue;
  }

  const level = Number(thresholdInput.value);
  const detail = Number(detailInput.value);
  let binary;

  if (currentMode === "linework") {
    binary = makeLinework(gray, canvas.width, canvas.height, level, detail);
  } else if (currentMode === "contour") {
    binary = makeContour(gray, canvas.width, canvas.height, level, detail);
  } else if (currentMode === "adaptive") {
    binary = makeAdaptive(gray, canvas.width, canvas.height, level, detail);
  } else if (currentMode === "dots") {
    binary = makeDots(gray, canvas.width, canvas.height, level, detail);
  } else if (currentMode === "lines") {
    binary = makeLines(gray, canvas.width, canvas.height, level, detail);
  } else if (currentMode === "crosshatch") {
    binary = makeCrosshatch(gray, canvas.width, canvas.height, level, detail);
  } else if (currentMode === "stipple") {
    binary = makeStipple(gray, canvas.width, canvas.height, level, detail);
  } else {
    binary = dilateBlack(
      makeThreshold(gray, level),
      canvas.width,
      canvas.height,
      Math.floor((detail - 1) / 3),
    );
  }

  const output = context.createImageData(canvas.width, canvas.height);
  for (let index = 0; index < binary.length; index += 1) {
    const value = invertInput.checked ? 255 - binary[index] : binary[index];
    const pixelIndex = index * 4;
    output.data[pixelIndex] = value;
    output.data[pixelIndex + 1] = value;
    output.data[pixelIndex + 2] = value;
    output.data[pixelIndex + 3] =
      transparentInput.checked && value === 255 ? 0 : 255;
  }
  context.putImageData(output, 0, 0);

  thresholdValue.value = level;
  detailValue.value = detail;
  contrastValue.value = contrast;
  zoomValue.value = `${zoomInput.value}%`;
  sizeLabel.textContent = `${canvas.width} × ${canvas.height} PX`;
  previewEmpty.hidden = true;
  previewHelp.hidden = false;
  canvas.hidden = false;
  centerButton.disabled = false;
  downloadButton.disabled = false;
};

const loadFile = (file, remember = true) => {
  if (!file?.type.startsWith("image/")) {
    dropzone.querySelector("strong").textContent = "PLEASE CHOOSE AN IMAGE";
    return;
  }

  sourceName = file.name.replace(/\.[^.]+$/, "") || "stencil";
  const objectUrl = URL.createObjectURL(file);
  const image = new Image();

  image.onload = () => {
    sourceImage = image;
    panX = 0;
    panY = 0;
    zoomInput.value = DEFAULTS.zoom;
    zoomValue.value = `${DEFAULTS.zoom}%`;
    renderStencil();
    URL.revokeObjectURL(objectUrl);
    dropzone.querySelector("strong").textContent = file.name.toUpperCase();
    if (remember) {
      void saveUploadedImage(file);
    }
  };

  image.onerror = () => {
    URL.revokeObjectURL(objectUrl);
    dropzone.querySelector("strong").textContent = "IMAGE COULD NOT BE OPENED";
  };

  image.src = objectUrl;
};

fileInput.addEventListener("change", () => loadFile(fileInput.files[0]));

["dragenter", "dragover"].forEach((eventName) => {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.add("is-dragging");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.remove("is-dragging");
  });
});

dropzone.addEventListener("drop", (event) => loadFile(event.dataTransfer.files[0]));

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    currentMode = button.dataset.mode;
    modeButtons.forEach((item) => item.classList.toggle("is-active", item === button));
    scheduleRender();
  });
});

[
  [thresholdInput, thresholdValue],
  [detailInput, detailValue],
  [contrastInput, contrastValue],
].forEach(([input, output]) => {
  input.addEventListener("input", () => {
    output.value = input.value;
    scheduleRender();
  });
});

zoomInput.addEventListener("input", () => {
  zoomValue.value = `${zoomInput.value}%`;
  scheduleRender();
});

centerButton.addEventListener("click", () => {
  panX = 0;
  panY = 0;
  scheduleRender();
});

canvas.addEventListener("pointerdown", (event) => {
  if (!sourceImage || event.button !== 0) return;
  draggingImage = true;
  dragStartX = event.clientX;
  dragStartY = event.clientY;
  dragStartPanX = panX;
  dragStartPanY = panY;
  canvas.classList.add("is-dragging");
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", (event) => {
  if (!draggingImage) return;
  event.preventDefault();
  const bounds = canvas.getBoundingClientRect();
  panX = dragStartPanX + (event.clientX - dragStartX) * (canvas.width / bounds.width);
  panY = dragStartPanY + (event.clientY - dragStartY) * (canvas.height / bounds.height);
  scheduleRender();
});

const stopDraggingImage = (event) => {
  if (!draggingImage) return;
  draggingImage = false;
  canvas.classList.remove("is-dragging");
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
};

canvas.addEventListener("pointerup", stopDraggingImage);
canvas.addEventListener("pointercancel", stopDraggingImage);

invertInput.addEventListener("change", scheduleRender);
transparentInput.addEventListener("change", () => {
  if (transparentInput.checked) formatInput.value = "image/png";
  scheduleRender();
});

formatInput.addEventListener("change", () => {
  if (formatInput.value === "image/jpeg" && transparentInput.checked) {
    transparentInput.checked = false;
    scheduleRender();
  }
});

resetButton.addEventListener("click", () => {
  currentMode = DEFAULTS.mode;
  thresholdInput.value = DEFAULTS.level;
  detailInput.value = DEFAULTS.detail;
  contrastInput.value = DEFAULTS.contrast;
  zoomInput.value = DEFAULTS.zoom;
  invertInput.checked = DEFAULTS.invert;
  transparentInput.checked = DEFAULTS.transparent;
  formatInput.value = DEFAULTS.format;
  panX = 0;
  panY = 0;

  thresholdValue.value = DEFAULTS.level;
  detailValue.value = DEFAULTS.detail;
  contrastValue.value = DEFAULTS.contrast;
  zoomValue.value = `${DEFAULTS.zoom}%`;
  modeButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.mode === DEFAULTS.mode);
  });

  scheduleRender();
});

downloadButton.addEventListener("click", () => {
  if (!sourceImage) return;

  const mimeType = formatInput.value;
  const extension = mimeType === "image/jpeg" ? "jpg" : "png";

  canvas.toBlob(
    (blob) => {
      if (!blob) return;
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `${sourceName}-${currentMode}-stencil.${extension}`;
      link.click();
      URL.revokeObjectURL(downloadUrl);
    },
    mimeType,
    0.94,
  );
});

void restoreUploadedImage().then((file) => {
  if (file) loadFile(file, false);
});
