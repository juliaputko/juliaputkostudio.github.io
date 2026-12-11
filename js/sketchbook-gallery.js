import {
  getSketchbookImageUrl,
  loadSketchbookImages,
} from "./sketchbook-manifest.js";

const grid = document.querySelector(".sketchbook-grid");
const status = document.querySelector("#sketchbook-upload-status");

const addImage = (image, index = 0) => {
  const link = document.createElement("a");
  const thumbnail = document.createElement("img");
  const imageUrl = image.previewUrl || getSketchbookImageUrl(image);
  link.href = imageUrl;
  link.dataset.lightbox = "sketches";
  link.dataset.uploaded = "true";
  thumbnail.src = imageUrl;
  thumbnail.alt = image.name || `Uploaded sketchbook image ${index + 1}`;
  thumbnail.loading = "lazy";
  link.append(thumbnail);
  grid.append(link);
};

try {
  const images = await loadSketchbookImages();

  images.forEach(addImage);

  if (images.length) {
    status.hidden = true;
  } else {
    status.textContent = "No public uploads yet.";
  }
} catch (error) {
  status.textContent = error.message;
  status.dataset.state = "error";
}

window.dispatchEvent(new CustomEvent("sketchbook-images-loaded"));

window.addEventListener("sketchbook-image-published", (event) => {
  addImage(event.detail.image);
  status.hidden = true;
  window.dispatchEvent(new CustomEvent("sketchbook-images-loaded"));
});
