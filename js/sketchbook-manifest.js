const siteRoot = new URL("../", import.meta.url);
const manifestUrl = new URL("data/sketchbook-images.json", siteRoot);

export const loadSketchbookImages = async () => {
  const response = await fetch(manifestUrl, { cache: "no-store" });
  if (!response.ok) throw new Error(`Could not load sketchbook images (${response.status}).`);

  const images = await response.json();
  if (!Array.isArray(images)) throw new Error("The sketchbook image list is invalid.");
  return images;
};

export const getSketchbookImageUrl = (image) => new URL(image.path, siteRoot).href;
