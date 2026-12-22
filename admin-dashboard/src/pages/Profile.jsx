import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  AdminPanelSettings,
  Apartment,
  ArrowForwardIos,
  CameraAlt,
  CheckCircleOutline,
  CloudUpload,
  Description,
  EventNote,
  Key,
  Language,
  LockReset,
  LocationOn,
  MailOutline,
  NotificationsActive,
  PersonOutline,
  Security,
  SettingsBrightness,
  ShieldOutlined,
  SmsOutlined,
  Timeline,
  Visibility,
} from "@mui/icons-material";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  FormControlLabel,
  FormGroup,
  IconButton,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Toolbar,
  Typography,
} from "@mui/material";
import {
  BarChart,
  DarkMode,
  LightMode,
} from "@mui/icons-material";
import { toast } from "react-toastify";
import { Link } from "react-router-dom";
import Sidebar from "../layout/Sidebar.jsx";
import Topbar from "../layout/Topbar.jsx";
import { AuthContext } from "../context/AuthContext.jsx";
import ThemeContext from "../context/ThemeContext.jsx";
import { WAYANAD_HERO_IMAGE } from "../constants/branding.js";
import {
  changeAdminPassword,
  fetchAdminProfile,
  getAdminAssetUrl,
  updateAdminPreferences,
  updateAdminProfile,
  uploadAdminPhoto,
} from "../services/profileService.js";
import "../styles/profile.css";

const EMPTY_DASHBOARD_PREFERENCES = {
  showStatistics: true,
  showMap: true,
  showRecentEmergencies: true,
  showActivity: true,
  showSystemHealth: true,
  showQuickActions: true,
};

const EMPTY_NOTIFICATIONS = {
  emergencySos: true,
  publicAlerts: true,
  civicReports: true,
  aiReviews: true,
  systemHealth: true,
  email: false,
};

const LANDING_PAGES = [
  { value: "/", label: "Overview" },
  { value: "/alerts", label: "Emergency & Safety" },
  { value: "/bus", label: "Civic Transport" },
  { value: "/climate", label: "Climate" },
  { value: "/community", label: "Community Services" },
  { value: "/cortex", label: "District Map" },
  { value: "/cortex-studio", label: "Cortex AI Studio" },
  { value: "/analytics", label: "Analytics" },
  { value: "/settings", label: "Settings" },
];

const NOTIFICATION_OPTIONS = [
  ["emergencySos", "Emergency SOS notifications", "Urgent citizen reports and SOS events"],
  ["publicAlerts", "Public alert notifications", "Updates when a public alert is published"],
  ["civicReports", "Civic report notifications", "New and updated civic service reports"],
  ["aiReviews", "AI review notifications", "Cortex review and verification updates"],
  ["systemHealth", "System health notifications", "Service availability and health changes"],
  ["email", "Email notifications", "Receive supported account notifications by email"],
];

const DASHBOARD_OPTIONS = [
  ["showStatistics", "District statistics"],
  ["showMap", "District intelligence map"],
  ["showRecentEmergencies", "Recent emergencies"],
  ["showActivity", "District activity chart"],
  ["showSystemHealth", "AI system health"],
  ["showQuickActions", "Quick actions"],
];

const INITIAL_PASSWORD = { currentPassword: "", newPassword: "", confirmPassword: "" };

function initials(name, email) {
  const source = (name || email || "").trim();
  if (!source) return "A";
  const words = source.includes("@") ? source.split("@")[0].split(/[._\s-]+/) : source.split(/\s+/);
  return words.slice(0, 2).map((word) => word[0]).join("").toUpperCase();
}

function profileForm(profile) {
  return {
    name: profile?.name || "",
    email: profile?.email || "",
    phone: profile?.phone || "",
    department: profile?.department || "",
    designation: profile?.designation || "",
    location: profile?.location || "",
  };
}

function dateLabel(value, locale) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not available"
    : date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

