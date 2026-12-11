const iconArea = document.querySelector("#desktop-icon-area");
const desktopIcons = [...iconArea.querySelectorAll(".desktop-icon")];
const POSITION_STORAGE_KEY = "portfolio-desktop-icon-positions-v7";
let dragState = null;
let lastClickedIcon = null;
let lastClickTime = 0;
const DOUBLE_CLICK_MS = 500;

let savedPositions = {};
try {
  savedPositions = JSON.parse(localStorage.getItem(POSITION_STORAGE_KEY) || "{}");
} catch {
  savedPositions = {};
}

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

const savePositions = () => {
  const positions = {};
  desktopIcons.forEach((icon) => {
    positions[icon.getAttribute("href")] = {
      left: icon.offsetLeft,
      top: icon.offsetTop,
    };
  });
  localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(positions));
};

const selectIcon = (selectedIcon) => {
  desktopIcons.forEach((icon) => {
    const selected = icon === selectedIcon;
    icon.classList.toggle("is-selected", selected);
    icon.setAttribute("aria-selected", String(selected));
  });
};

const openIcon = (icon) => {
  const windowId = icon.dataset.openDesktopWindow;
  if (windowId) {
    if (window.portfolioDesktop) {
      window.portfolioDesktop.openWindow(windowId);
    } else {
      const desktopWindow = document.querySelector(`#${windowId}`);
      if (desktopWindow) desktopWindow.hidden = false;
    }
    return;
  }
  window.location.href = icon.href;
};

desktopIcons.forEach((icon) => {
  icon.draggable = false;
  icon.addEventListener("dragstart", (event) => event.preventDefault());

  const savedPosition = savedPositions[icon.getAttribute("href")];
  if (savedPosition) {
    icon.style.left = `${clamp(
      savedPosition.left,
      0,
      Math.max(0, iconArea.clientWidth - icon.offsetWidth),
    )}px`;
    icon.style.top = `${clamp(
      savedPosition.top,
      0,
      Math.max(0, iconArea.clientHeight - icon.offsetHeight),
    )}px`;
  }

  icon.addEventListener("click", (event) => {
    event.preventDefault();
    selectIcon(icon);
  });

  icon.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    openIcon(icon);
  });

  icon.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    dragState = {
      icon,
      pointerId: event.pointerId,
      pointerStartX: event.clientX,
      pointerStartY: event.clientY,
      iconStartLeft: icon.offsetLeft,
      iconStartTop: icon.offsetTop,
      moved: false,
    };
    selectIcon(icon);
    icon.classList.add("is-dragging");
  });
});

document.addEventListener(
  "pointermove",
  (event) => {
    if (!dragState || event.pointerId !== dragState.pointerId) return;
    const deltaX = event.clientX - dragState.pointerStartX;
    const deltaY = event.clientY - dragState.pointerStartY;
    if (Math.abs(deltaX) > 2 || Math.abs(deltaY) > 2) dragState.moved = true;
    if (!dragState.moved) return;

    dragState.icon.style.left = `${clamp(
      dragState.iconStartLeft + deltaX,
      0,
      Math.max(0, iconArea.clientWidth - dragState.icon.offsetWidth),
    )}px`;
    dragState.icon.style.top = `${clamp(
      dragState.iconStartTop + deltaY,
      0,
      Math.max(0, iconArea.clientHeight - dragState.icon.offsetHeight),
    )}px`;
    event.preventDefault();
  },
  { passive: false },
);

const stopDragging = (event) => {
  if (!dragState || event.pointerId !== dragState.pointerId) return;
  const { icon, moved } = dragState;
  dragState = null;
  icon.classList.remove("is-dragging");
  if (moved) {
    lastClickedIcon = null;
    savePositions();
    return;
  }

  // A single click only selects the icon; a second click on it opens it.
  const now = performance.now();
  if (lastClickedIcon === icon && now - lastClickTime <= DOUBLE_CLICK_MS) {
    lastClickedIcon = null;
    openIcon(icon);
  } else {
    lastClickedIcon = icon;
    lastClickTime = now;
  }
};

document.addEventListener("pointerup", stopDragging);
document.addEventListener("pointercancel", stopDragging);
window.addEventListener("pagehide", savePositions);

iconArea.addEventListener("pointerdown", (event) => {
  if (!event.target.closest(".desktop-icon")) selectIcon(null);
});
