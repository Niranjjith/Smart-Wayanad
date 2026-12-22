import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  AccessTime,
  AdminPanelSettings,
  ArrowForwardIos,
  CheckCircleOutline,
  CloudDone,
  CloudOff,
  DashboardOutlined,
  DirectionsBus,
  ErrorOutline,
  Groups,
  History,
  Hub,
  InfoOutlined,
  Language,
  LocalHospital,
  LocationOn,
  ManageAccounts,
  MapOutlined,
  NotificationsActive,
  Palette,
  Psychology,
  Recycling,
  Refresh,
  RestartAlt,
  Save,
  Security,
  SmsOutlined,
  Storage,
  SupportAgent,
  TravelExplore,
  Tune,
  WbCloudy,
} from "@mui/icons-material";
import {
  Alert,
  Avatar,
  Box,
  Breadcrumbs,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  FormControlLabel,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Toolbar,
  Typography,
} from "@mui/material";
import { toast } from "react-toastify";
import { Link } from "react-router-dom";
import {
  fetchAdministratorDirectory,
  fetchAuditLog,
  fetchSystemSettings,
  fetchSystemStatus,
  resetGeneralSettings,
  saveCortexSettings,
  saveGeneralSettings,
} from "../services/settingsService.js";
import { updateAdminPreferences } from "../services/profileService.js";
import { AuthContext } from "../context/AuthContext.jsx";
import ThemeContext from "../context/ThemeContext.jsx";
import ResponsiveLayoutContext from "../context/ResponsiveLayoutContext.jsx";
import { applyAdminAppearance, DEFAULT_ADMIN_APPEARANCE } from "../utils/adminAppearance.js";
import { WAYANAD_HERO_IMAGE } from "../constants/branding.js";
import Sidebar from "../layout/Sidebar.jsx";
import Topbar from "../layout/Topbar.jsx";
import "../styles/settings.css";

const GENERAL_DEFAULTS = {
  applicationName: "Smart Wayanad Cortex",
  districtName: "Wayanad",
  state: "Kerala",
  contactEmail: "",
  contactPhone: "",
  officeAddress: "",
  description: "",
  language: "en",
  timeZone: "Asia/Kolkata",
  dateFormat: "DD/MM/YYYY",
  timeFormat: "24h",
  defaultLandingPage: "/",
};

const CORTEX_DEFAULTS = {
  enabled: true,
  model: "llama3.2:3b",
  temperature: 0,
  maxTokens: 450,
  contextWindow: 4096,
  timeoutMs: 45000,
  retrievalEnabled: true,
  embeddingModel: "",
  retrievalLimit: 5,
  similarityThreshold: 0.45,
  chunkSize: 1200,
  chunkOverlap: 120,
  visionEnabled: true,
  visionModel: "llama3.2-vision:11b",
  maxImageMb: 4,
};

const NOTIFICATION_DEFAULTS = {
  emergencySos: true,
  publicAlerts: true,
  civicReports: true,
  aiReviews: true,
  systemHealth: true,
};

const SECTIONS = [
  { id: "general", title: "General", description: "District identity and defaults", icon: <Tune /> },
  { id: "users", title: "Users & Roles", description: "Administrator directory", icon: <ManageAccounts /> },
  { id: "notifications", title: "Notifications & Alerts", description: "Your saved alert preferences", icon: <NotificationsActive /> },
  { id: "cortex", title: "Cortex AI", description: "Ollama and retrieval controls", icon: <Psychology /> },
  { id: "civic", title: "Civic Services", description: "Service APIs and modules", icon: <SupportAgent /> },
  { id: "data", title: "Data & Backup", description: "MongoDB status and data", icon: <Storage /> },
  { id: "integrations", title: "Integrations", description: "Connection health checks", icon: <Hub /> },
  { id: "appearance", title: "Appearance", description: "Your dashboard display", icon: <Palette /> },
  { id: "security", title: "Security & Privacy", description: "Current protections", icon: <Security /> },
  { id: "audit", title: "Audit Logs", description: "Administrator actions", icon: <History /> },
];

const NOTIFICATION_FIELDS = [
  ["emergencySos", "Emergency SOS", "Administrative preference for incoming emergency reports."],
  ["publicAlerts", "Public alerts", "Administrative preference for public alert activity."],
  ["civicReports", "Civic reports", "Administrative preference for civic and service report activity."],
  ["aiReviews", "AI incident reviews", "Administrative preference for Cortex review requests."],
  ["systemHealth", "System health", "Administrative preference for service health changes."],
];

const CIVIC_SERVICES = [
  { id: "transport", title: "Transport", description: "Bus routes and civic transport records.", icon: <DirectionsBus />, to: "/bus" },
  { id: "healthcare", title: "Healthcare", description: "Verified healthcare and location directory.", icon: <LocalHospital />, to: "/community" },
  { id: "climate", title: "Weather & Climate", description: "Current conditions, forecasts and advisories.", icon: <WbCloudy />, to: "/climate" },
  { id: "waste", title: "Waste Management", description: "Collection schedules and missed-pickup reports.", icon: <Recycling />, to: "/community" },
  { id: "lostFound", title: "Lost & Found", description: "Administrative lost-and-found records.", icon: <TravelExplore />, to: "/community" },
  { id: "community", title: "Community Services", description: "Community service locations and records.", icon: <Groups />, to: "/community" },
  { id: "districtMap", title: "District Map", description: "Map layers and verified district locations.", icon: <MapOutlined />, to: "/cortex" },
  { id: "tourism", title: "Tourism Information", description: "Tourism records currently share the location module.", icon: <LocationOn />, to: "/community" },
];

function messageFrom(error, fallback) {
  return error.response?.data?.message || fallback;
}

