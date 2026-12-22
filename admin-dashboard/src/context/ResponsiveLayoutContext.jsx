import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useMediaQuery } from "@mui/material";
import { readAdminAppearance } from "../utils/adminAppearance.js";

const ResponsiveLayoutContext = createContext({
  isMobile: false,
  isCompact: false,
  isCollapsed: false,
  mobileNavOpen: false,
  sidebarWidth: 250,
  toggleNavigation: () => {},
  closeMobileNavigation: () => {},
});

export function ResponsiveLayoutProvider({ children }) {
  const isMobile = useMediaQuery("(max-width: 767px)");
  const compactBreakpoint = useMediaQuery(
    "(min-width: 768px) and (max-width: 1199px)",
  );
  const [collapsedOverride, setCollapsedOverride] = useState(null);
  const [sidebarMode, setSidebarMode] = useState(() => readAdminAppearance().sidebarMode);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const preferredCollapsed = sidebarMode === "compact"
    ? true
    : sidebarMode === "expanded"
      ? false
      : compactBreakpoint;
  const isCollapsed = collapsedOverride ?? preferredCollapsed;
  const sidebarWidth = isMobile ? 0 : isCollapsed ? 72 : 250;

  useEffect(() => {
    setMobileNavOpen(false);
  }, [isMobile]);

  useEffect(() => {
    const handleAppearanceChange = (event) => {
      const nextMode = event.detail?.sidebarMode;
      if (["auto", "compact", "expanded"].includes(nextMode)) {
        setSidebarMode(nextMode);
        setCollapsedOverride(null);
      }
    };
    window.addEventListener("admin-appearance-change", handleAppearanceChange);
    return () => window.removeEventListener("admin-appearance-change", handleAppearanceChange);
  }, []);

  const toggleNavigation = useCallback(() => {
    if (isMobile) {
      setMobileNavOpen((open) => !open);
      return;
    }
    setCollapsedOverride((current) => !(current ?? preferredCollapsed));
  }, [isMobile, preferredCollapsed]);

  const closeMobileNavigation = useCallback(() => {
    setMobileNavOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      isMobile,
      isCompact: compactBreakpoint,
      isCollapsed: !isMobile && isCollapsed,
      mobileNavOpen,
      sidebarWidth,
      toggleNavigation,
      closeMobileNavigation,
    }),
    [
      closeMobileNavigation,
      compactBreakpoint,
      isCollapsed,
      isMobile,
      mobileNavOpen,
      sidebarWidth,
      toggleNavigation,
    ],
  );

  return (
    <ResponsiveLayoutContext.Provider value={value}>
      {children}
    </ResponsiveLayoutContext.Provider>
  );
}

export default ResponsiveLayoutContext;
