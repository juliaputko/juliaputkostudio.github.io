const desktopApplications = [
  {
    id: "desktop-connections-window",
    title: "CONNECTIONS.EXE",
    page: "art/museum-connections.html",
    label: "Museum Connections",
  },
  {
    id: "desktop-stencil-window",
    title: "STENCIL.EXE",
    page: "stencil-maker.html",
    label: "Stencil Maker",
  },
  {
    id: "desktop-chrome-window",
    title: "CHROME.EXE",
    page: "technochrome.html",
    label: "Technochrome",
  },
  {
    id: "desktop-daily-window",
    title: "DAILY.EXE",
    page: "daily-art.html",
    label: "Daily Artwork",
  },
  {
    id: "desktop-about-window",
    title: "ABOUT.EXE",
    page: "about.html",
    label: "About Julia",
  },
];

const desktopContainer = document.querySelector(".bodya");
const desktopTaskbar = document.querySelector(".desktop-taskbar");

desktopApplications.forEach((application, index) => {
  const desktopWindow = document.createElement("section");
  desktopWindow.className = "desktop-gallery-window desktop-page-window";
  desktopWindow.id = application.id;
  desktopWindow.hidden = true;
  desktopWindow.setAttribute("role", "dialog");
  desktopWindow.setAttribute("aria-label", application.label);
  desktopWindow.style.top = `${124 + index * 12}px`;
  desktopWindow.style.left = `max(16px, calc(50vw - ${430 - index * 18}px))`;
  desktopWindow.innerHTML = `
    <header class="desktop-gallery-titlebar">
      <span>${application.title}</span>
      <div class="desktop-gallery-actions">
        <button type="button" data-window-action="minimize" aria-label="Minimize ${application.label}">_</button>
        <a href="${application.page}" aria-label="Open ${application.label} as a full page" title="Open full page">□</a>
        <button type="button" data-window-action="close" aria-label="Close ${application.label}">×</button>
      </div>
    </header>
    <div class="desktop-gallery-menu">
      <span>FILE</span>
      <span>VIEW</span>
      <span>HELP</span>
    </div>
    <div class="desktop-gallery-content desktop-page-content">
      <iframe
        title="${application.label}"
        data-src="${application.page}"
        src="about:blank"
        loading="lazy"
      ></iframe>
    </div>
    <footer class="desktop-gallery-status">DRAG TITLE BAR · RESIZE FROM CORNER</footer>
  `;
  desktopContainer.insertBefore(desktopWindow, desktopTaskbar);

  const taskButton = document.createElement("button");
  taskButton.className = "desktop-task-button";
  taskButton.type = "button";
  taskButton.dataset.restoreWindow = application.id;
  taskButton.hidden = true;
  taskButton.textContent = application.title;
  desktopTaskbar.append(taskButton);
});

const desktopWindows = [...document.querySelectorAll(".desktop-gallery-window")];
const taskButtons = new Map(
  [...document.querySelectorAll("[data-restore-window]")].map((button) => [
    button.dataset.restoreWindow,
    button,
  ]),
);

let activeWindow = null;
let activeLightbox = null;

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

const getNavigationBottom = () =>
  document
    .querySelector("site-header")
    ?.shadowRoot?.querySelector("header")
    ?.getBoundingClientRect().bottom ?? 0;

const bringToFront = (selectedWindow) => {
  desktopWindows.forEach((desktopWindow) => {
    desktopWindow.style.zIndex = desktopWindow === selectedWindow ? "901" : "900";
  });
  activeWindow = selectedWindow;
};

const keepWindowOnscreen = (desktopWindow, titleBar) => {
  if (desktopWindow.hidden) return;
  const bounds = desktopWindow.getBoundingClientRect();
  const visibleEdge = 90;
  const minimumTop = getNavigationBottom();
  const maximumTop = Math.max(minimumTop, window.innerHeight - titleBar.offsetHeight);
  desktopWindow.style.left = `${clamp(
    bounds.left,
    -bounds.width + visibleEdge,
    window.innerWidth - visibleEdge,
  )}px`;
  desktopWindow.style.top = `${clamp(bounds.top, minimumTop, maximumTop)}px`;
};

const openWindow = (windowId) => {
  const desktopWindow = document.querySelector(`#${windowId}`);
  if (!desktopWindow) return;
  const frame = desktopWindow.querySelector("iframe[data-src]");
  if (frame) {
    frame.src = frame.dataset.src;
    frame.removeAttribute("data-src");
  }
  const taskButton = taskButtons.get(windowId);
  if (taskButton) taskButton.hidden = true;
  desktopWindow.hidden = false;
  bringToFront(desktopWindow);
  keepWindowOnscreen(desktopWindow, desktopWindow.querySelector(".desktop-gallery-titlebar"));
  desktopWindow.querySelector('[data-window-action="close"]')?.focus();
};

window.portfolioDesktop = { openWindow };

document.querySelectorAll("[data-open-desktop-window]").forEach((button) => {
  button.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    openWindow(button.dataset.openDesktopWindow);
  });
});

taskButtons.forEach((button, windowId) => {
  button.addEventListener("click", () => openWindow(windowId));
});

