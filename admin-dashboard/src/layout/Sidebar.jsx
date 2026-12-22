import { useContext, useEffect, useState } from "react";
import {
  Analytics,
  Campaign,
  ChevronRight,
  Cloud,
  Dashboard,
  DirectionsBus,
  ExpandMore,
  FolderOpen,
  Groups,
  HealthAndSafety,
  History,
  Layers,
  Map,
  PersonOutline,
  Psychology,
  Recycling,
  Report,
  Settings,
  Sos,
} from "@mui/icons-material";
import {
  Badge,
  Box,
  Collapse,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Tooltip,
  Typography,
} from "@mui/material";
import { Link, useLocation } from "react-router-dom";
import { APP_LOGO_SRC } from "../constants/branding.js";
import ResponsiveLayoutContext from "../context/ResponsiveLayoutContext.jsx";
import API from "../services/api.js";

const primaryItems = [
  { to: "/", text: "Overview", icon: <Dashboard /> },
  { to: "/cortex-studio", text: "Cortex AI Studio", icon: <Psychology /> },
  { to: "/cortex", text: "District Map", icon: <Map /> },
];

const emergencyItems = [
  { to: "/sos", text: "SOS Requests", icon: <Sos />, alerts: true, isActive: (pathname) => pathname === "/sos" },
  { to: "/sos/incidents", text: "Incident Reports", icon: <Report /> },
  { to: "/sos/alerts", text: "Disaster Alerts", icon: <Campaign /> },
  { to: "/sos/teams", text: "Response Teams", icon: <Groups /> },
  { to: "/sos/history", text: "Emergency History", icon: <History /> },
];

const civicItems = [
  { to: "/bus", text: "Transport", icon: <DirectionsBus /> },
  { to: "/community", text: "Healthcare", icon: <HealthAndSafety /> },
  { to: "/climate", text: "Climate", icon: <Cloud /> },
  { to: "/community", text: "Community Services", icon: <Recycling /> },
];

const intelligenceItems = [
  { to: "/analytics", text: "Analytics", icon: <Analytics /> },
  { to: "/cortex-studio", text: "Workflow Inspector", icon: <Psychology /> },
];

function NavigationItem({
  item,
  pathname,
  alertCount = 0,
  nested = false,
  collapsed = false,
  onNavigate,
}) {
  const selected = item.isActive
    ? item.isActive(pathname)
    : item.to === "/"
      ? pathname === "/"
      : pathname === item.to;
  const button = (
    <ListItemButton
      component={Link}
      to={item.to}
      selected={selected}
      onClick={onNavigate}
      aria-label={collapsed ? item.text : undefined}
      sx={{
        minHeight: nested ? 36 : 42,
        justifyContent: collapsed ? "center" : "flex-start",
        px: collapsed ? 0 : nested ? 1.5 : 1.25,
        py: 0.65,
        mb: 0.35,
        borderRadius: 2,
        color: selected ? "#fff" : "rgba(255,255,255,.82)",
        "&.Mui-selected": {
          bgcolor: "#14845f",
          color: "#fff",
          "&:hover": { bgcolor: "#15936b" },
          "& .MuiListItemIcon-root": { color: "#fff" },
        },
        "&:hover": {
          bgcolor: "rgba(255,255,255,.09)",
          color: "#fff",
        },
        "& .MuiListItemIcon-root": {
          minWidth: collapsed ? 0 : nested ? 28 : 34,
          justifyContent: "center",
          color: selected ? "#fff" : "rgba(255,255,255,.8)",
        },
        "& .MuiListItemText-primary": {
          fontSize: nested ? 12.5 : 13,
          fontWeight: selected ? 700 : 500,
          whiteSpace: "nowrap",
        },
      }}
    >
      <ListItemIcon>{item.icon}</ListItemIcon>
      {!collapsed && <ListItemText primary={item.text} />}
      {!collapsed && item.alerts && alertCount > 0 && (
        <Badge
          badgeContent={alertCount}
          color="error"
          max={99}
          sx={{ "& .MuiBadge-badge": { position: "relative", transform: "none" } }}
        />
      )}
    </ListItemButton>
  );

  return collapsed ? (
    <Tooltip title={item.text} placement="right">
      {button}
    </Tooltip>
  ) : (
    button
  );
}