function dateTime(value, settings) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  try {
    const parts = new Intl.DateTimeFormat(settings?.language === "ml" ? "ml-IN" : "en-IN", {
      timeZone: settings?.timeZone || "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: settings?.timeFormat !== "24h",
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const dateFormat = settings?.dateFormat || "DD/MM/YYYY";
    const formattedDate = dateFormat
      .replace("DD", values.day)
      .replace("MM", values.month)
      .replace("YYYY", values.year);
    const time = [values.hour, values.minute].filter(Boolean).join(":");
    const suffix = values.dayPeriod ? ` ${values.dayPeriod}` : "";
    return `${formattedDate} ${time}${suffix}`;
  } catch {
    return date.toLocaleString();
  }
}

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "Unavailable";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

function SectionTitle({ title, description, action }) {
  return (
    <div className="settings-section-title">
      <div>
        <Typography component="h2">{title}</Typography>
        {description && <Typography component="p">{description}</Typography>}
      </div>
      {action}
    </div>
  );
}

function StateChip({ connected, label }) {
  if (connected === null || connected === undefined) {
    return <Chip size="small" icon={<InfoOutlined />} label={label} variant="outlined" />;
  }
  return (
    <Chip
      size="small"
      icon={connected ? <CheckCircleOutline /> : <ErrorOutline />}
      color={connected ? "success" : "default"}
      label={label}
      variant={connected ? "filled" : "outlined"}
    />
  );
}

function SettingsNavigation({ active, sections, onSelect, search, setSearch }) {
  return (
    <>
      <Paper className="settings-nav" elevation={0}>
        <TextField
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search settings"
          size="small"
          fullWidth
          inputProps={{ "aria-label": "Search settings sections" }}
          className="settings-search"
        />
        <nav aria-label="Settings categories">
          {sections.map((section) => (
            <button
              type="button"
              key={section.id}
              className={`settings-nav-item${active === section.id ? " is-active" : ""}`}
              onClick={() => onSelect(section.id)}
              aria-current={active === section.id ? "page" : undefined}
            >
              <span className="settings-nav-item__icon">{section.icon}</span>
              <span className="settings-nav-item__copy">
                <strong>{section.title}</strong>
                <small>{section.description}</small>
              </span>
            </button>
          ))}
          {!sections.length && <Typography className="settings-empty-nav">No matching sections.</Typography>}
        </nav>
      </Paper>
      <FormControl className="settings-mobile-select" fullWidth size="small">
        <InputLabel id="settings-mobile-select-label">Settings section</InputLabel>
        <Select
          labelId="settings-mobile-select-label"
          label="Settings section"
          value={active}
          onChange={(event) => onSelect(event.target.value)}
        >
          {SECTIONS.map((section) => (
            <MenuItem key={section.id} value={section.id}>{section.title}</MenuItem>
          ))}
        </Select>
      </FormControl>
    </>
  );
}

function SettingsSkeleton() {
  return (
    <Paper className="settings-panel settings-panel--skeleton" elevation={0}>
      <Skeleton width="42%" height={42} />
      <Skeleton width="70%" />
      <div className="settings-form-grid">
        {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} height={56} />)}
      </div>
    </Paper>
  );
}