desktopWindows.forEach((desktopWindow) => {
  const titleBar = desktopWindow.querySelector(".desktop-gallery-titlebar");
  const closeButton = desktopWindow.querySelector('[data-window-action="close"]');
  const minimizeButton = desktopWindow.querySelector('[data-window-action="minimize"]');
  const flipButton = desktopWindow.querySelector('[data-window-action="flip"]');
  const thumbnails = [...desktopWindow.querySelectorAll(".desktop-gallery-grid img")];
  const taskButton = taskButtons.get(desktopWindow.id);
  let dragging = false;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let windowStartLeft = 0;
  let windowStartTop = 0;
  let currentImageIndex = 0;

  const lightbox = document.createElement("div");
  lightbox.className = "desktop-window-lightbox";
  lightbox.hidden = true;
  lightbox.setAttribute("role", "dialog");
  lightbox.setAttribute("aria-modal", "true");
  lightbox.setAttribute("aria-label", "Image viewer");
  lightbox.innerHTML = `
    <button class="desktop-lightbox-close" type="button" aria-label="Close image viewer">×</button>
    <button class="desktop-lightbox-nav desktop-lightbox-previous" type="button" aria-label="Previous image">‹</button>
    <figure>
      <img alt="">
      <figcaption></figcaption>
    </figure>
    <button class="desktop-lightbox-nav desktop-lightbox-next" type="button" aria-label="Next image">›</button>
  `;
  desktopWindow.append(lightbox);

  const lightboxImage = lightbox.querySelector("img");
  const lightboxCaption = lightbox.querySelector("figcaption");
  const lightboxClose = lightbox.querySelector(".desktop-lightbox-close");
  const previousButton = lightbox.querySelector(".desktop-lightbox-previous");
  const nextButton = lightbox.querySelector(".desktop-lightbox-next");

  const showImage = (index) => {
    currentImageIndex = (index + thumbnails.length) % thumbnails.length;
    const thumbnail = thumbnails[currentImageIndex];
    lightboxImage.src = thumbnail.src;
    lightboxImage.alt = thumbnail.alt;
    lightboxCaption.textContent = `${currentImageIndex + 1} / ${thumbnails.length} · ${thumbnail.alt}`;
  };

  const closeLightbox = () => {
    lightbox.hidden = true;
    if (activeLightbox?.element === lightbox) activeLightbox = null;
    thumbnails[currentImageIndex]?.focus();
  };

  const openLightbox = (index = 0) => {
    if (!thumbnails.length) return;
    activeLightbox?.close();
    showImage(index);
    lightbox.hidden = false;
    bringToFront(desktopWindow);
    activeLightbox = {
      element: lightbox,
      close: closeLightbox,
      next: () => showImage(currentImageIndex + 1),
      previous: () => showImage(currentImageIndex - 1),
    };
    lightboxClose.focus();
  };

  const closeWindow = () => {
    closeLightbox();
    desktopWindow.hidden = true;
    if (taskButton) taskButton.hidden = true;
    if (activeWindow === desktopWindow) activeWindow = null;
  };

  closeButton.addEventListener("click", closeWindow);
  minimizeButton.addEventListener("click", () => {
    closeLightbox();
    desktopWindow.hidden = true;
    if (taskButton) {
      taskButton.hidden = false;
      taskButton.focus();
    }
    if (activeWindow === desktopWindow) activeWindow = null;
  });

  flipButton?.addEventListener("click", () => openLightbox(0));
  lightboxClose.addEventListener("click", closeLightbox);
  previousButton.addEventListener("click", () => showImage(currentImageIndex - 1));
  nextButton.addEventListener("click", () => showImage(currentImageIndex + 1));
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeLightbox();
  });

  thumbnails.forEach((thumbnail, index) => {
    thumbnail.tabIndex = 0;
    thumbnail.setAttribute("role", "button");
    thumbnail.addEventListener("click", () => openLightbox(index));
    thumbnail.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      openLightbox(index);
    });
  });

  desktopWindow.addEventListener("pointerdown", () => bringToFront(desktopWindow));

  titleBar.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || event.target.closest(".desktop-gallery-actions")) return;

    const bounds = desktopWindow.getBoundingClientRect();
    dragging = true;
    pointerStartX = event.clientX;
    pointerStartY = event.clientY;
    windowStartLeft = bounds.left;
    windowStartTop = bounds.top;
    titleBar.classList.add("is-dragging");
    titleBar.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  titleBar.addEventListener("pointermove", (event) => {
    if (!dragging) return;

    const visibleEdge = 90;
    const minimumTop = getNavigationBottom();
    const maximumTop = Math.max(minimumTop, window.innerHeight - titleBar.offsetHeight);
    const nextLeft = windowStartLeft + event.clientX - pointerStartX;
    const nextTop = windowStartTop + event.clientY - pointerStartY;
    desktopWindow.style.left = `${clamp(
      nextLeft,
      -desktopWindow.offsetWidth + visibleEdge,
      window.innerWidth - visibleEdge,
    )}px`;
    desktopWindow.style.top = `${clamp(nextTop, minimumTop, maximumTop)}px`;
    event.preventDefault();
  });

  const stopDragging = (event) => {
    if (!dragging) return;
    dragging = false;
    titleBar.classList.remove("is-dragging");
    if (titleBar.hasPointerCapture(event.pointerId)) {
      titleBar.releasePointerCapture(event.pointerId);
    }
  };

  titleBar.addEventListener("pointerup", stopDragging);
  titleBar.addEventListener("pointercancel", stopDragging);
  window.addEventListener("resize", () => keepWindowOnscreen(desktopWindow, titleBar));
});

document.addEventListener("keydown", (event) => {
  if (activeLightbox) {
    if (event.key === "ArrowLeft") activeLightbox.previous();
    if (event.key === "ArrowRight") activeLightbox.next();
    if (event.key === "Escape") activeLightbox.close();
    return;
  }
  if (event.key === "Escape" && activeWindow) {
    activeWindow.querySelector('[data-window-action="close"]')?.click();
  }
});