function NavigationGroup({
  label,
  items,
  pathname,
  collapsed,
  toggleNavigation,
  onNavigate,
  alertCount = 0,
}) {
  const [open, setOpen] = useState(true);
  const icon = label === "Civic Services"
    ? <FolderOpen />
    : label === "Emergency & Safety"
      ? <Sos />
      : <Layers />;
  const groupButton = (
    <ListItemButton
      onClick={() => {
        if (collapsed) {
          toggleNavigation();
        } else {
          setOpen((current) => !current);
        }
      }}
      aria-label={collapsed ? `${label}; expand navigation` : undefined}
      sx={{
        minHeight: 40,
        justifyContent: collapsed ? "center" : "flex-start",
        px: collapsed ? 0 : 1.25,
        borderRadius: 2,
        color: "rgba(255,255,255,.86)",
        "&:hover": { bgcolor: "rgba(255,255,255,.08)" },
      }}
    >
      <ListItemIcon
        sx={{
          minWidth: collapsed ? 0 : 34,
          justifyContent: "center",
          color: "rgba(255,255,255,.8)",
        }}
      >
        {icon}
      </ListItemIcon>
      {!collapsed && (
        <>
          <ListItemText
            primary={label}
            primaryTypographyProps={{ fontSize: 13, fontWeight: 600 }}
          />
          {open ? (
            <ExpandMore sx={{ fontSize: 18, opacity: 0.8 }} />
          ) : (
            <ChevronRight sx={{ fontSize: 18, opacity: 0.8 }} />
          )}
        </>
      )}
    </ListItemButton>
  );

  return (
    <>
      {collapsed ? (
        <Tooltip title={`${label} · expand navigation`} placement="right">
          {groupButton}
        </Tooltip>
      ) : (
        groupButton
      )}
      {!collapsed && (
        <Collapse in={open} timeout="auto" unmountOnExit>
          <List disablePadding sx={{ pl: 2.25, pt: 0.3 }}>
            {items.map((item) => (
              <NavigationItem
                key={`${item.to}-${item.text}`}
                item={item}
                pathname={pathname}
                nested
                alertCount={item.alerts ? alertCount : 0}
                onNavigate={onNavigate}
              />
            ))}
          </List>
        </Collapse>
      )}
    </>
  );
}