function relativeTime(value, locale) {
  if (!value) return "Time not available";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time not available";
  return date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

function passwordScore(password) {
  return [
    password.length >= 10,
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
}

function activityIcon(type) {
  if (type === "login") return <Security />;
  if (type === "profile_updated") return <PersonOutline />;
  if (type === "password_changed") return <LockReset />;
  if (type === "report_reviewed") return <CheckCircleOutline />;
  if (type === "public_alert_sent") return <NotificationsActive />;
  if (type === "knowledge_uploaded") return <CloudUpload />;
  return <Timeline />;
}

function MetricCard({ title, value, note, icon, tone, loading }) {
  return (
    <Card className={`profile-metric profile-metric--${tone}`} elevation={0}>
      <CardContent>
        <span className="profile-metric__icon">{icon}</span>
        <Typography className="profile-metric__value">
          {loading ? <Skeleton width={48} /> : value ?? "—"}
        </Typography>
        <Typography className="profile-metric__title">{title}</Typography>
        <Typography className="profile-metric__note">{note}</Typography>
      </CardContent>
    </Card>
  );
}

function SectionTitle({ title, description, action }) {
  return (
    <div className="profile-section-title">
      <div>
        <Typography component="h2">{title}</Typography>
        {description && <Typography component="p">{description}</Typography>}
      </div>
      {action}
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="profile-layout">
      <Paper className="profile-card profile-card--skeleton" elevation={0}>
        <Skeleton variant="circular" width={104} height={104} />
        <Skeleton width="65%" height={34} />
        <Skeleton width="45%" />
        <Skeleton width="85%" height={42} />
        <Skeleton width="85%" height={42} />
      </Paper>
      <Paper className="profile-panel profile-panel--skeleton" elevation={0}>
        <Skeleton width="55%" height={46} />
        <Skeleton width="100%" height={62} />
        <Skeleton width="100%" height={62} />
        <Skeleton width="100%" height={62} />
      </Paper>
    </div>
  );
}

function getProfileLoadError(error) {
  const response = error?.response;
  const backendMessage = response?.data?.message;
  if (typeof backendMessage === "string" && backendMessage.trim()) {
    return backendMessage;
  }
  if (response?.status === 401) {
    return "Your administrator session is invalid or expired. Please sign in again.";
  }
  if (response?.status === 403) {
    return "This account does not have administrator access.";
  }
  if (response?.status === 404) {
    return "The profile API route was not found. Restart or redeploy the backend to load the latest admin routes.";
  }
  if (!response) {
    return "Cannot connect to the administrator API. Check that the backend is running and the API URL is correct.";
  }
  return "Unable to load your profile. Please try again.";
}

export default function Profile() {
  const { user, updateUser, updateToken } = useContext(AuthContext);
  const { dark, setMode } = useContext(ThemeContext);
  const [profile, setProfile] = useState(null);
  const [summary, setSummary] = useState(null);
  const [activity, setActivity] = useState([]);
  const [form, setForm] = useState(profileForm(user));
  const [notifications, setNotifications] = useState(EMPTY_NOTIFICATIONS);
  const [preferences, setPreferences] = useState({
    theme: "light",
    language: "en",
    defaultLandingPage: "/",
    dashboard: EMPTY_DASHBOARD_PREFERENCES,
  });
  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [editing, setEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [password, setPassword] = useState(INITIAL_PASSWORD);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [photoPreview, setPhotoPreview] = useState("");
  const fileInput = useRef(null);
  const locale = preferences.language === "ml" ? "ml-IN" : "en-US";
  const cleanForm = useMemo(() => profileForm(profile), [profile]);
  const hasUnsavedProfile = JSON.stringify(form) !== JSON.stringify(cleanForm);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setPageError("");
    try {
      const data = await fetchAdminProfile();
      const nextProfile = data.profile;
      setProfile(nextProfile);
      setSummary(data.summary || null);
      setActivity(Array.isArray(data.activity) ? data.activity : []);
      setForm(profileForm(nextProfile));
      setNotifications({ ...EMPTY_NOTIFICATIONS, ...nextProfile.notifications });
      setPreferences({
        theme: nextProfile.preferences?.theme || "light",
        language: nextProfile.preferences?.language || "en",
        defaultLandingPage: nextProfile.preferences?.defaultLandingPage || "/",
        dashboard: {
          ...EMPTY_DASHBOARD_PREFERENCES,
          ...nextProfile.preferences?.dashboard,
        },
      });
      updateUser(nextProfile);
      if (nextProfile.preferences?.theme) setMode(nextProfile.preferences.theme);
    } catch (error) {
      setPageError(getProfileLoadError(error));
    } finally {
      setLoading(false);
    }
  }, [setMode, updateUser]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    document.documentElement.lang = preferences.language;
  }, [preferences.language]);

  useEffect(() => {
    if (!editing || !hasUnsavedProfile) return undefined;
    const warnBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [editing, hasUnsavedProfile]);

  useEffect(() => () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  const changeTab = (_event, nextTab) => {
    if (editing && hasUnsavedProfile && !window.confirm("Discard your unsaved personal information changes?")) return;
    if (editing && hasUnsavedProfile) setForm(cleanForm);
    setEditing(false);
    setTab(nextTab);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    if (form.name.trim().length < 2) {
      toast.error("Enter your full name (at least 2 characters).");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      toast.error("Enter a valid email address.");
      return;
    }
    try {
      setSavingProfile(true);
      const updated = await updateAdminProfile({
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
      });
      setProfile((current) => ({ ...current, ...updated }));
      setForm(profileForm(updated));
      updateUser(updated);
      setActivity((current) => [
        { type: "profile_updated", title: "Updated personal information", detail: "", at: new Date().toISOString() },
        ...current,
      ].slice(0, 12));
      setEditing(false);
      toast.success("Personal information saved.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to save personal information.");
    } finally {
      setSavingProfile(false);
    }
  };

  const cancelProfileEdit = () => {
    if (hasUnsavedProfile && !window.confirm("Discard your unsaved changes?")) return;
    setForm(cleanForm);
    setEditing(false);
  };

  const handlePhotoChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Choose a JPEG, PNG or WebP image.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      toast.error("Choose an image smaller than 3 MB.");
      return;
    }
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    setPhotoPreview(URL.createObjectURL(file));
    try {
      setUploadingPhoto(true);
      const updated = await uploadAdminPhoto(file);
      setProfile((current) => ({ ...current, ...updated }));
      updateUser(updated);
      setActivity((current) => [
        { type: "profile_updated", title: "Updated profile photo", detail: "", at: new Date().toISOString() },
        ...current,
      ].slice(0, 12));
      setPhotoPreview("");
      toast.success("Profile photo updated.");
    } catch (error) {
      setPhotoPreview("");
      toast.error(error.response?.data?.message || "Unable to upload the profile photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const saveNotifications = async () => {
    try {
      setSavingNotifications(true);
      const updated = await updateAdminPreferences({ notifications });
      setProfile((current) => ({ ...current, ...updated }));
      updateUser(updated);
      toast.success("Notification preferences saved.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to save notification preferences.");
    } finally {
      setSavingNotifications(false);
    }
  };

  const savePreferences = async () => {
    try {
      setSavingPreferences(true);
      const updated = await updateAdminPreferences({ preferences });
      setProfile((current) => ({ ...current, ...updated }));
      updateUser(updated);
      setMode(updated.preferences.theme);
      document.documentElement.lang = updated.preferences.language;
      toast.success("Preferences saved.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to save preferences.");
    } finally {
      setSavingPreferences(false);
    }
  };

  const savePassword = async (event) => {
    event.preventDefault();
    if (password.newPassword !== password.confirmPassword) {
      toast.error("The new passwords do not match.");
      return;
    }
    if (passwordScore(password.newPassword) < 4) {
      toast.error("Use at least 10 characters with uppercase, lowercase and a number.");
      return;
    }
    try {
      setSavingPassword(true);
      const result = await changeAdminPassword({
        currentPassword: password.currentPassword,
        newPassword: password.newPassword,
      });
      updateToken(result.token);
      setPassword(INITIAL_PASSWORD);
      setActivity((current) => [
        { type: "password_changed", title: "Changed account password", detail: "", at: new Date().toISOString() },
        ...current,
      ].slice(0, 12));
      toast.success("Password updated. Your other sign-in tokens have been revoked.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to change password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const activeProfile = profile || user || {};
  const photo = photoPreview || getAdminAssetUrl(activeProfile.profilePhoto);
  const accountInitials = initials(activeProfile.name, activeProfile.email);
  const score = passwordScore(password.newPassword);
  const scoreLabel = ["", "Very weak", "Weak", "Fair", "Good", "Strong"][score];
  const scoreColor = score < 3 ? "error" : score < 4 ? "warning" : "success";

  return (
    <Box className="admin-shell profile-shell" data-theme={dark ? "dark" : "light"}>
      <Sidebar />
      <Topbar title="Profile" />
      <Box component="main" className="profile-main">
        <Toolbar sx={{ minHeight: "64px !important" }} />
        <div className="profile-content">
          <header
            className="profile-hero"
            style={{ "--profile-hero-image": `url("${WAYANAD_HERO_IMAGE}")` }}
          >
            <div className="profile-breadcrumb">
              <Link to="/">Account</Link>
              <ArrowForwardIos aria-hidden="true" />
              <span>Profile</span>
            </div>
            <Typography component="h1">My Profile</Typography>
            <Typography component="p">Manage your account information, role and preferences.</Typography>
          </header>

          {pageError && (
            <Alert
              severity="error"
              action={<Button color="inherit" size="small" onClick={loadProfile}>Retry</Button>}
              sx={{ mt: 2 }}
            >
              {pageError}
            </Alert>
          )}

          {loading ? (
            <>
              <div className="profile-metrics">
                {["green", "blue", "purple", "orange"].map((tone) => (
                  <MetricCard key={tone} tone={tone} loading title="Loading account statistic" icon={<BarChart />} />
                ))}
              </div>
              <ProfileSkeleton />
            </>
          ) : !pageError && profile ? (
            <>
              <section className="profile-metrics" aria-label="Account summary">
                <MetricCard
                  title="Reports Reviewed"
                  value={summary?.reviewedReports}
                  note="Your recorded reviews"
                  icon={<CheckCircleOutline />}
                  tone="green"
                />
                <MetricCard
                  title="Public Alerts Sent"
                  value={summary?.publicAlertsSent}
                  note="Alerts published by you"
                  icon={<NotificationsActive />}
                  tone="blue"
                />
                <MetricCard
                  title="Knowledge Documents Uploaded"
                  value={summary?.knowledgeDocumentsUploaded}
                  note="Documents uploaded by you"
                  icon={<Description />}
                  tone="purple"
                />
                <MetricCard
                  title="Team Members"
                  value={summary?.teamMembers}
                  note="Administrator accounts"
                  icon={<AdminPanelSettings />}
                  tone="orange"
                />
              </section>

              <div className="profile-layout">
                <aside className="profile-aside">
                  <Paper className="profile-card" elevation={0}>
                    <div className="profile-card__avatar-wrap">
                      <Avatar
                        src={photo || undefined}
                        alt={activeProfile.name || "Administrator profile"}
                        className="profile-card__avatar"
                      >
                        {accountInitials}
                      </Avatar>
                      <input
                        ref={fileInput}
                        accept="image/jpeg,image/png,image/webp"
                        aria-label="Choose profile photo"
                        className="profile-photo-input"
                        type="file"
                        onChange={handlePhotoChange}
                      />
                      <Tooltip title="Change profile photo (JPEG, PNG or WebP; up to 3 MB)">
                        <span className="profile-card__camera">
                          <IconButton
                            aria-label="Change profile photo"
                            onClick={() => fileInput.current?.click()}
                            disabled={uploadingPhoto}
                            size="small"
                          >
                            {uploadingPhoto ? <CircularProgress size={17} /> : <CameraAlt fontSize="small" />}
                          </IconButton>
                        </span>
                      </Tooltip>
                    </div>
                    <Typography component="h2" className="profile-card__name">
                      {activeProfile.name || "Name not provided"}
                    </Typography>
                    <Typography className="profile-card__designation">
                      {activeProfile.designation || "Designation not provided"}
                    </Typography>
                    <Chip
                      size="small"
                      icon={<ShieldOutlined />}
                      label={activeProfile.role || "Administrator"}
                      className="profile-role-chip"
                    />

                    <Divider className="profile-card__divider" />
                    <div className="profile-contact-list">
                      <ContactRow icon={<MailOutline />} label="Email" value={activeProfile.email} />
                      <ContactRow icon={<SmsOutlined />} label="Phone" value={activeProfile.phone} />
                      <ContactRow icon={<LocationOn />} label="Location" value={activeProfile.location} />
                      <ContactRow icon={<Apartment />} label="Department" value={activeProfile.department} />
                    </div>
                    <Divider className="profile-card__divider" />
                    <div className="profile-account-dates">
                      <div>
                        <span>Account created</span>
                        <strong>{dateLabel(activeProfile.createdAt, locale)}</strong>
                      </div>
                      <div>
                        <span>Last successful login</span>
                        <strong>{dateLabel(activeProfile.lastLoginAt, locale)}</strong>
                      </div>
                    </div>
                  </Paper>
                </aside>

                <section className="profile-workspace" aria-label="Profile settings">
                  <Paper className="profile-panel" elevation={0}>
                    <Tabs
                      value={tab}
                      onChange={changeTab}
                      variant="scrollable"
                      scrollButtons="auto"
                      aria-label="Administrator profile sections"
                      className="profile-tabs"
                    >
                      <Tab icon={<PersonOutline />} iconPosition="start" label="Personal Information" />
                      <Tab icon={<Security />} iconPosition="start" label="Security" />
                      <Tab icon={<NotificationsActive />} iconPosition="start" label="Notifications" />
                      <Tab icon={<SettingsBrightness />} iconPosition="start" label="Preferences" />
                    </Tabs>
                    <Divider />

                    {tab === 0 && (
                      <form className="profile-tab-content" onSubmit={saveProfile}>
                        <SectionTitle
                          title="Personal information"
                          description="Keep your administrator contact details up to date."
                          action={!editing && (
                            <Button variant="outlined" onClick={() => setEditing(true)} startIcon={<PersonOutline />}>
                              Edit Profile
                            </Button>
                          )}
                        />
                        <div className="profile-fields-grid">
                          <TextField
                            label="Full name"
                            value={form.name}
                            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                            disabled={!editing}
                            required
                            inputProps={{ maxLength: 80, autoComplete: "name" }}
                          />
                          <TextField
                            label="Email address"
                            value={form.email}
                            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                            disabled={!editing}
                            required
                            type="email"
                            inputProps={{ maxLength: 254, autoComplete: "email" }}
                          />
                          <TextField
                            label="Phone number"
                            value={form.phone}
                            onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
                            disabled={!editing}
                            inputProps={{ maxLength: 32, autoComplete: "tel" }}
                          />
                          <TextField
                            label="Department"
                            value={form.department}
                            onChange={(event) => setForm((current) => ({ ...current, department: event.target.value }))}
                            disabled={!editing}
                            inputProps={{ maxLength: 100 }}
                          />
                          <TextField
                            label="Designation"
                            value={form.designation}
                            onChange={(event) => setForm((current) => ({ ...current, designation: event.target.value }))}
                            disabled={!editing}
                            inputProps={{ maxLength: 100 }}
                          />
                          <TextField
                            label="Location"
                            value={form.location}
                            onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))}
                            disabled={!editing}
                            inputProps={{ maxLength: 160 }}
                          />
                          <TextField
                            label="Role"
                            value={activeProfile.role || "Administrator"}
                            InputProps={{ readOnly: true }}
                            helperText="Role and permissions are managed by an authorized user-management workflow."
                          />
                        </div>
                        {editing && (
                          <Stack className="profile-form-actions" direction="row" spacing={1.25}>
                            <Button type="submit" variant="contained" disabled={savingProfile}>
                              {savingProfile ? <CircularProgress size={20} color="inherit" /> : "Save Changes"}
                            </Button>
                            <Button type="button" variant="text" onClick={cancelProfileEdit} disabled={savingProfile}>
                              Cancel
                            </Button>
                          </Stack>
                        )}
                      </form>
                    )}

                    {tab === 1 && (
                      <form className="profile-tab-content" onSubmit={savePassword}>
                        <SectionTitle
                          title="Security"
                          description="Use a strong, unique password to protect your administrator account."
                        />
                        <div className="profile-security-content">
                          <div className="profile-password-fields">
                            <TextField
                              label="Current password"
                              type="password"
                              value={password.currentPassword}
                              onChange={(event) => setPassword((current) => ({ ...current, currentPassword: event.target.value }))}
                              required
                              autoComplete="current-password"
                            />
                            <TextField
                              label="New password"
                              type={passwordVisible ? "text" : "password"}
                              value={password.newPassword}
                              onChange={(event) => setPassword((current) => ({ ...current, newPassword: event.target.value }))}
                              required
                              autoComplete="new-password"
                              InputProps={{
                                endAdornment: (
                                  <Tooltip title={passwordVisible ? "Hide password" : "Show password"}>
                                    <IconButton
                                      aria-label={passwordVisible ? "Hide new password" : "Show new password"}
                                      onClick={() => setPasswordVisible((visible) => !visible)}
                                      edge="end"
                                    >
                                      <Visibility fontSize="small" />
                                    </IconButton>
                                  </Tooltip>
                                ),
                              }}
                            />
                            <TextField
                              label="Confirm new password"
                              type={passwordVisible ? "text" : "password"}
                              value={password.confirmPassword}
                              onChange={(event) => setPassword((current) => ({ ...current, confirmPassword: event.target.value }))}
                              required
                              autoComplete="new-password"
                              error={Boolean(password.confirmPassword) && password.newPassword !== password.confirmPassword}
                              helperText={password.confirmPassword && password.newPassword !== password.confirmPassword ? "Passwords do not match." : " "}
                            />
                            <div className="profile-password-strength" aria-live="polite">
                              <div>
                                <span>Password strength</span>
                                <strong>{scoreLabel || "Not entered"}</strong>
                              </div>
                              <LinearProgress
                                variant="determinate"
                                value={(score / 5) * 100}
                                color={scoreColor}
                              />
                              <Typography>At least 10 characters, including uppercase, lowercase and a number.</Typography>
                            </div>
                            <Button
                              type="submit"
                              variant="contained"
                              disabled={savingPassword || !password.currentPassword || score < 4 || password.newPassword !== password.confirmPassword}
                              startIcon={savingPassword ? <CircularProgress size={18} color="inherit" /> : <Key />}
                            >
                              Update password
                            </Button>
                          </div>
                          <div className="profile-security-notes">
                            <Alert severity="success" icon={<ShieldOutlined />}>
                              Changing your password revokes existing sign-in tokens and keeps this session active.
                            </Alert>
                            <Alert severity="info" icon={<EventNote />}>
                              Last successful login: {dateLabel(activeProfile.lastLoginAt, locale)}
                            </Alert>
                            <Alert severity="info">
                              Active-session management and two-factor authentication are not available in the current sign-in service.
                            </Alert>
                          </div>
                        </div>
                      </form>
                    )}

                    {tab === 2 && (
                      <div className="profile-tab-content">
                        <SectionTitle
                          title="Notification preferences"
                          description="Choose which account notifications you want to receive."
                          action={
                            <Button
                              variant="contained"
                              onClick={saveNotifications}
                              disabled={savingNotifications}
                              startIcon={savingNotifications ? <CircularProgress size={18} color="inherit" /> : <CheckCircleOutline />}
                            >
                              Save preferences
                            </Button>
                          }
                        />
                        <FormGroup className="profile-toggle-list">
                          {NOTIFICATION_OPTIONS.map(([key, title, detail]) => (
                            <FormControlLabel
                              key={key}
                              control={
                                <Checkbox
                                  checked={Boolean(notifications[key])}
                                  onChange={(event) => setNotifications((current) => ({ ...current, [key]: event.target.checked }))}
                                />
                              }
                              label={
                                <span className="profile-toggle-copy">
                                  <strong>{title}</strong>
                                  <small>{detail}</small>
                                </span>
                              }
                            />
                          ))}
                        </FormGroup>
                        <Alert severity="info" className="profile-notification-note">
                          These preferences are saved to your administrator account. Email delivery depends on the deployment's notification service configuration.
                        </Alert>
                      </div>
                    )}

                    {tab === 3 && (
                      <div className="profile-tab-content">
                        <SectionTitle
                          title="Preferences"
                          description="Personalize how the administrator dashboard opens and what it displays."
                          action={
                            <Button
                              variant="contained"
                              onClick={savePreferences}
                              disabled={savingPreferences}
                              startIcon={savingPreferences ? <CircularProgress size={18} color="inherit" /> : <CheckCircleOutline />}
                            >
                              Save preferences
                            </Button>
                          }
                        />
                        <div className="profile-preference-grid">
                          <FormControl fullWidth>
                            <InputLabel id="profile-theme-label">Appearance</InputLabel>
                            <Select
                              labelId="profile-theme-label"
                              label="Appearance"
                              value={preferences.theme}
                              onChange={(event) => setPreferences((current) => ({ ...current, theme: event.target.value }))}
                            >
                              <MenuItem value="light"><LightMode fontSize="small" /> Light</MenuItem>
                              <MenuItem value="dark"><DarkMode fontSize="small" /> Dark</MenuItem>
                              <MenuItem value="system"><SettingsBrightness fontSize="small" /> System</MenuItem>
                            </Select>
                          </FormControl>
                          <FormControl fullWidth>
                            <InputLabel id="profile-language-label">Language</InputLabel>
                            <Select
                              labelId="profile-language-label"
                              label="Language"
                              value={preferences.language}
                              onChange={(event) => setPreferences((current) => ({ ...current, language: event.target.value }))}
                            >
                              <MenuItem value="en"><Language fontSize="small" /> English</MenuItem>
                              <MenuItem value="ml"><Language fontSize="small" /> Malayalam</MenuItem>
                            </Select>
                          </FormControl>
                          <FormControl fullWidth className="profile-landing-select">
                            <InputLabel id="profile-landing-label">Default landing page</InputLabel>
                            <Select
                              labelId="profile-landing-label"
                              label="Default landing page"
                              value={preferences.defaultLandingPage}
                              onChange={(event) => setPreferences((current) => ({ ...current, defaultLandingPage: event.target.value }))}
                            >
                              {LANDING_PAGES.map((page) => (
                                <MenuItem key={page.value} value={page.value}>{page.label}</MenuItem>
                              ))}
                            </Select>
                          </FormControl>
                        </div>
                        <div className="profile-dashboard-options">
                          <Typography component="h3">Dashboard display</Typography>
                          <FormGroup className="profile-dashboard-toggle-grid">
                            {DASHBOARD_OPTIONS.map(([key, title]) => (
                              <FormControlLabel
                                key={key}
                                control={
                                  <Checkbox
                                    checked={Boolean(preferences.dashboard[key])}
                                    onChange={(event) => setPreferences((current) => ({
                                      ...current,
                                      dashboard: { ...current.dashboard, [key]: event.target.checked },
                                    }))}
                                  />
                                }
                                label={title}
                              />
                            ))}
                          </FormGroup>
                        </div>
                        <Alert severity="info" className="profile-notification-note">
                          The language preference updates the document language and is ready for localized interface strings. Some existing dashboard pages are currently English-only.
                        </Alert>
                      </div>
                    )}
                  </Paper>
                </section>
              </div>

              <ActivityTimeline activity={activity} locale={locale} />
            </>
          ) : null}
        </div>
      </Box>
    </Box>
  );
}

function ContactRow({ icon, label, value }) {
  return (
    <div className="profile-contact-row">
      <span className="profile-contact-row__icon">{icon}</span>
      <span className="profile-contact-row__text">
        <small>{label}</small>
        <strong>{value || "Not provided"}</strong>
      </span>
    </div>
  );
}

function ActivityTimeline({ activity, locale }) {
  return (
    <Paper className="profile-activity" elevation={0}>
      <SectionTitle
        title="Recent account activity"
        description="Recorded actions associated with your administrator account."
      />
      {activity.length ? (
        <div className="profile-activity-list">
          {activity.map((item, index) => (
            <div className="profile-activity-item" key={`${item.type}-${item.at}-${index}`}>
              <span className={`profile-activity-item__icon profile-activity-item__icon--${item.type}`}>
                {activityIcon(item.type)}
              </span>
              <div className="profile-activity-item__copy">
                <strong>{item.title}</strong>
                {item.detail && <span>{item.detail}</span>}
              </div>
              <time dateTime={item.at}>{relativeTime(item.at, locale)}</time>
            </div>
          ))}
        </div>
      ) : (
        <div className="profile-activity-empty">
          <Timeline />
          <Typography>No account activity has been recorded yet.</Typography>
        </div>
      )}
    </Paper>
  );
}