export default function Settings() {
  const { user, updateUser } = useContext(AuthContext);
  const { dark, setMode } = useContext(ThemeContext);
  const { isMobile } = useContext(ResponsiveLayoutContext);
  const [activeSection, setActiveSection] = useState("general");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [general, setGeneral] = useState(GENERAL_DEFAULTS);
  const [savedGeneral, setSavedGeneral] = useState(GENERAL_DEFAULTS);
  const [cortex, setCortex] = useState(CORTEX_DEFAULTS);
  const [savedCortex, setSavedCortex] = useState(CORTEX_DEFAULTS);
  const [status, setStatus] = useState(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [saving, setSaving] = useState("");
  const [notifications, setNotifications] = useState(NOTIFICATION_DEFAULTS);
  const [savedNotifications, setSavedNotifications] = useState(NOTIFICATION_DEFAULTS);
  const [appearance, setAppearance] = useState({
    ...DEFAULT_ADMIN_APPEARANCE,
    theme: "light",
    language: "en",
  });
  const [savedAppearance, setSavedAppearance] = useState({
    ...DEFAULT_ADMIN_APPEARANCE,
    theme: "light",
    language: "en",
  });
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [userPage, setUserPage] = useState(0);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState("");
  const [auditSearch, setAuditSearch] = useState("");

  const filteredSections = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return needle
      ? SECTIONS.filter((section) => `${section.title} ${section.description}`.toLowerCase().includes(needle))
      : SECTIONS;
  }, [search]);
  const generalDirty = JSON.stringify(general) !== JSON.stringify(savedGeneral);
  const cortexDirty = JSON.stringify(cortex) !== JSON.stringify(savedCortex);
  const notificationsDirty = JSON.stringify(notifications) !== JSON.stringify(savedNotifications);
  const appearanceDirty = JSON.stringify(appearance) !== JSON.stringify(savedAppearance);
  const currentSection = SECTIONS.find((section) => section.id === activeSection) || SECTIONS[0];

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setPageError("");
    try {
      const result = await fetchSystemSettings();
      const nextGeneral = { ...GENERAL_DEFAULTS, ...result.general };
      const nextCortex = { ...CORTEX_DEFAULTS, ...result.cortex };
      setGeneral(nextGeneral);
      setSavedGeneral(nextGeneral);
      setCortex(nextCortex);
      setSavedCortex(nextCortex);
    } catch (error) {
      setPageError(messageFrom(error, "Unable to load system settings."));
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshStatus = useCallback(async (notify = false) => {
    setStatusLoading(true);
    try {
      const result = await fetchSystemStatus();
      setStatus(result);
      if (notify) {
        if (result.ollama?.connected) toast.success(`Ollama connection verified in ${result.ollama.latencyMs} ms.`);
        else toast.error("Ollama is not reachable from the backend.");
      }
      return result;
    } catch (error) {
      if (notify) toast.error(messageFrom(error, "Unable to check service connections."));
      return null;
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
    refreshStatus();
  }, [loadSettings, refreshStatus]);

  useEffect(() => {
    if (!user) return;
    const nextNotifications = { ...NOTIFICATION_DEFAULTS, ...user.notifications };
    setNotifications(nextNotifications);
    setSavedNotifications(nextNotifications);
    const nextAppearance = {
      ...DEFAULT_ADMIN_APPEARANCE,
      ...user.preferences?.appearance,
      theme: user.preferences?.theme || "light",
      language: user.preferences?.language || "en",
    };
    setAppearance(nextAppearance);
    setSavedAppearance(nextAppearance);
    applyAdminAppearance(nextAppearance);
  }, [user]);

  useEffect(() => {
    if (activeSection !== "users") return;
    let active = true;
    setUsersLoading(true);
    setUsersError("");
    fetchAdministratorDirectory()
      .then((result) => {
        if (active) setUsers(result.users || []);
      })
      .catch((error) => {
        if (active) setUsersError(messageFrom(error, "Unable to load administrator accounts."));
      })
      .finally(() => {
        if (active) setUsersLoading(false);
      });
    return () => { active = false; };
  }, [activeSection]);

  useEffect(() => {
    if (activeSection !== "audit") return;
    let active = true;
    setAuditLoading(true);
    setAuditError("");
    fetchAuditLog()
      .then((logs) => {
        if (active) setAuditLogs(logs || []);
      })
      .catch((error) => {
        if (active) setAuditError(messageFrom(error, "Unable to load administrator audit logs."));
      })
      .finally(() => {
        if (active) setAuditLoading(false);
      });
    return () => { active = false; };
  }, [activeSection]);

  const saveGeneral = async (event) => {
    event.preventDefault();
    setSaving("general");
    try {
      const result = await saveGeneralSettings(general);
      const nextGeneral = { ...GENERAL_DEFAULTS, ...result.general };
      setGeneral(nextGeneral);
      setSavedGeneral(nextGeneral);
      toast.success("General settings saved.");
    } catch (error) {
      toast.error(messageFrom(error, "Unable to save general settings."));
    } finally {
      setSaving("");
    }
  };

  const restoreGeneral = async () => {
    if (!window.confirm("Restore the general system settings to their defaults?")) return;
    setSaving("general");
    try {
      const result = await resetGeneralSettings();
      const nextGeneral = { ...GENERAL_DEFAULTS, ...result.general };
      setGeneral(nextGeneral);
      setSavedGeneral(nextGeneral);
      toast.success("General settings restored.");
    } catch (error) {
      toast.error(messageFrom(error, "Unable to restore general settings."));
    } finally {
      setSaving("");
    }
  };

  const saveCortex = async (event) => {
    event.preventDefault();
    setSaving("cortex");
    try {
      const result = await saveCortexSettings(cortex);
      const nextCortex = { ...CORTEX_DEFAULTS, ...result.cortex };
      setCortex(nextCortex);
      setSavedCortex(nextCortex);
      toast.success("Cortex settings saved.");
      refreshStatus();
    } catch (error) {
      toast.error(messageFrom(error, "Unable to save Cortex settings."));
    } finally {
      setSaving("");
    }
  };

  const saveNotifications = async () => {
    setSaving("notifications");
    try {
      const updated = await updateAdminPreferences({ notifications });
      setSavedNotifications({ ...NOTIFICATION_DEFAULTS, ...updated.notifications });
      updateUser(updated);
      toast.success("Your notification preferences were saved.");
    } catch (error) {
      toast.error(messageFrom(error, "Unable to save notification preferences."));
    } finally {
      setSaving("");
    }
  };

  const persistAppearance = async (nextAppearance) => {
    const next = {
      ...DEFAULT_ADMIN_APPEARANCE,
      ...nextAppearance,
    };
    setSaving("appearance");
    try {
      const updated = await updateAdminPreferences({
        preferences: {
          theme: next.theme,
          language: next.language,
          appearance: {
            sidebarMode: next.sidebarMode,
            fontSize: next.fontSize,
            cardDensity: next.cardDensity,
            reducedMotion: next.reducedMotion,
          },
        },
      });
      setMode(updated.preferences.theme);
      document.documentElement.lang = updated.preferences.language;
      applyAdminAppearance(updated.preferences.appearance);
      setSavedAppearance({
        ...DEFAULT_ADMIN_APPEARANCE,
        ...updated.preferences.appearance,
        theme: updated.preferences.theme,
        language: updated.preferences.language,
      });
      updateUser(updated);
      toast.success("Appearance preferences saved.");
    } catch (error) {
      toast.error(messageFrom(error, "Unable to save appearance preferences."));
    } finally {
      setSaving("");
    }
  };

  const testCortexConnection = () => refreshStatus(true);

  const saveAppearanceField = (field, value) => {
    const next = { ...appearance, [field]: value };
    setAppearance(next);
    if (field === "theme") setMode(value);
    if (field === "language") document.documentElement.lang = value;
    applyAdminAppearance(next);
  };

  const resetAppearance = async () => {
    if (!window.confirm("Restore default appearance and save it to your administrator account?")) return;
    const defaults = {
      ...DEFAULT_ADMIN_APPEARANCE,
      theme: "light",
      language: "en",
    };
    setAppearance(defaults);
    setMode("light");
    document.documentElement.lang = "en";
    applyAdminAppearance(defaults);
    await persistAppearance(defaults);
  };

  const filteredUsers = useMemo(() => {
    const needle = userSearch.trim().toLowerCase();
    return needle
      ? users.filter((item) => `${item.name} ${item.email} ${item.role}`.toLowerCase().includes(needle))
      : users;
  }, [userSearch, users]);
  const visibleUsers = filteredUsers.slice(userPage * 10, userPage * 10 + 10);
  const filteredAuditLogs = useMemo(() => {
    const needle = auditSearch.trim().toLowerCase();
    return needle
      ? auditLogs.filter((item) =>
          `${item.administrator} ${item.email} ${item.action} ${item.details}`.toLowerCase().includes(needle),
        )
      : auditLogs;
  }, [auditLogs, auditSearch]);

  const selectSection = (section) => {
    setActiveSection(section);
    setSearch("");
  };

  const sharedProps = {
    status,
    statusLoading,
    refreshStatus,
    general,
    setGeneral,
    cortex,
    setCortex,
    saving,
  };

  return (
    <Box className="admin-shell settings-shell" data-theme={dark ? "dark" : "light"}>
      <Sidebar />
      <Topbar title="Settings" />
      <Box component="main" className="settings-main">
        <Toolbar sx={{ minHeight: "64px !important" }} />
        <div className="settings-content">
          <header
            className="settings-hero"
            style={{ "--settings-hero-image": `url("${WAYANAD_HERO_IMAGE}")` }}
          >
            <Breadcrumbs separator={<ArrowForwardIos />} aria-label="Breadcrumb" className="settings-breadcrumb">
              <Link to="/">System</Link>
              <Typography color="inherit">Settings</Typography>
            </Breadcrumbs>
            <div className="settings-hero__row">
              <div>
                <Typography component="h1">Settings</Typography>
                <Typography component="p">
                  Configure {general.applicationName || "Smart Wayanad Cortex"} system preferences and service connections.
                </Typography>
              </div>
              <div className="settings-operational-status" aria-live="polite">
                {status ? (
                  <>
                    <StateChip connected={Boolean(status.database?.connected)} label={status.database?.connected ? "Database online" : "Database unavailable"} />
                    <StateChip connected={Boolean(status.ollama?.connected)} label={status.ollama?.connected ? "Ollama online" : "Ollama offline"} />
                  </>
                ) : (
                  <Chip size="small" label={statusLoading ? "Checking system" : "Status unavailable"} />
                )}
              </div>
            </div>
          </header>

          {(generalDirty || cortexDirty || notificationsDirty || appearanceDirty) && (
            <Alert severity="warning" className="settings-unsaved">
              You have unsaved changes in {[
                generalDirty && "General",
                cortexDirty && "Cortex AI",
                notificationsDirty && "Notifications",
                appearanceDirty && "Appearance",
              ].filter(Boolean).join(", ")} settings.
            </Alert>
          )}

          {pageError && (
            <Alert
              severity="error"
              className="settings-load-error"
              action={<Button color="inherit" size="small" onClick={loadSettings}>Retry</Button>}
            >
              {pageError}
            </Alert>
          )}

          <div className="settings-mobile-heading">
            <div>
              <Typography component="h2">{currentSection.title}</Typography>
              <Typography component="p">{currentSection.description}</Typography>
            </div>
            {isMobile && <Chip size="small" label={dark ? "Dark mode" : "Light mode"} />}
          </div>

          <div className="settings-workspace">
            <SettingsNavigation
              active={activeSection}
              sections={filteredSections}
              onSelect={selectSection}
              search={search}
              setSearch={setSearch}
            />
            <div className="settings-workspace__content" aria-live="polite">
              {loading ? (
                <SettingsSkeleton />
              ) : pageError ? (
                <Paper className="settings-panel" elevation={0}>
                  <Alert severity="error">{pageError}</Alert>
                  <Button sx={{ mt: 2 }} variant="outlined" onClick={loadSettings} startIcon={<Refresh />}>Retry settings request</Button>
                </Paper>
              ) : (
                <>
                  {activeSection === "general" && (
                    <GeneralSection
                      {...sharedProps}
                      dirty={generalDirty}
                      onSave={saveGeneral}
                      onReset={restoreGeneral}
                    />
                  )}
                  {activeSection === "users" && (
                    <UsersSection
                      users={visibleUsers}
                      count={filteredUsers.length}
                      loading={usersLoading}
                      error={usersError}
                      search={userSearch}
                      onSearch={(value) => { setUserSearch(value); setUserPage(0); }}
                      page={userPage}
                      onPageChange={setUserPage}
                    />
                  )}
                  {activeSection === "notifications" && (
                    <NotificationsSection
                      notifications={notifications}
                      setNotifications={setNotifications}
                      saving={saving === "notifications"}
                      dirty={notificationsDirty}
                      onSave={saveNotifications}
                    />
                  )}
                  {activeSection === "cortex" && (
                    <CortexSection
                      {...sharedProps}
                      dirty={cortexDirty}
                      onSave={saveCortex}
                      onTest={testCortexConnection}
                    />
                  )}
                  {activeSection === "civic" && (
                    <CivicServicesSection />
                  )}
                  {activeSection === "data" && <DataSection status={status} onRefresh={() => refreshStatus(true)} loading={statusLoading} />}
                  {activeSection === "integrations" && <IntegrationsSection status={status} onTest={() => refreshStatus(true)} loading={statusLoading} />}
                  {activeSection === "appearance" && (
                    <AppearanceSection
                      appearance={appearance}
                      saving={saving === "appearance"}
                      dirty={appearanceDirty}
                      onChange={saveAppearanceField}
                      onSave={() => persistAppearance(appearance)}
                      onReset={resetAppearance}
                    />
                  )}
                  {activeSection === "security" && <SecuritySection />}
                  {activeSection === "audit" && (
                    <AuditSection
                      logs={filteredAuditLogs}
                      loading={auditLoading}
                      error={auditError}
                      search={auditSearch}
                      onSearch={setAuditSearch}
                      general={general}
                    />
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </Box>
    </Box>
  );
}

function GeneralSection({ general, setGeneral, saving, dirty, onSave, onReset, status }) {
  const update = (field) => (event) => setGeneral((current) => ({ ...current, [field]: event.target.value }));
  return (
    <Paper className="settings-panel" elevation={0}>
      <SectionTitle
        title="General settings"
        description="District and application information shared across the administrative system."
        action={dirty && <Chip size="small" color="warning" label="Unsaved" />}
      />
      <form onSubmit={onSave}>
        <div className="settings-form-section">
          <Typography component="h3">District information</Typography>
          <div className="settings-form-grid">
            <TextField label="Application name" value={general.applicationName} onChange={update("applicationName")} required inputProps={{ maxLength: 80 }} />
            <TextField label="District name" value={general.districtName} onChange={update("districtName")} required inputProps={{ maxLength: 80 }} />
            <TextField label="State" value={general.state} onChange={update("state")} required inputProps={{ maxLength: 80 }} />
            <TextField label="Administrative contact email" type="email" value={general.contactEmail} onChange={update("contactEmail")} inputProps={{ maxLength: 254 }} />
            <TextField label="Administrative contact phone" value={general.contactPhone} onChange={update("contactPhone")} inputProps={{ maxLength: 32 }} />
            <TextField label="District office address" value={general.officeAddress} onChange={update("officeAddress")} multiline minRows={2} inputProps={{ maxLength: 300 }} />
            <TextField className="settings-field--wide" label="Application description" value={general.description} onChange={update("description")} multiline minRows={2} inputProps={{ maxLength: 500 }} />
          </div>
        </div>
        <Divider />
        <div className="settings-form-section">
          <Typography component="h3">System defaults</Typography>
          <div className="settings-form-grid">
            <TextField select label="Default language" value={general.language} onChange={update("language")}>
              <MenuItem value="en">English</MenuItem>
              <MenuItem value="ml">Malayalam</MenuItem>
            </TextField>
            <TextField select label="Time zone" value={general.timeZone} onChange={update("timeZone")}>
              {["Asia/Kolkata", "UTC", "Europe/London", "America/New_York"].map((zone) => <MenuItem key={zone} value={zone}>{zone}</MenuItem>)}
            </TextField>
            <TextField select label="Date format" value={general.dateFormat} onChange={update("dateFormat")}>
              {["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"].map((format) => <MenuItem key={format} value={format}>{format}</MenuItem>)}
            </TextField>
            <TextField select label="Time format" value={general.timeFormat} onChange={update("timeFormat")}>
              <MenuItem value="24h">24-hour</MenuItem>
              <MenuItem value="12h">12-hour</MenuItem>
            </TextField>
            <TextField select label="Default dashboard landing page" value={general.defaultLandingPage} onChange={update("defaultLandingPage")}>
              {[
                ["/", "Overview"],
                ["/alerts", "Emergency & Safety"],
                ["/bus", "Civic Transport"],
                ["/climate", "Climate"],
                ["/community", "Community Services"],
                ["/cortex", "District Map"],
                ["/cortex-studio", "Cortex AI Studio"],
                ["/analytics", "Analytics"],
                ["/settings", "Settings"],
              ].map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
            </TextField>
          </div>
          <Typography className="settings-inline-note">
            Time zone and formatting are used for settings audit timestamps. Dashboard language translation is not yet available for every page.
          </Typography>
        </div>
        <Divider />
        <div className="settings-form-section">
          <Typography component="h3">Feature controls</Typography>
          <Alert severity="info" icon={<InfoOutlined />}>
            System-wide service toggles are not exposed because they are not enforced consistently across the APIs. Emergency and SOS intake remain independent and cannot be disabled here.
          </Alert>
          <div className="settings-feature-status-grid">
            {[
              ["Cortex AI Assistant", "Configurable in Cortex AI"],
              ["RAG Knowledge Base", "Configurable in Cortex AI"],
              ["AI Vision", "Configurable in Cortex AI"],
              ["Transport, healthcare, climate and community", "Managed by their service modules"],
              ["Waste Management and Lost & Found", "Managed by their service modules"],
            ].map(([label, note]) => (
              <div className="settings-feature-status" key={label}>
                <InfoOutlined />
                <span><strong>{label}</strong><small>{note}</small></span>
              </div>
            ))}
          </div>
        </div>
        <div className="settings-form-actions">
          <Button type="button" variant="text" startIcon={<RestartAlt />} onClick={onReset} disabled={saving === "general"}>Reset to defaults</Button>
          <Button type="submit" variant="contained" startIcon={saving === "general" ? <CircularProgress size={18} color="inherit" /> : <Save />} disabled={!dirty || saving === "general"}>Save changes</Button>
        </div>
      </form>
      <div className="settings-last-updated">
        <AccessTime fontSize="small" /> System status: {status?.database?.connected ? "MongoDB connected" : "MongoDB unavailable"}
      </div>
    </Paper>
  );
}

function UsersSection({ users, count, loading, error, search, onSearch, page, onPageChange }) {
  return (
    <Paper className="settings-panel" elevation={0}>
      <SectionTitle
        title="Users & roles"
        description="Administrator accounts currently stored in the system. Passwords and credentials are never included."
        action={<Tooltip title="Account creation and role changes are not supported by the current authorization model."><span><Button disabled startIcon={<ManageAccounts />}>Add administrator</Button></span></Tooltip>}
      />
      <Alert severity="warning" className="settings-section-alert">
        Accounts currently share the same administrator authorization. Role assignment, activation controls and permission editing are unavailable; no privilege-changing controls are exposed here.
      </Alert>
      <TextField
        value={search}
        onChange={(event) => onSearch(event.target.value)}
        label="Search administrators"
        placeholder="Name, email or role"
        size="small"
        className="settings-table-search"
        inputProps={{ "aria-label": "Search administrator accounts" }}
      />
      {error && <Alert severity="error" className="settings-section-alert">{error}</Alert>}
      {loading ? <LinearProgress /> : (
        <TableContainer className="settings-table-container">
          <Table size="small" aria-label="Administrator directory">
            <TableHead>
              <TableRow>
                <TableCell>Administrator</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Created</TableCell>
                <TableCell>Last login</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {users.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <Stack direction="row" spacing={1.25} alignItems="center">
                      <Avatar className="settings-user-avatar">{(item.name || "A").slice(0, 1).toUpperCase()}</Avatar>
                      <span><strong>{item.name}</strong><small className="settings-table-subtext">{item.email}</small></span>
                    </Stack>
                  </TableCell>
                  <TableCell><Chip size="small" label={item.role} /></TableCell>
                  <TableCell>{dateTime(item.createdAt)}</TableCell>
                  <TableCell>{dateTime(item.lastLoginAt)}</TableCell>
                </TableRow>
              ))}
              {!users.length && (
                <TableRow><TableCell colSpan={4} align="center">No administrator records found.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <TablePagination
        component="div"
        count={count}
        page={page}
        onPageChange={(_event, nextPage) => onPageChange(nextPage)}
        rowsPerPage={10}
        rowsPerPageOptions={[10]}
      />
    </Paper>
  );
}

function NotificationsSection({ notifications, setNotifications, saving, dirty, onSave }) {
  const update = (key) => (_event, checked) => setNotifications((current) => ({ ...current, [key]: checked }));
  return (
    <Paper className="settings-panel" elevation={0}>
      <SectionTitle
        title="Notifications & alerts"
        description="Saved per-administrator preferences supported by the existing account API."
        action={<Button variant="contained" onClick={onSave} disabled={saving || !dirty} startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <Save />}>Save preferences</Button>}
      />
      <Alert severity="info" className="settings-section-alert">
        These choices persist on your administrator account. The application does not currently have a notification delivery adapter, so saving preferences does not send, mute or suppress emergency alerts. SOS intake and critical emergency handling remain unchanged.
      </Alert>
      <div className="settings-notification-list">
        {NOTIFICATION_FIELDS.map(([key, title, description]) => (
          <div className="settings-notification-row" key={key}>
            <div><strong>{title}</strong><small>{description}</small></div>
            <FormControlLabel
              control={<Switch checked={Boolean(notifications[key])} onChange={update(key)} inputProps={{ "aria-label": `${title} preference` }} />}
              label={notifications[key] ? "On" : "Off"}
            />
          </div>
        ))}
      </div>
      <div className="settings-unavailable-grid">
        {[
          ["Email notifications", <Language key="icon" />, "No outbound email provider is wired to this dashboard."],
          ["Push and SMS", <SmsOutlined key="icon" />, "Firebase push and SMS providers are not implemented."],
          ["Priority and sound", <NotificationsActive key="icon" />, "Priority routing and notification sounds are not supported."],
        ].map(([title, icon, description]) => <UnavailableCard key={title} title={title} icon={icon} description={description} />)}
      </div>
    </Paper>
  );
}

function CortexSection({ cortex, setCortex, status, statusLoading, onTest, saving, dirty, onSave }) {
  const models = status?.ollama?.models || [];
  const update = (field) => (event) => {
    const value = event.target.type === "checkbox"
      ? event.target.checked
      : event.target.type === "number"
        ? Number(event.target.value)
        : event.target.value;
    setCortex((current) => ({ ...current, [field]: value }));
  };
  const modelOptions = (current) => [...new Set([current, ...models].filter(Boolean))];
  return (
    <Paper className="settings-panel" elevation={0}>
      <SectionTitle
        title="Cortex AI"
        description="Configuration is persisted in MongoDB and applied to the running Ollama and retrieval workflows."
        action={<StateChip connected={Boolean(status?.ollama?.connected)} label={status?.ollama?.connected ? "Connected" : "Offline"} />}
      />
      <div className="settings-section-actions">
        <Button variant="outlined" startIcon={statusLoading ? <CircularProgress size={16} /> : <Refresh />} onClick={onTest} disabled={statusLoading}>Test AI connection</Button>
        <Button variant="contained" startIcon={saving === "cortex" ? <CircularProgress size={18} color="inherit" /> : <Save />} onClick={onSave} disabled={!dirty || saving === "cortex"}>Save Cortex settings</Button>
      </div>
      {status?.ollama?.connected ? (
        <Alert severity="success" className="settings-section-alert">
          Ollama responded in {status.ollama.latencyMs} ms. Installed models: {models.length ? models.join(", ") : "none reported"}.
        </Alert>
      ) : (
        <Alert severity="warning" className="settings-section-alert">
          Ollama is not reachable from the backend. Model selection requires a successful Ollama check; numerical settings can still be saved.
        </Alert>
      )}
      <div className="settings-form-section">
        <Typography component="h3">LLM configuration</Typography>
        <FormControlLabel
          control={<Switch checked={cortex.enabled} onChange={update("enabled")} />}
          label="Enable Cortex language model responses"
        />
        <div className="settings-form-grid">
          <TextField select label="Installed default model" value={cortex.model} onChange={update("model")} disabled={!models.length}>
            {modelOptions(cortex.model).map((model) => <MenuItem value={model} key={model}>{model}</MenuItem>)}
          </TextField>
          <TextField type="number" label="Temperature" value={cortex.temperature} onChange={update("temperature")} inputProps={{ min: 0, max: 1, step: 0.05 }} />
          <TextField type="number" label="Maximum output tokens" value={cortex.maxTokens} onChange={update("maxTokens")} inputProps={{ min: 64, max: 2048, step: 1 }} />
          <TextField type="number" label="Context window" value={cortex.contextWindow} onChange={update("contextWindow")} inputProps={{ min: 512, max: 16384, step: 256 }} />
          <TextField type="number" label="Request timeout (ms)" value={cortex.timeoutMs} onChange={update("timeoutMs")} inputProps={{ min: 3000, max: 90000, step: 1000 }} />
        </div>
        <Typography className="settings-inline-note">Streaming is not supported by the current JSON response APIs and therefore cannot be enabled here.</Typography>
      </div>
      <Divider />
      <div className="settings-form-section">
        <Typography component="h3">Retrieval and knowledge</Typography>
        <FormControlLabel control={<Switch checked={cortex.retrievalEnabled} onChange={update("retrievalEnabled")} />} label="Enable evidence-based knowledge retrieval" />
        <div className="settings-form-grid">
          <TextField select label="Embedding model" value={cortex.embeddingModel} onChange={update("embeddingModel")}>
            <MenuItem value="">Lexical fallback (no embedding model)</MenuItem>
            {modelOptions(cortex.embeddingModel).filter(Boolean).map((model) => <MenuItem value={model} key={model}>{model}</MenuItem>)}
          </TextField>
          <TextField type="number" label="Retrieval result limit" value={cortex.retrievalLimit} onChange={update("retrievalLimit")} inputProps={{ min: 1, max: 10, step: 1 }} />
          <TextField type="number" label="Similarity threshold" value={cortex.similarityThreshold} onChange={update("similarityThreshold")} inputProps={{ min: 0, max: 1, step: 0.05 }} />
          <TextField type="number" label="Document chunk size" value={cortex.chunkSize} onChange={update("chunkSize")} inputProps={{ min: 250, max: 5000, step: 50 }} />
          <TextField type="number" label="Chunk overlap" value={cortex.chunkOverlap} onChange={update("chunkOverlap")} inputProps={{ min: 0, max: 1000, step: 10 }} />
        </div>
        <Typography className="settings-inline-note">Source validation and citations remain mandatory. Disabling retrieval returns a safe “cannot verify” response rather than sending an unsupported prompt to the model.</Typography>
      </div>
      <Divider />
      <div className="settings-form-section">
        <Typography component="h3">Vision configuration</Typography>
        <FormControlLabel control={<Switch checked={cortex.visionEnabled} onChange={update("visionEnabled")} />} label="Enable AI image analysis for civic reports" />
        <div className="settings-form-grid">
          <TextField select label="Installed vision model" value={cortex.visionModel} onChange={update("visionModel")} disabled={!models.length}>
            {modelOptions(cortex.visionModel).map((model) => <MenuItem value={model} key={model}>{model}</MenuItem>)}
          </TextField>
          <TextField type="number" label="Maximum image size (MB)" value={cortex.maxImageMb} onChange={update("maxImageMb")} inputProps={{ min: 1, max: 4, step: 1 }} />
        </div>
      </div>
      <Alert severity="warning" icon={<Security />}>
        Emergency rules, evidence validation and human-review requirements are enforced by the backend and cannot be disabled from Settings. AI analysis never dispatches emergency services.
      </Alert>
      <Typography className="settings-inline-note">
        Vision execution testing, streaming, feedback collection and conversation-retention controls are not exposed because those workflows are not implemented.
      </Typography>
    </Paper>
  );
}

function CivicServicesSection() {
  return (
    <Paper className="settings-panel" elevation={0}>
      <SectionTitle
        title="Civic services"
        description="Open existing service modules. Service-specific health probes are not exposed by the current APIs."
      />
      <div className="settings-service-grid">
        {CIVIC_SERVICES.map((service) => {
          return (
            <Card className="settings-service-card" key={service.id} elevation={0}>
              <CardContent>
                <div className="settings-service-card__top">
                  <span className="settings-service-icon">{service.icon}</span>
                  <Chip size="small" variant="outlined" icon={<InfoOutlined />} label="Health check unavailable" />
                </div>
                <Typography component="h3">{service.title}</Typography>
                <Typography component="p">{service.description}</Typography>
                <Button component={Link} to={service.to} size="small">Open service</Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <Alert severity="info" className="settings-section-alert">No private service records are fetched to estimate health. Add a dedicated, aggregate health endpoint before reporting individual civic module status.</Alert>
    </Paper>
  );
}

function DataSection({ status, loading, onRefresh }) {
  const database = status?.database;
  return (
    <Paper className="settings-panel" elevation={0}>
      <SectionTitle
        title="Data & backup"
        description="Database health and aggregate statistics from the authenticated backend."
        action={<Button variant="outlined" startIcon={loading ? <CircularProgress size={16} /> : <Refresh />} onClick={onRefresh} disabled={loading}>Refresh status</Button>}
      />
      <div className="settings-stat-grid">
        <StatusStat title="MongoDB connection" value={database?.connected ? "Connected" : database ? "Unavailable" : "Checking"} icon={<Storage />} connected={Boolean(database?.connected)} />
        <StatusStat title="Collections" value={database?.collectionCount ?? "Unavailable"} icon={<DashboardOutlined />} />
        <StatusStat title="Documents" value={database?.documentCount ?? "Unavailable"} icon={<Groups />} />
        <StatusStat title="Data size" value={formatBytes(database?.dataSizeBytes)} icon={<CloudDone />} />
      </div>
      <div className="settings-form-section">
        <Typography component="h3">Collections reported by MongoDB</Typography>
        {database?.collections?.length ? (
          <div className="settings-chip-list">{database.collections.map((name) => <Chip key={name} size="small" label={name} />)}</div>
        ) : <Typography className="settings-inline-note">{database?.connected ? "No collection names were returned." : "Collection details are unavailable while the database is disconnected."}</Typography>}
      </div>
      <Alert severity="warning" className="settings-section-alert">
        Automated backups, restore, scheduling, exports and retention controls are not implemented by this backend. No destructive or unsupported backup buttons are provided.
      </Alert>
      <div className="settings-unavailable-grid">
        <UnavailableCard title="Manual backup" icon={<Storage />} description="Not supported by the current backend." />
        <UnavailableCard title="Scheduled backup" icon={<AccessTime />} description="No scheduler or backup storage is configured." />
        <UnavailableCard title="Export and restore" icon={<RestartAlt />} description="Export permissions and restore workflows are not implemented." />
      </div>
    </Paper>
  );
}

function IntegrationsSection({ status, loading, onTest }) {
  const integrations = [
    { title: "MongoDB", icon: <Storage />, status: status?.database?.connected ? "Connected" : "Unavailable", connected: Boolean(status?.database?.connected), detail: "Live connection and aggregate statistics are checked by the backend.", test: true },
    { title: "Ollama", icon: <Psychology />, status: status?.ollama?.connected ? "Connected" : "Unavailable", connected: Boolean(status?.ollama?.connected), detail: status?.ollama?.connected ? `${status.ollama.models.length} models detected · ${status.ollama.latencyMs} ms` : "Backend could not reach the configured Ollama service.", test: true },
    { title: "Socket.IO", icon: <Hub />, status: status?.socketIo?.available ? "Server attached" : "Unavailable", connected: Boolean(status?.socketIo?.available), detail: "Reports server attachment, not the number of active client connections." },
    { title: "Email service", icon: <Language />, status: status?.services?.email?.configured ? "Configured only" : "Not configured", connected: null, detail: "Credentials are never returned; SMTP connectivity is not currently tested." },
    { title: "Firebase push", icon: <CloudDone />, status: status?.services?.firebase?.configured ? "Configured only" : "Not configured", connected: null, detail: "A configured flag is shown only; no push delivery or connection test is implemented." },
    { title: "SMS provider", icon: <SmsOutlined />, status: status?.services?.sms?.configured ? "Configured only" : "Not configured", connected: null, detail: "A configured flag is shown only; no SMS delivery or connection test is implemented." },
    { title: "Weather API", icon: <WbCloudy />, status: status?.services?.weather?.configured ? "Configured only" : "Not configured", connected: null, detail: "Credentials are kept server-side; provider health is not exposed as a test." },
    { title: "Maps & geolocation", icon: <MapOutlined />, status: "Health check unavailable", connected: null, detail: "The existing location service does not provide a provider connection-health endpoint." },
  ];
  return (
    <Paper className="settings-panel" elevation={0}>
      <SectionTitle
        title="Integrations"
        description="Connection results are sourced from server-side checks. No API keys, URLs with credentials or secrets are sent to the browser."
        action={<Button variant="outlined" startIcon={loading ? <CircularProgress size={16} /> : <Refresh />} onClick={onTest} disabled={loading}>Test connections</Button>}
      />
      <div className="settings-integration-grid">
        {integrations.map((integration) => (
          <Card className="settings-integration-card" key={integration.title} elevation={0}>
            <CardContent>
              <div className="settings-integration-card__top">
                <span className="settings-service-icon">{integration.icon}</span>
                <StateChip connected={integration.connected} label={integration.status} />
              </div>
              <Typography component="h3">{integration.title}</Typography>
              <Typography component="p">{integration.detail}</Typography>
              {integration.test && <Button size="small" onClick={onTest} disabled={loading}>Test connection</Button>}
            </CardContent>
          </Card>
        ))}
      </div>
      <Alert severity="info" className="settings-section-alert">Service URLs and credentials are configured only by the server environment. User-provided destinations are not accepted.</Alert>
    </Paper>
  );
}

function AppearanceSection({ appearance, saving, dirty, onChange, onSave, onReset }) {
  return (
    <Paper className="settings-panel" elevation={0}>
      <SectionTitle
        title="Appearance"
        description="These preferences are saved to your authenticated administrator account and applied immediately."
        action={<Stack direction="row" spacing={1} alignItems="center">{dirty && <Chip size="small" color="warning" label="Unsaved" />}<Button variant="outlined" startIcon={<RestartAlt />} onClick={onReset} disabled={saving}>Restore defaults</Button></Stack>}
      />
      <div className="settings-theme-preview" data-theme-preview={appearance.theme}>
        <div className="settings-theme-preview__bar"><span /><span /><span /></div>
        <div className="settings-theme-preview__body">
          <div className="settings-theme-preview__side" />
          <div className="settings-theme-preview__main"><span /><span /><span /></div>
        </div>
        <strong>{appearance.theme === "dark" ? "Dark preview" : appearance.theme === "system" ? "System theme preview" : "Light preview"}</strong>
      </div>
      <div className="settings-form-grid settings-form-grid--appearance">
        <TextField select label="Color theme" value={appearance.theme} onChange={(event) => onChange("theme", event.target.value)}>
          <MenuItem value="light">Light</MenuItem>
          <MenuItem value="dark">Dark</MenuItem>
          <MenuItem value="system">System default</MenuItem>
        </TextField>
        <TextField select label="Language preference" value={appearance.language} onChange={(event) => onChange("language", event.target.value)}>
          <MenuItem value="en">English</MenuItem>
          <MenuItem value="ml">Malayalam</MenuItem>
        </TextField>
        <TextField select label="Sidebar layout" value={appearance.sidebarMode} onChange={(event) => onChange("sidebarMode", event.target.value)}>
          <MenuItem value="auto">Responsive / automatic</MenuItem>
          <MenuItem value="expanded">Expanded</MenuItem>
          <MenuItem value="compact">Compact</MenuItem>
        </TextField>
        <TextField select label="Font size" value={appearance.fontSize} onChange={(event) => onChange("fontSize", event.target.value)}>
          <MenuItem value="small">Small</MenuItem>
          <MenuItem value="medium">Default</MenuItem>
          <MenuItem value="large">Large</MenuItem>
        </TextField>
        <TextField select label="Card density" value={appearance.cardDensity} onChange={(event) => onChange("cardDensity", event.target.value)}>
          <MenuItem value="comfortable">Comfortable</MenuItem>
          <MenuItem value="compact">Compact</MenuItem>
        </TextField>
      </div>
      <FormControlLabel
        control={<Switch checked={appearance.reducedMotion} onChange={(event) => onChange("reducedMotion", event.target.checked)} />}
        label="Reduce animations and motion"
      />
      <Alert severity="info" className="settings-section-alert">Theme, sidebar, font size, density and reduced motion apply across the admin dashboard. The language preference is persisted and sets the document locale; untranslated screens remain in English.</Alert>
      <div className="settings-form-actions">
        <Button variant="contained" onClick={onSave} disabled={saving || !dirty} startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <Save />}>Save appearance</Button>
      </div>
    </Paper>
  );
}

function SecuritySection() {
  const safeguards = [
    ["Admin password policy", "10+ characters with uppercase, lowercase and number; bcrypt hashing."],
    ["Administrator token", "JWT expires after 12 hours; password change invalidates older token versions."],
    ["Role enforcement", "Current backend supports administrator-only access, not granular roles."],
    ["Audit records", "Administrator actions are stored server-side and are read-only through this page."],
  ];
  const unavailable = [
    ["Two-factor authentication", "No secure 2FA enrollment and verification flow exists."],
    ["Login attempt limits", "No rate limiter or account lockout policy is configured."],
    ["Session management", "Token inventory and remote session revocation are not available."],
    ["Retention policy", "No data-retention scheduler or deletion workflow is implemented."],
  ];
  return (
    <Paper className="settings-panel" elevation={0}>
      <SectionTitle title="Security & privacy" description="Current backend protections and capabilities. Unsupported controls are not presented as configurable." />
      <div className="settings-security-list">
        {safeguards.map(([title, description]) => (
          <div className="settings-security-row" key={title}>
            <CheckCircleOutline color="success" />
            <div><strong>{title}</strong><small>{description}</small></div>
            <Chip size="small" color="success" label="Enforced" />
          </div>
        ))}
      </div>
      <Divider />
      <Typography component="h3" className="settings-subheading">Unavailable security controls</Typography>
      <div className="settings-unavailable-grid">
        {unavailable.map(([title, description]) => <UnavailableCard key={title} title={title} icon={<Security />} description={description} />)}
      </div>
      <Alert severity="info" className="settings-section-alert">
        To change your password, use the Security tab on your Profile page. Security policy changes require a dedicated reauthentication and enforcement workflow before they can be exposed here.
      </Alert>
    </Paper>
  );
}

function AuditSection({ logs, loading, error, search, onSearch, general }) {
  return (
    <Paper className="settings-panel" elevation={0}>
      <SectionTitle title="Audit logs" description="Immutable administrator activity records currently available from the MongoDB audit collection." />
      <TextField
        value={search}
        onChange={(event) => onSearch(event.target.value)}
        label="Search audit records"
        placeholder="Administrator, action or detail"
        size="small"
        className="settings-table-search"
        inputProps={{ "aria-label": "Search audit records" }}
      />
      {error && <Alert severity="error" className="settings-section-alert">{error}</Alert>}
      {loading ? <LinearProgress /> : (
        <TableContainer className="settings-table-container">
          <Table size="small" aria-label="Administrator audit logs">
            <TableHead>
              <TableRow>
                <TableCell>Timestamp</TableCell>
                <TableCell>Administrator</TableCell>
                <TableCell>Action</TableCell>
                <TableCell>Result</TableCell>
                <TableCell>Details</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {logs.map((log) => (
                <TableRow key={log.id}>
                  <TableCell>{dateTime(log.at, general)}</TableCell>
                  <TableCell><strong>{log.administrator}</strong><small className="settings-table-subtext">{log.email}</small></TableCell>
                  <TableCell><Chip size="small" variant="outlined" label={log.action.replace(/_/g, " ")} /></TableCell>
                  <TableCell><Chip size="small" color="success" label={log.result} /></TableCell>
                  <TableCell>{log.details || "—"}</TableCell>
                </TableRow>
              ))}
              {!logs.length && (
                <TableRow><TableCell colSpan={5} align="center">No audit records match this search.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <Typography className="settings-inline-note">The audit API only returns a bounded, read-only set of recent successful actions. Historical actions without attribution cannot be reconstructed.</Typography>
    </Paper>
  );
}

function StatusStat({ title, value, icon, connected }) {
  return (
    <Card className="settings-stat-card" elevation={0}>
      <CardContent>
        <span className="settings-stat-card__icon">{icon}</span>
        <Typography component="span">{title}</Typography>
        <strong>{value}</strong>
        {connected !== undefined && <StateChip connected={connected} label={connected ? "Online" : "Offline"} />}
      </CardContent>
    </Card>
  );
}

function UnavailableCard({ title, icon, description }) {
  return (
    <Card className="settings-unavailable-card" elevation={0}>
      <CardContent>
        <span className="settings-service-icon">{icon}</span>
        <Typography component="h3">{title}</Typography>
        <Typography component="p">{description}</Typography>
        <Chip size="small" variant="outlined" icon={<CloudOff />} label="Unavailable" />
      </CardContent>
    </Card>
  );
}
