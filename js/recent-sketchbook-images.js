import {
  getSketchbookImageUrl,
  loadSketchbookImages,
} from "./sketchbook-manifest.js";

const grid = document.querySelector("#recent-uploads-grid");
const status = document.querySelector("#recent-uploads-status");
let images = [];

const render = () => {
  grid.replaceChildren();
  const recentImages = images.slice(0, 6);

  if (!recentImages.length) {
    status.hidden = false;
    status.textContent = "No public uploads yet.";
    return;
  }

  status.hidden = true;
  recentImages.forEach((image, index) => {
    const link = document.createElement("a");
    const thumbnail = document.createElement("img");
    link.href = "art/sketchbook.html";
    link.title = image.name || `Recent upload ${index + 1}`;
    thumbnail.src = image.previewUrl || getSketchbookImageUrl(image);
    thumbnail.alt = image.name || `Recent sketchbook upload ${index + 1}`;
    thumbnail.loading = "lazy";
    link.append(thumbnail);
    grid.append(link);
  });
};

window.addEventListener("sketchbook-image-published", (event) => {
  const publishedImage = event.detail.image;
  images = [publishedImage, ...images.filter((image) => image.path !== publishedImage.path)];
  render();
});

try {
  images = await loadSketchbookImages();
  render();
} catch (error) {
  status.textContent = error.message;
  status.dataset.state = "error";
}
