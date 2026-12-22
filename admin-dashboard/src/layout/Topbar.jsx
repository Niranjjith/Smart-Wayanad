import {
  AppBar,
  Avatar,
  Badge,
  Box,
  IconButton,
  InputAdornment,
  Menu,
  MenuItem,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  DarkMode,
  ExpandMore,
  LightMode,
  Logout,
  Menu as MenuIcon,
  Notifications,
  PersonOutline,
  Search,
  Settings,
} from "@mui/icons-material";
import { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { AuthContext } from "../context/AuthContext.jsx";
import ThemeContext from "../context/ThemeContext.jsx";
import ResponsiveLayoutContext from "../context/ResponsiveLayoutContext.jsx";
import { getAdminAssetUrl, updateAdminPreferences } from "../services/profileService.js";

export default function Topbar({
  title = "Dashboard",
  notifCount = 0,
  searchPlaceholder,
}) {
  const { logout, user, updateUser } = useContext(AuthContext);
  const { dark, setMode } = useContext(ThemeContext);
  const { isMobile, sidebarWidth, toggleNavigation } = useContext(
    ResponsiveLayoutContext,
  );
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState(null);
  const [savingTheme, setSavingTheme] = useState(false);
  const displayName = user?.name || user?.email || "Admin";
  const avatarText = (user?.name || user?.email || "A")
    .split("@")[0]
    .split(/[.\s_-]+/)
    .slice(0, 2)
    .map((part) => part[0] || "")
    .join("")
    .toUpperCase();

  const handleMenuClose = () => setAnchorEl(null);
  const handleThemeToggle = async () => {
    if (savingTheme) return;
    const nextMode = dark ? "light" : "dark";
    setMode(nextMode);
    try {
      setSavingTheme(true);
      const updatedProfile = await updateAdminPreferences({
        preferences: { theme: nextMode },
      });
      updateUser(updatedProfile);
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to save the theme preference.");
      setMode(user?.preferences?.theme || "light");
    } finally {
      setSavingTheme(false);
    }
  };

  return (
    <AppBar
      position="fixed"
      elevation={0}
      sx={{
        left: `${sidebarWidth}px`,
        width: `calc(100% - ${sidebarWidth}px)`,
        height: 64,
        ml: 0,
        bgcolor: "background.paper",
        color: "text.primary",
        borderBottom: "1px solid",
        borderColor: "divider",
        zIndex: (theme) => theme.zIndex.drawer + 1,
      }}
    >
      <Toolbar
        sx={{
          minWidth: 0,
          minHeight: "64px !important",
          px: { xs: 1, sm: 2, md: 3 },
          gap: { xs: 0.5, sm: 1.25 },
        }}
      >
        <Tooltip title={isMobile ? "Open navigation" : "Toggle navigation"}>
          <IconButton
            aria-label={isMobile ? "Open navigation" : "Toggle navigation"}
            onClick={toggleNavigation}
            size="small"
          >
            <MenuIcon />
          </IconButton>
        </Tooltip>
        <TextField
          size="small"
          placeholder={
            searchPlaceholder ||
            `Search ${title === "Dashboard" ? "anything" : title.toLowerCase()}...`
          }
          inputProps={{ "aria-label": "Search" }}
          sx={{
            flex: { xs: "0 1 36vw", sm: "0 1 340px", lg: "0 1 460px" },
            minWidth: { xs: 92, sm: 180 },
            "& .MuiOutlinedInput-root": {
              height: 38,
              borderRadius: 2,
              fontSize: 13,
            },
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search sx={{ fontSize: 19, color: "text.secondary" }} />
              </InputAdornment>
            ),
          }}
        />
        <Box sx={{ flex: "1 1 0%", minWidth: 0 }} />
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            flexShrink: 0,
            gap: { xs: 0, sm: 0.75 },
            px: { xs: 0.25, sm: 0.5 },
            py: 0.25,
            bgcolor: "action.hover",
            borderRadius: 10,
          }}
        >
          <Tooltip title={dark ? "Switch to light mode" : "Switch to dark mode"}>
            <span>
              <IconButton
                aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
                onClick={handleThemeToggle}
                disabled={savingTheme}
                size="small"
                sx={{
                  bgcolor: !dark ? "background.paper" : "transparent",
                  boxShadow: !dark ? 1 : 0,
                  width: 30,
                  height: 30,
                }}
              >
                <LightMode sx={{ fontSize: 17, color: !dark ? "#f59e0b" : "text.secondary" }} />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title={dark ? "Light mode" : "Dark mode"}>
            <span>
              <IconButton
                aria-label="Toggle color theme"
                onClick={handleThemeToggle}
                disabled={savingTheme}
                size="small"
                sx={{
                  bgcolor: dark ? "background.paper" : "transparent",
                  boxShadow: dark ? 1 : 0,
                  width: 30,
                  height: 30,
                }}
              >
                <DarkMode sx={{ fontSize: 17, color: dark ? "text.primary" : "text.secondary" }} />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
        <Tooltip title="Notifications">
          <IconButton aria-label="Notifications" size="small">
            <Badge badgeContent={notifCount} color="error" max={99}>
              <Notifications />
            </Badge>
          </IconButton>
        </Tooltip>
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            flexShrink: 0,
            pl: { xs: 0.5, sm: 1.5 },
            borderLeft: "1px solid",
            borderColor: "divider",
          }}
        >
          <IconButton
            aria-label="View my profile"
            onClick={() => navigate("/profile")}
            sx={{ p: 0 }}
          >
            <Avatar
              src={getAdminAssetUrl(user?.profilePhoto) || undefined}
              sx={{
                width: 36,
                height: 36,
                bgcolor: "#006b4f",
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              {avatarText}
            </Avatar>
          </IconButton>
          <Box sx={{ display: { xs: "none", sm: "block" }, minWidth: 75 }}>
            <Typography sx={{ fontSize: 12.5, fontWeight: 700, lineHeight: 1.25 }}>
              {displayName}
            </Typography>
            <Typography sx={{ fontSize: 10.5, color: "text.secondary" }}>
              {user?.designation || user?.role || "Administrator"}
            </Typography>
          </Box>
          <IconButton
            aria-label="Account options"
            size="small"
            onClick={(event) => setAnchorEl(event.currentTarget)}
            sx={{ display: { xs: "none", sm: "inline-flex" } }}
          >
            <ExpandMore fontSize="small" />
          </IconButton>
        </Box>
      </Toolbar>
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <MenuItem
          onClick={() => {
            handleMenuClose();
            navigate("/profile");
          }}
        >
          <PersonOutline sx={{ mr: 1.5, fontSize: 19 }} />
          My Profile
        </MenuItem>
        <MenuItem
          onClick={() => {
            handleMenuClose();
            navigate("/settings");
          }}
        >
          <Settings sx={{ mr: 1.5, fontSize: 19 }} />
          Settings
        </MenuItem>
        <MenuItem
          onClick={() => {
            handleMenuClose();
            logout();
          }}
        >
          <Logout sx={{ mr: 1.5, fontSize: 19 }} />
          Log out
        </MenuItem>
      </Menu>
    </AppBar>
  );
}
