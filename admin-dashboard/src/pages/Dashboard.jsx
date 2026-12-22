import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  ArrowForward,
  AutoAwesome,
  BarChart,
  BusAlert,
  CheckCircle,
  Groups,
  HealthAndSafety,
  LocalHospital,
  LocationOn,
  Map,
  NotificationsActive,
  Psychology,
  Refresh,
  ReportProblem,
  Route,
  Send,
  SmartToy,
  TaskAlt,
  UploadFile,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Chip,
  IconButton,
  Paper,
  Stack,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Bar,
  BarChart as RechartsBarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Link } from "react-router-dom";
import { toast } from "react-toastify";
import Sidebar from "../layout/Sidebar.jsx";
import Topbar from "../layout/Topbar.jsx";
import { AuthContext } from "../context/AuthContext.jsx";
import API from "../services/api.js";
import { WAYANAD_HERO_IMAGE } from "../constants/branding.js";
import ThemeContext from "../context/ThemeContext.jsx";

const EMPTY_RECORDS = {
  alerts: [],
  locations: [],
  buses: [],
  messages: [],
  users: [],
};

function getArray(response) {
  return Array.isArray(response?.value?.data) ? response.value.data : [];
}

function getAlertCoordinates(alert) {
  const coordinates = alert?.location?.coordinates;
  if (Array.isArray(coordinates) && coordinates.length >= 2) {
    return { longitude: Number(coordinates[0]), latitude: Number(coordinates[1]) };
  }
  const { lat, lng } = alert?.location || {};
  return { latitude: Number(lat), longitude: Number(lng) };
}

function formatTimeAgo(value) {
  if (!value) return "Time unavailable";
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "Time unavailable";
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return `${Math.floor(hours / 24)} day${Math.floor(hours / 24) === 1 ? "" : "s"} ago`;
}

function getStatusLabel(status) {
  const normalized = (status || "pending").toLowerCase();
  if (normalized === "resolved") return "Resolved";
  if (normalized === "active") return "In Progress";
  if (normalized === "read") return "Under Review";
  return "Pending";
}

function DistrictMap({ locations, alerts }) {
  const markers = useMemo(() => {
    const placeMarkers = locations.map((place) => ({
      id: place._id || place.name,
      label: place.name,
      type: place.type || "service",
      latitude: Number(place.latitude),
      longitude: Number(place.longitude),
    }));
    const alertMarkers = alerts.map((alert) => ({
      id: alert._id || alert.createdAt,
      label: alert.alertType || alert.message || "Emergency",
      type: "emergency",
      ...getAlertCoordinates(alert),
    }));
    return [...placeMarkers, ...alertMarkers].filter(
      (marker) =>
        Number.isFinite(marker.latitude) &&
        Number.isFinite(marker.longitude) &&
        marker.latitude >= 11.4 &&
        marker.latitude <= 12.1 &&
        marker.longitude >= 75.6 &&
        marker.longitude <= 76.6,
    );
  }, [alerts, locations]);

  return (
    <div className="district-map">
      <svg
        className="district-map__svg"
        viewBox="0 0 360 220"
        role="img"
        aria-label={`Schematic district map with ${markers.length} recorded locations`}
      >
        <defs>
          <pattern id="map-grid" width="18" height="18" patternUnits="userSpaceOnUse">
            <path d="M 18 0 L 0 0 0 18" fill="none" stroke="#fff" strokeOpacity=".2" strokeWidth="1" />
          </pattern>
          <linearGradient id="district-fill" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stopColor="#236c3d" />
            <stop offset="100%" stopColor="#064a34" />
          </linearGradient>
        </defs>
        <path
          d="M40 43 62 25 86 31 101 17 123 26 143 16 160 30 180 19 198 34 220 29 234 43 258 39 278 55 299 55 314 75 331 82 325 104 339 120 326 139 331 157 313 171 306 191 284 194 268 207 245 197 225 207 207 195 187 204 171 189 150 197 137 180 118 186 102 169 83 172 73 154 55 150 58 130 43 114 50 96 37 81 47 64Z"
          fill="url(#district-fill)"
          stroke="#e1f4dd"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path
          d="M40 43 62 25 86 31 101 17 123 26 143 16 160 30 180 19 198 34 220 29 234 43 258 39 278 55 299 55 314 75 331 82 325 104 339 120 326 139 331 157 313 171 306 191 284 194 268 207 245 197 225 207 207 195 187 204 171 189 150 197 137 180 118 186 102 169 83 172 73 154 55 150 58 130 43 114 50 96 37 81 47 64Z"
          fill="url(#map-grid)"
          stroke="none"
        />
        <path d="M75 143Q108 105 145 120T218 90 300 108M80 71Q120 97 158 76T246 69 297 91" fill="none" stroke="#a8d69c" strokeOpacity=".48" strokeWidth="2" />
        {markers.slice(0, 40).map((marker, index) => {
          const x = 52 + ((marker.longitude - 75.6) / 1) * 275;
          const y = 31 + ((12.1 - marker.latitude) / 0.7) * 168;
          const isEmergency = marker.type === "emergency";
          return (
            <g key={`${marker.id}-${index}`} aria-label={marker.label}>
              <circle cx={x} cy={y} r={isEmergency ? 7 : 5.5} fill={isEmergency ? "#f24b4b" : "#20c987"} stroke="white" strokeWidth="2" />
              {isEmergency && <path d={`M${x} ${y - 3}v4m0 2v1`} stroke="white" strokeWidth="1.5" strokeLinecap="round" />}
            </g>
          );
        })}
        <g transform="translate(137 101)">
          <rect width="83" height="25" rx="12.5" fill="#042f26" fillOpacity=".9" />
          <text x="41.5" y="17" textAnchor="middle" fill="white" fontSize="12" fontWeight="700">Wayanad</text>
        </g>
      </svg>
      <div className="district-map__count">
        <LocationOn fontSize="small" />
        <span>{markers.length} mapped records</span>
      </div>
    </div>
  );
}