export default function Sidebar({ alertCount }) {
  const { pathname } = useLocation();
  const [unacknowledgedCount, setUnacknowledgedCount] = useState(alertCount || 0);
  const {
    isMobile,
    isCollapsed,
    mobileNavOpen,
    closeMobileNavigation,
    toggleNavigation,
    sidebarWidth,
  } = useContext(ResponsiveLayoutContext);
  const collapsed = !isMobile && isCollapsed;

  useEffect(() => {
    let active = true;
    const loadCount = async () => {
      try {
        const { data } = await API.get("/admin/sos/stats");
        if (active) setUnacknowledgedCount(Number.isFinite(data.unacknowledgedSos) ? data.unacknowledgedSos : 0);
      } catch (error) {
        if (active) console.error("Unable to refresh the SOS navigation count:", error);
      }
    };
    if (Number.isFinite(alertCount)) setUnacknowledgedCount(alertCount);
    loadCount();
    const timer = window.setInterval(loadCount, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [alertCount, pathname]);

  useEffect(() => {
    closeMobileNavigation();
  }, [closeMobileNavigation, pathname]);

  return (
    <Drawer
      variant={isMobile ? "temporary" : "permanent"}
      open={!isMobile || mobileNavOpen}
      onClose={closeMobileNavigation}
      ModalProps={{ keepMounted: true }}
      PaperProps={{
        className: `admin-sidebar-paper${collapsed ? " admin-sidebar-paper--compact" : ""}`,
        sx: {
          width: isMobile ? 250 : sidebarWidth,
          height: "100dvh",
          boxSizing: "border-box",
          background: "linear-gradient(180deg, #003c31 0%, #002d25 100%)",
          color: "#fff",
          border: 0,
          px: collapsed ? 0.75 : 1.25,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        },
      }}
      sx={{
        width: isMobile ? 0 : sidebarWidth,
        flexShrink: 0,
        "& .MuiDrawer-paper": { boxSizing: "border-box" },
      }}
    >
      <Box
        className="admin-sidebar-header"
        sx={{
          minHeight: 72,
          px: collapsed ? 0 : 0.75,
          display: "flex",
          alignItems: "center",
          justifyContent: collapsed ? "center" : "flex-start",
          gap: 1.25,
          borderBottom: "1px solid rgba(255,255,255,.12)",
          flexShrink: 0,
        }}
      >
        <Box
          component="img"
          src={APP_LOGO_SRC}
          alt="Smart Wayanad"
          sx={{ width: 42, height: 42, flexShrink: 0, objectFit: "contain" }}
        />
        {!collapsed && (
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 15, fontWeight: 800, lineHeight: 1.25 }}>
              Smart Wayanad
            </Typography>
            <Typography sx={{ fontSize: 11, color: "rgba(255,255,255,.68)" }}>
              Cortex Admin
            </Typography>
          </Box>
        )}
      </Box>

      <Box
        className="admin-sidebar-navigation"
        sx={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          overflowX: "hidden",
          py: 1.5,
        }}
      >
        <List disablePadding>
          {primaryItems.map((item) => (
            <NavigationItem
              key={item.to}
              item={item}
              pathname={pathname}
              alertCount={alertCount}
              collapsed={collapsed}
              onNavigate={closeMobileNavigation}
            />
          ))}
          <Box sx={{ mt: 0.25 }}>
            <NavigationGroup
              label="Emergency & Safety"
              items={emergencyItems}
              pathname={pathname}
              collapsed={collapsed}
              toggleNavigation={toggleNavigation}
              onNavigate={closeMobileNavigation}
              alertCount={unacknowledgedCount}
            />
            <NavigationGroup
              label="Civic Services"
              items={civicItems}
              pathname={pathname}
              collapsed={collapsed}
              toggleNavigation={toggleNavigation}
              onNavigate={closeMobileNavigation}
            />
            <NavigationGroup
              label="Intelligence"
              items={intelligenceItems}
              pathname={pathname}
              collapsed={collapsed}
              toggleNavigation={toggleNavigation}
              onNavigate={closeMobileNavigation}
            />
          </Box>
          <NavigationItem
            item={{ to: "/cortex-studio", text: "Knowledge & RAG", icon: <Psychology /> }}
            pathname={pathname}
            collapsed={collapsed}
            onNavigate={closeMobileNavigation}
          />
          <NavigationItem
            item={{ to: "/cortex-studio", text: "System Health", icon: <HealthAndSafety /> }}
            pathname={pathname}
            collapsed={collapsed}
            onNavigate={closeMobileNavigation}
          />
        </List>
      </Box>

      <Box
        sx={{
          borderTop: "1px solid rgba(255,255,255,.2)",
          pt: 1,
          pb: 1.25,
          flexShrink: 0,
        }}
      >
        <NavigationItem
          item={{ to: "/profile", text: "Profile", icon: <PersonOutline /> }}
          pathname={pathname}
          collapsed={collapsed}
          onNavigate={closeMobileNavigation}
        />
        <NavigationItem
          item={{ to: "/settings", text: "Settings", icon: <Settings /> }}
          pathname={pathname}
          collapsed={collapsed}
          onNavigate={closeMobileNavigation}
        />
      </Box>
    </Drawer>
  );
}
