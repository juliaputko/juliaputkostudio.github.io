const OWNER = "juliaputko";
const REPOSITORY = "juliaputkostudio.github.io";
const BRANCH = "main";
const MANIFEST_PATH = "data/sketchbook-images.json";
const TOKEN_STORAGE_KEY = "sketchbook-github-token";
const LEGACY_TOKEN_STORAGE_KEY = "stencil-maker-github-token";
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MIME_EXTENSIONS = {
  "image/gif": "gif",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const connectForm = document.querySelector("#github-connect-form");
const tokenInput = document.querySelector("#github-token");
const connectButton = document.querySelector("#github-connect");
const forgetButton = document.querySelector("#github-forget");
const connectionLabel = document.querySelector("#github-connection-label");
const publishStatus = document.querySelector("#github-publish-status");
const uploadInput = document.querySelector("#sketchbook-upload");

let githubToken = "";
let publishing = false;
const publishQueue = [];

class GitHubError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

const setStatus = (message, state = "") => {
  publishStatus.textContent = message;
  publishStatus.dataset.state = state;
};

const githubRequest = async (path, token, options = {}) => {
  const response = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...options.headers,
    },
  });

  if (!response.ok) {
    let message = `GitHub request failed (${response.status}).`;
    try {
      const body = await response.json();
      if (body.message) message = body.message;
    } catch {
      // Keep the status-based message when GitHub does not return JSON.
    }
    throw new GitHubError(message, response.status);
  }

  return response.status === 204 ? null : response.json();
};

const validateToken = async (token) => {
  const [user, repository] = await Promise.all([
    githubRequest("/user", token),
    githubRequest(`/repos/${OWNER}/${REPOSITORY}`, token),
  ]);

  if (user.login.toLowerCase() !== OWNER) {
    throw new Error(`This token belongs to ${user.login}, not ${OWNER}.`);
  }
  if (repository.full_name.toLowerCase() !== `${OWNER}/${REPOSITORY}`.toLowerCase()) {
    throw new Error("This token cannot access the portfolio repository.");
  }
  if (!repository.permissions?.push) {
    throw new Error("This token needs Contents: Read and write permission.");
  }
};

const showConnected = () => {
  connectionLabel.textContent = `CONNECTED AS ${OWNER.toUpperCase()}`;
  connectionLabel.dataset.connected = "true";
  connectForm.hidden = true;
  forgetButton.hidden = false;
  uploadInput.disabled = false;
  setStatus("Choose images below to publish them to the public sketchbook.", "success");
};

const connect = async (token, remember = true) => {
  connectButton.disabled = true;
  setStatus("Checking GitHub access…", "working");
  try {
    await validateToken(token);
    githubToken = token;
    if (remember) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
    }
    tokenInput.value = "";
    showConnected();
  } catch (error) {
    githubToken = "";
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    connectForm.hidden = false;
    forgetButton.hidden = true;
    uploadInput.disabled = true;
    setStatus(`GitHub connection failed: ${error.message}`, "error");
  } finally {
    connectButton.disabled = false;
  }
};

const bytesToBase64 = (bytes) => {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
};

const decodeBase64Text = (content) => {
  const binary = atob(content.replace(/\n/g, ""));
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new TextDecoder().decode(bytes);
};

const getManifest = async (token, commitSha) => {
  try {
    const file = await githubRequest(
      `/repos/${OWNER}/${REPOSITORY}/contents/${MANIFEST_PATH}?ref=${commitSha}`,
      token,
    );
    const images = JSON.parse(decodeBase64Text(file.content));
    return Array.isArray(images) ? images : [];
  } catch (error) {
    if (error.status === 404) return [];
    throw error;
  }
};

const makeImagePath = (file) => {
  const extension = MIME_EXTENSIONS[file.type];
  const baseName =
    file.name
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "image";
  const uniquePart =
    typeof crypto.randomUUID === "function"
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `assets/sketchbook/uploads/${Date.now()}-${uniquePart}-${baseName}.${extension}`;
};

