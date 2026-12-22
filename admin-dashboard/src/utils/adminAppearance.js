export const DEFAULT_ADMIN_APPEARANCE = {
  sidebarMode: "auto",
  fontSize: "medium",
  cardDensity: "comfortable",
  reducedMotion: false,
};

function normalizeAppearance(appearance = {}) {
  return {
    sidebarMode: ["auto", "compact", "expanded"].includes(appearance.sidebarMode)
      ? appearance.sidebarMode
      : DEFAULT_ADMIN_APPEARANCE.sidebarMode,
    fontSize: ["small", "medium", "large"].includes(appearance.fontSize)
      ? appearance.fontSize
      : DEFAULT_ADMIN_APPEARANCE.fontSize,
    cardDensity: ["comfortable", "compact"].includes(appearance.cardDensity)
      ? appearance.cardDensity
      : DEFAULT_ADMIN_APPEARANCE.cardDensity,
    reducedMotion: appearance.reducedMotion === true,
  };
}

export function applyAdminAppearance(appearance) {
  const normalized = normalizeAppearance(appearance);
  localStorage.setItem("adminAppearance", JSON.stringify(normalized));
  const root = document.documentElement;
  root.dataset.sidebarMode = normalized.sidebarMode;
  root.dataset.fontSize = normalized.fontSize;
  root.dataset.cardDensity = normalized.cardDensity;
  root.dataset.reducedMotion = String(normalized.reducedMotion);
  window.dispatchEvent(new CustomEvent("admin-appearance-change", { detail: normalized }));
  return normalized;
}

export function readAdminAppearance() {
  try {
    return normalizeAppearance(JSON.parse(localStorage.getItem("adminAppearance") || "{}"));
  } catch {
    return { ...DEFAULT_ADMIN_APPEARANCE };
  }
}