function DashboardPanel({ title, icon, action, className = "", children, hidden = false }) {
  if (hidden) return null;
  return (
    <Paper className={`dashboard-panel ${className}`} elevation={0}>
      <div className="dashboard-panel__header">
        <div className="dashboard-panel__heading">
          {icon}
          <Typography component="h2">{title}</Typography>
        </div>
        {action}
      </div>
      {children}
    </Paper>
  );
}

export default function Dashboard() {
  const [records, setRecords] = useState(EMPTY_RECORDS);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(null);
  const { dark } = useContext(ThemeContext);
  const { user } = useContext(AuthContext);
  const dashboardPreferences = user?.preferences?.dashboard || {};

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const results = await Promise.allSettled([
        API.get("/help"),
        API.get("/location"),
        API.get("/bus"),
        API.get("/chat"),
        API.get("/users"),
        API.get("/cortex/health"),
      ]);
      setRecords({
        alerts: getArray(results[0]),
        locations: getArray(results[1]),
        buses: getArray(results[2]),
        messages: getArray(results[3]),
        users: getArray(results[4]),
      });
      setHealth(
        results[5].status === "fulfilled" ? results[5].value.data : null,
      );
      if (results.slice(0, 5).every((result) => result.status === "rejected")) {
        toast.error("Unable to load district dashboard data");
      }
      setLastUpdate(new Date());
    } catch (error) {
      console.error("Dashboard refresh failed:", error);
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  const activeAlerts = records.alerts.filter(
    (alert) => !["resolved", "closed"].includes((alert.status || "").toLowerCase()),
  );

  const activity = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setHours(0, 0, 0, 0);
      date.setDate(today.getDate() - (6 - index));
      const nextDate = new Date(date);
      nextDate.setDate(date.getDate() + 1);
      const dayAlerts = records.alerts.filter((alert) => {
        const createdAt = new Date(alert.createdAt).getTime();
        return createdAt >= date.getTime() && createdAt < nextDate.getTime();
      });
      return {
        day: date.toLocaleDateString(undefined, { weekday: "short" }),
        reports: dayAlerts.length,
        resolved: dayAlerts.filter(
          (alert) => (alert.status || "").toLowerCase() === "resolved",
        ).length,
      };
    });
  }, [records.alerts]);

  const healthRows = health
    ? [
        {
          name: "District API",
          detail: "Connected",
          online: true,
        },
        {
          name: "Database",
          detail: health.database ? "Connected" : "Offline",
          online: Boolean(health.database),
        },
        {
          name: `LLM · ${health.configured || "Not configured"}`,
          detail: health.ollamaOnline ? "Online" : "Offline",
          online: Boolean(health.ollamaOnline),
        },
        {
          name: "Model availability",
          detail: Array.isArray(health.models) ? `${health.models.length} available` : "Unknown",
          online: Array.isArray(health.models) && health.models.length > 0,
        },
      ]
    : [];
  const allSystemsOperational =
    healthRows.length > 0 && healthRows.every((row) => row.online);

  const numberFormat = new Intl.NumberFormat();
  const recentAlerts = records.alerts.slice(0, 3);

  return (
    <Box className="admin-shell" data-theme={dark ? "dark" : "light"}>
      <Sidebar alertCount={activeAlerts.length} />
      <Topbar title="Dashboard" notifCount={activeAlerts.length} />

      <Box component="main" className="dashboard-main">
        <Toolbar sx={{ minHeight: "64px !important" }} />
        <div
          className="dashboard-content"
        >
          <section
            className="dashboard-hero"
            style={{ "--hero-image": `url("${WAYANAD_HERO_IMAGE}")` }}
          >
            <div className="dashboard-hero__copy">
              <Typography className="dashboard-eyebrow">DISTRICT OPERATIONS</Typography>
              <Typography component="h1">Smart Wayanad Cortex</Typography>
              <Typography className="dashboard-hero__subtitle">
                AI-powered district management and civic operations for Wayanad
              </Typography>
            </div>
            <div className="dashboard-hero__tools">
              <Chip
                size="small"
                icon={<span className="live-dot" />}
                label={loading ? "Updating" : "Live overview"}
                className="live-chip"
              />
              <Tooltip title="Refresh dashboard">
                <span>
                  <IconButton
                    aria-label="Refresh dashboard"
                    onClick={fetchData}
                    disabled={loading}
                    className="refresh-button"
                  >
                    <Refresh />
                  </IconButton>
                </span>
              </Tooltip>
            </div>
          </section>

          {dashboardPreferences.showStatistics !== false && (
            <section className="dashboard-stats" aria-label="District statistics">
              <StatTile
                title="Registered Citizens"
                value={numberFormat.format(records.users?.length || 0)}
                icon={<Groups />}
                tone="mint"
                trend="Citizens"
              />
              <StatTile
                title="Active Emergencies"
                value={numberFormat.format(activeAlerts.length)}
                icon={<NotificationsActive />}
                tone="rose"
                trend="Needs attention"
              />
              <StatTile
                title="Bus Routes"
                value={numberFormat.format(records.buses.length)}
                icon={<Route />}
                tone="blue"
                trend="Registered routes"
              />
              <StatTile
                title="Service Locations"
                value={numberFormat.format(records.locations.length)}
                icon={<LocationOn />}
                tone="lilac"
                trend="District services"
              />
            </section>
          )}

          <section className="dashboard-grid dashboard-grid--top">
            <DashboardPanel
              title="District Intelligence Map"
              icon={<Map />}
              className="map-panel"
              hidden={dashboardPreferences.showMap === false}
              action={
                <Chip
                  size="small"
                  icon={<span className="live-dot" />}
                  label="Schematic"
                  className="status-chip"
                />
              }
            >
              <div className="map-panel__body">
                <DistrictMap locations={records.locations} alerts={records.alerts} />
                <div className="map-legend">
                  <LegendItem icon={<ReportProblem />} label={`Emergencies (${activeAlerts.length})`} tone="red" />
                  <LegendItem icon={<LocalHospital />} label={`Service locations (${records.locations.length})`} tone="green" />
                  <LegendItem icon={<BusAlert />} label={`Bus routes (${records.buses.length})`} tone="blue" />
                  <Button
                    component={Link}
                    to="/cortex"
                    variant="outlined"
                    endIcon={<ArrowForward />}
                    className="outline-action"
                  >
                    Open Full Map
                  </Button>
                </div>
              </div>
            </DashboardPanel>

            <DashboardPanel
              title="Recent Emergencies"
              icon={<NotificationsActive />}
              className="emergencies-panel"
              hidden={dashboardPreferences.showRecentEmergencies === false}
              action={
                <Button component={Link} to="/alerts" endIcon={<ArrowForward />} className="text-action">
                  View All
                </Button>
              }
            >
              <div className="emergency-list">
                {recentAlerts.length ? (
                  recentAlerts.map((alert) => (
                    <EmergencyItem key={alert._id || alert.createdAt} alert={alert} />
                  ))
                ) : (
                  <EmptyState text="No emergency reports to display." />
                )}
              </div>
            </DashboardPanel>

            <Paper className="assistant-card" elevation={0}>
              <div className="assistant-card__title">
                <AutoAwesome />
                <Typography component="h2">Cortex AI Assistant</Typography>
              </div>
              <Typography className="assistant-card__description">
                Ask, analyse, or get insights for Wayanad with Cortex.
              </Typography>
              <div className="assistant-illustration" aria-hidden="true">
                <div className="assistant-illustration__halo" />
                <div className="assistant-illustration__head">
                  <SmartToy />
                </div>
              </div>
              <Button
                component={Link}
                to="/cortex-studio"
                variant="contained"
                endIcon={<ArrowForward />}
                className="assistant-card__button"
              >
                Open Cortex Studio
              </Button>
            </Paper>
          </section>

          {(dashboardPreferences.showActivity !== false ||
            dashboardPreferences.showSystemHealth !== false ||
            dashboardPreferences.showQuickActions !== false) && (
            <section className="dashboard-grid dashboard-grid--bottom">
            <DashboardPanel
              title="District Activity (Last 7 Days)"
              icon={<BarChart />}
              className="activity-panel"
              hidden={dashboardPreferences.showActivity === false}
            >
              <div className="activity-chart">
                <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={145}>
                  <RechartsBarChart data={activity} margin={{ top: 10, right: 6, left: -22, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="3 5" stroke="var(--dashboard-grid-line)" />
                    <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--dashboard-muted)" }} />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--dashboard-muted)" }} />
                    <ChartTooltip />
                    <Bar dataKey="reports" name="Reports" fill="#08734f" radius={[3, 3, 0, 0]} maxBarSize={18} />
                    <Bar dataKey="resolved" name="Resolved" fill="#8de5a6" radius={[3, 3, 0, 0]} maxBarSize={18} />
                  </RechartsBarChart>
                </ResponsiveContainer>
              </div>
            </DashboardPanel>

            <DashboardPanel
              title="AI System Health"
              icon={<HealthAndSafety />}
              className="health-panel"
              hidden={dashboardPreferences.showSystemHealth === false}
              action={
                <Chip
                  size="small"
                  label={health ? (allSystemsOperational ? "Systems Operational" : "Attention Needed") : "Unavailable"}
                  className={allSystemsOperational ? "health-summary health-summary--ok" : "health-summary"}
                />
              }
            >
              {healthRows.length ? (
                <div className="health-list">
                  {healthRows.map((row) => (
                    <div className="health-row" key={row.name}>
                      <span className={`health-row__dot ${row.online ? "" : "health-row__dot--offline"}`} />
                      <Typography>{row.name}</Typography>
                      <span className={`health-row__status ${row.online ? "" : "health-row__status--offline"}`}>
                        {row.detail}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState text="System health data is unavailable." />
              )}
            </DashboardPanel>

            <DashboardPanel
              title="Quick Actions"
              icon={<Psychology />}
              className="quick-panel"
              hidden={dashboardPreferences.showQuickActions === false}
            >
              <div className="quick-actions">
                <QuickAction to="/send-alert" icon={<Send />} label="Send Public Alert" />
                <QuickAction to="/alerts" icon={<TaskAlt />} label="Review Reports" />
                <QuickAction to="/cortex-studio" icon={<UploadFile />} label="Upload Knowledge (RAG)" />
                <QuickAction to="/analytics" icon={<BarChart />} label="View Analytics" />
              </div>
            </DashboardPanel>
            </section>
          )}

          <div className="dashboard-updated">
            {lastUpdate
              ? `Last updated ${lastUpdate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
              : "Loading district data"}
            {records.messages.length > 0 && ` · ${numberFormat.format(records.messages.length)} chatbot messages`}
          </div>
        </div>
      </Box>
    </Box>
  );
}

function StatTile({ title, value, icon, tone, trend }) {
  return (
    <Paper className={`stat-tile stat-tile--${tone}`} elevation={0}>
      <div className="stat-tile__icon">{icon}</div>
      <div className="stat-tile__content">
        <Typography className="stat-tile__value">{value}</Typography>
        <Typography className="stat-tile__title">{title}</Typography>
      </div>
      <Typography className="stat-tile__trend">{trend}</Typography>
    </Paper>
  );
}

function LegendItem({ icon, label, tone }) {
  return (
    <div className={`map-legend__item map-legend__item--${tone}`}>
      {icon}
      <Typography>{label}</Typography>
    </div>
  );
}

function EmergencyItem({ alert }) {
  const status = getStatusLabel(alert.status);
  const title =
    alert.alertType?.replace(/_/g, " ") ||
    alert.message ||
    "Emergency report";
  const location =
    alert.address ||
    alert.area ||
    (alert.location?.coordinates ? "Wayanad district" : "Location not provided");

  return (
    <div className="emergency-item">
      <div className="emergency-item__icon">
        <NotificationsActive />
      </div>
      <div className="emergency-item__copy">
        <Typography className="emergency-item__title" title={title}>
          {title}
        </Typography>
        <Typography className="emergency-item__meta">
          {formatTimeAgo(alert.createdAt)} <span>·</span> {location}
        </Typography>
      </div>
      <Chip
        size="small"
        label={status}
        className={`emergency-status emergency-status--${status.toLowerCase().replace(/\s/g, "-")}`}
      />
    </div>
  );
}

function QuickAction({ to, icon, label }) {
  return (
    <Button component={Link} to={to} className="quick-action">
      {icon}
      <span>{label}</span>
    </Button>
  );
}

function EmptyState({ text }) {
  return (
    <Stack className="empty-state" alignItems="center" justifyContent="center">
      <CheckCircle />
      <Typography>{text}</Typography>
    </Stack>
  );
}