const commitImage = async (file, token, image) => {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const reference = await githubRequest(
        `/repos/${OWNER}/${REPOSITORY}/git/ref/heads/${BRANCH}`,
        token,
      );
      const baseSha = reference.object.sha;
      const [baseCommit, currentImages, imageBytes] = await Promise.all([
        githubRequest(`/repos/${OWNER}/${REPOSITORY}/git/commits/${baseSha}`, token),
        getManifest(token, baseSha),
        file.arrayBuffer(),
      ]);
      const nextImages = [image, ...currentImages.filter((item) => item.path !== image.path)];

      const [imageBlob, manifestBlob] = await Promise.all([
        githubRequest(`/repos/${OWNER}/${REPOSITORY}/git/blobs`, token, {
          method: "POST",
          body: JSON.stringify({
            content: bytesToBase64(new Uint8Array(imageBytes)),
            encoding: "base64",
          }),
        }),
        githubRequest(`/repos/${OWNER}/${REPOSITORY}/git/blobs`, token, {
          method: "POST",
          body: JSON.stringify({
            content: `${JSON.stringify(nextImages, null, 2)}\n`,
            encoding: "utf-8",
          }),
        }),
      ]);

      const tree = await githubRequest(`/repos/${OWNER}/${REPOSITORY}/git/trees`, token, {
        method: "POST",
        body: JSON.stringify({
          base_tree: baseCommit.tree.sha,
          tree: [
            { path: image.path, mode: "100644", type: "blob", sha: imageBlob.sha },
            { path: MANIFEST_PATH, mode: "100644", type: "blob", sha: manifestBlob.sha },
          ],
        }),
      });
      const commit = await githubRequest(`/repos/${OWNER}/${REPOSITORY}/git/commits`, token, {
        method: "POST",
        body: JSON.stringify({
          message: `Add sketchbook upload: ${file.name}`,
          tree: tree.sha,
          parents: [baseSha],
        }),
      });
      await githubRequest(
        `/repos/${OWNER}/${REPOSITORY}/git/refs/heads/${BRANCH}`,
        token,
        {
          method: "PATCH",
          body: JSON.stringify({ sha: commit.sha, force: false }),
        },
      );
      return commit.sha;
    } catch (error) {
      if (attempt === 0 && (error.status === 409 || error.status === 422)) continue;
      throw error;
    }
  }
  throw new Error("The image could not be committed.");
};

const publishImage = async (file) => {
  if (publishing) {
    publishQueue.push(file);
    setStatus(
      `Publishing in progress; ${publishQueue.length} image${publishQueue.length === 1 ? "" : "s"} queued.`,
      "working",
    );
    return;
  }
  if (!MIME_EXTENSIONS[file.type]) {
    setStatus("Only PNG, JPG, WEBP, and GIF images can be published.", "error");
    return;
  }
  if (file.size > MAX_FILE_SIZE) {
    setStatus("This image is over the 10 MB publishing limit.", "error");
    return;
  }

  publishing = true;
  setStatus(`Publishing ${file.name}…`, "working");
  const image = {
    path: makeImagePath(file),
    name: file.name,
    uploadedAt: new Date().toISOString(),
  };

  try {
    const commitSha = await commitImage(file, githubToken, image);
    const previewPath = image.path.split("/").map(encodeURIComponent).join("/");
    const publishedImage = {
      ...image,
      previewUrl: `https://raw.githubusercontent.com/${OWNER}/${REPOSITORY}/${commitSha}/${previewPath}`,
    };
    setStatus(
      `${file.name} was published. GitHub Pages may take a minute to update.`,
      "success",
    );
    window.dispatchEvent(
      new CustomEvent("sketchbook-image-published", {
        detail: { image: publishedImage },
      }),
    );
  } catch (error) {
    setStatus(`Publishing failed: ${error.message}`, "error");
  } finally {
    publishing = false;
    if (publishQueue.length && githubToken) {
      const nextFile = publishQueue.shift();
      void publishImage(nextFile);
    }
  }
};

connectForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const token = tokenInput.value.trim();
  if (token) void connect(token);
});

forgetButton.addEventListener("click", () => {
  githubToken = "";
  publishQueue.length = 0;
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(LEGACY_TOKEN_STORAGE_KEY);
  connectForm.hidden = false;
  forgetButton.hidden = true;
  uploadInput.disabled = true;
  connectionLabel.textContent = "OWNER NOT CONNECTED";
  connectionLabel.dataset.connected = "false";
  setStatus("Connect the owner GitHub account to publish images.", "");
});

uploadInput.addEventListener("change", () => {
  if (!githubToken) {
    setStatus("Connect GitHub before selecting files to publish.", "error");
    return;
  }
  [...uploadInput.files].forEach((file) => void publishImage(file));
  uploadInput.value = "";
});

const savedToken =
  localStorage.getItem(TOKEN_STORAGE_KEY) ||
  localStorage.getItem(LEGACY_TOKEN_STORAGE_KEY);
if (savedToken) {
  void connect(savedToken, false);
}
