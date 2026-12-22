import { Fragment, createElement, useMemo, useState } from "react";
import {
  Add,
  ArrowForward,
  Autorenew,
  BusAlert,
  CalendarMonth,
  Delete,
  DirectionsBus,
  Edit,
  FmdGood,
  Route,
  Search,
  Settings,
  Visibility,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Chip,
  FormControl,
  IconButton,
  InputAdornment,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
import {
  Bar,
  BarChart,
  Cell,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { WAYANAD_HERO_IMAGE } from "../constants/branding.js";

const ROUTE_COLORS = ["#1683d6", "#f59e0b", "#9d4edd", "#10a36a"];
const ROUTE_LINES = [
  "M30 116 C72 96 83 63 130 74 S205 131 320 46",
  "M35 42 C96 62 104 121 163 108 S245 48 325 112",
  "M35 145 C94 124 117 44 185 56 S263 135 320 84",
  "M73 33 C99 91 175 139 215 107 S278 53 326 138",
];

function getStops(routes) {
  const stops = new Set();
  routes.forEach((route) => {
    [route.origin, route.destination].forEach((stop) => {
      if (typeof stop === "string" && stop.trim()) stops.add(stop.trim().toLowerCase());
    });
    (route.subRoutes || []).forEach((subRoute) => {
      [subRoute.origin, subRoute.destination].forEach((stop) => {
        if (typeof stop === "string" && stop.trim()) stops.add(stop.trim().toLowerCase());
      });
      (subRoute.via || "")
        .split(",")
        .map((stop) => stop.trim().toLowerCase())
        .filter(Boolean)
        .forEach((stop) => stops.add(stop));
    });
  });
  return stops.size;
}

function getUpdatedAt(route) {
  const timestamp = new Date(route.updatedAt || route.createdAt).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function timeAgo(timestamp) {
  if (!timestamp) return "Update time unavailable";
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function routeStatus(route) {
  if (!route.isActive) return "Inactive";
  if (!route.roadStatus || route.roadStatus === "normal") return "Active";
  return route.roadStatus
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function routeStatusClass(route) {
  if (!route.isActive) return "route-state--inactive";
  if (route.roadStatus && route.roadStatus !== "normal") return "route-state--warning";
  return "route-state--active";
}

function Panel({ title, icon, action, className = "", children }) {
  return (
    <Paper className={`transport-panel ${className}`} elevation={0}>
      <div className="transport-panel__header">
        <div className="transport-panel__title">
          {icon}
          <Typography component="h2">{title}</Typography>
        </div>
        {action}
      </div>
      {children}
    </Paper>
  );
}

function Stat({ title, value, icon, tone, note }) {
  return (
    <Paper className={`transport-stat transport-stat--${tone}`} elevation={0}>
      <span className="transport-stat__icon">{icon}</span>
      <span className="transport-stat__text">
        <strong>{value}</strong>
        <span>{title}</span>
      </span>
      <span className="transport-stat__note">{note}</span>
    </Paper>
  );
}

function NetworkMap({ routes, onViewRoutes }) {
  const featuredRoutes = routes.slice(0, 4);

  return (
    <div className="transport-map">
      <div className="transport-map__canvas">
        <svg viewBox="0 0 360 175" role="img" aria-label="Schematic bus route network">
          <defs>
            <pattern id="transport-map-grid" width="17" height="17" patternUnits="userSpaceOnUse">
              <path d="M17 0H0V17" fill="none" stroke="#fff" strokeOpacity=".48" strokeWidth="1" />
            </pattern>
            <linearGradient id="transport-map-green" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0%" stopColor="#e9f8e9" />
              <stop offset="100%" stopColor="#ccebd0" />
            </linearGradient>
          </defs>
          <rect width="360" height="175" rx="13" fill="url(#transport-map-green)" />
          <rect width="360" height="175" rx="13" fill="url(#transport-map-grid)" />
          <path d="M0 22C70 43 90 14 150 29S266 43 360 17M0 151C58 127 96 157 158 143S276 129 360 151" fill="none" stroke="#9bd1a2" strokeWidth="2" opacity=".65" />
          {featuredRoutes.map((route, index) => {
            const color = ROUTE_COLORS[index % ROUTE_COLORS.length];
            const markerOffset = [0, 0, 7, -6][index] || 0;
            return (
              <g key={route._id || route.routeNo}>
                <path
                  d={ROUTE_LINES[index % ROUTE_LINES.length]}
                  fill="none"
                  stroke="white"
                  strokeWidth="8"
                  strokeLinecap="round"
                />
                <path
                  d={ROUTE_LINES[index % ROUTE_LINES.length]}
                  fill="none"
                  stroke={color}
                  strokeWidth="4"
                  strokeLinecap="round"
                  opacity={route.isActive ? 1 : 0.45}
                />
                <circle cx={54 + index * 12} cy={95 + markerOffset} r="7" fill="white" />
                <circle cx={54 + index * 12} cy={95 + markerOffset} r="4" fill={color} />
                <circle cx={302 - index * 8} cy={76 - markerOffset} r="7" fill="white" />
                <circle cx={302 - index * 8} cy={76 - markerOffset} r="4" fill={color} />
              </g>
            );
          })}
          {!featuredRoutes.length && (
            <text x="180" y="91" textAnchor="middle" fill="#47725a" fontSize="12">
              Add a route to see the network
            </text>
          )}
        </svg>
        <span className="transport-map__badge">Schematic route overview</span>
      </div>
      <div className="transport-map__legend">
        {featuredRoutes.slice(0, 3).map((route, index) => (
          <span key={route._id || route.routeNo}>
            <i style={{ backgroundColor: ROUTE_COLORS[index % ROUTE_COLORS.length] }} />
            {route.origin} – {route.destination}
          </span>
        ))}
        <Button onClick={onViewRoutes} endIcon={<ArrowForward />} className="transport-map__link">
          View Routes
        </Button>
      </div>
    </div>
  );
}

function StatusChart({ routes }) {
  const chartData = [
    { status: "Active", count: routes.filter((route) => route.isActive).length, fill: "#14a36a" },
    { status: "Inactive", count: routes.filter((route) => !route.isActive).length, fill: "#94a3b8" },
    {
      status: "Road alert",
      count: routes.filter((route) => route.isActive && route.roadStatus && route.roadStatus !== "normal").length,
      fill: "#f59e0b",
    },
  ];

  return (
    <div className="transport-chart">
      {routes.length ? (
        <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={130}>
        <BarChart data={chartData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="3 5" stroke="var(--dashboard-grid-line)" />
          <XAxis dataKey="status" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--dashboard-muted)" }} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "var(--dashboard-muted)" }} />
          <ChartTooltip />
          <Bar dataKey="count" name="Routes" radius={[4, 4, 0, 0]} maxBarSize={38}>
            {chartData.map((entry) => (
              <Cell key={entry.status} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
        </ResponsiveContainer>
      ) : (
        <div className="transport-chart-empty">No route status data available.</div>
      )}
    </div>
  );
}

export default function TransportOverview({
  routes,
  loading,
  onAddRoute,
  onEditRoute,
  onDeleteRoute,
  onRefresh,
  RouteDetails,
  children,
}) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [expandedRows, setExpandedRows] = useState({});
  const stopsCount = getStops(routes);
  const activeCount = routes.filter((route) => route.isActive).length;
  const subRouteCount = routes.reduce(
    (total, route) => total + (route.subRoutes?.length || 0),
    0,
  );

  const filteredRoutes = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return routes.filter((route) => {
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" ? route.isActive : !route.isActive);
      const searchable = [
        route.routeNo,
        route.operator,
        route.origin,
        route.destination,
        route.description,
        ...(route.subRoutes || []).map((subRoute) =>
          [subRoute.subRouteNo, subRoute.origin, subRoute.destination, subRoute.via].join(" "),
        ),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return matchesStatus && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
  }, [query, routes, statusFilter]);

  const recentRoutes = useMemo(
    () => [...routes].sort((a, b) => getUpdatedAt(b) - getUpdatedAt(a)).slice(0, 3),
    [routes],
  );

  const scrollToRoutes = () =>
    document.getElementById("transport-route-table")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });

  return (
    <Box className="transport-page">
      <Toolbar sx={{ minHeight: "64px !important" }} />
      <div className="transport-content">
        <header
          className="transport-hero"
          style={{ "--transport-hero-image": `url("${WAYANAD_HERO_IMAGE}")` }}
        >
          <div className="transport-hero__copy">
            <div className="transport-breadcrumb">
              <span>Civic Services</span>
              <ArrowForward />
              <strong>Transport</strong>
            </div>
            <Typography component="h1">Civic Transport</Typography>
            <Typography className="transport-hero__subtitle">
              Manage bus routes, stops, schedules and transport services across Wayanad
            </Typography>
          </div>
          <DirectionsBus className="transport-hero__bus" aria-hidden="true" />
        </header>

        <section className="transport-stats" aria-label="Transport statistics">
          <Stat
            title="Total Routes"
            value={routes.length}
            icon={<DirectionsBus />}
            tone="green"
            note="Registered routes"
          />
          <Stat
            title="Route Stops"
            value={stopsCount}
            icon={<FmdGood />}
            tone="blue"
            note="From route details"
          />
          <Stat
            title="Active Routes"
            value={activeCount}
            icon={<Route />}
            tone="orange"
            note={`${routes.length - activeCount} inactive`}
          />
          <Stat
            title="Sub-routes"
            value={subRouteCount}
            icon={<CalendarMonth />}
            tone="purple"
            note="Linked services"
          />
        </section>

        <section className="transport-top-grid">
          <Panel
            title="Route Network Map"
            icon={<Route />}
            className="transport-network-panel"
            action={<Chip size="small" label="Live data" className="transport-live-chip" />}
          >
            <NetworkMap routes={routes} onViewRoutes={scrollToRoutes} />
          </Panel>

          <Panel
            title="Recently Updated Routes"
            icon={<Autorenew />}
            action={
              <Button onClick={scrollToRoutes} endIcon={<ArrowForward />} className="transport-view-all">
                View All
              </Button>
            }
          >
            <div className="transport-updates">
              {recentRoutes.length ? (
                recentRoutes.map((route) => {
                  const status = routeStatus(route);
                  return (
                    <div className="transport-update" key={route._id || route.routeNo}>
                      <span className="transport-update__icon">
                        <DirectionsBus />
                      </span>
                      <span className="transport-update__copy">
                        <strong>{route.origin} – {route.destination}</strong>
                        <span>{route.routeNo} · {timeAgo(getUpdatedAt(route))}</span>
                      </span>
                      <Chip
                        size="small"
                        label={status}
                        className={`transport-status-chip ${routeStatusClass(route)}`}
                      />
                    </div>
                  );
                })
              ) : (
                <div className="transport-empty">No route updates to show yet.</div>
              )}
            </div>
          </Panel>

          <Panel title="Add / Manage" icon={<Settings />} className="transport-actions-panel">
            <div className="transport-management-actions">
              <Button onClick={onAddRoute} startIcon={<Add />} endIcon={<ArrowForward />}>
                Add New Route
              </Button>
              <Button onClick={scrollToRoutes} startIcon={<DirectionsBus />} endIcon={<ArrowForward />}>
                Manage Routes
              </Button>
              <Button onClick={scrollToRoutes} startIcon={<FmdGood />} endIcon={<ArrowForward />}>
                Review Stops
              </Button>
              <Button onClick={onRefresh} disabled={loading} startIcon={<CalendarMonth />} endIcon={<ArrowForward />}>
                Refresh Schedules
              </Button>
            </div>
          </Panel>
        </section>

        <section className="transport-bottom-grid">
          <Panel
            title="Bus Routes"
            icon={<DirectionsBus />}
            className="transport-table-panel"
            action={
              <div className="transport-table-tools">
                <TextField
                  size="small"
                  placeholder="Search routes..."
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  InputProps={{
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search fontSize="small" />
                      </InputAdornment>
                    ),
                  }}
                  inputProps={{ "aria-label": "Search bus routes" }}
                />
                <FormControl size="small">
                  <Select
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                    inputProps={{ "aria-label": "Filter routes by status" }}
                  >
                    <MenuItem value="all">All Routes</MenuItem>
                    <MenuItem value="active">Active</MenuItem>
                    <MenuItem value="inactive">Inactive</MenuItem>
                  </Select>
                </FormControl>
              </div>
            }
          >
            <div className="transport-table-wrap" id="transport-route-table">
              {loading ? (
                <div className="transport-empty">Loading routes…</div>
              ) : (
                <Table size="small" aria-label="Bus routes">
                  <TableHead>
                    <TableRow>
                      <TableCell>Route No.</TableCell>
                      <TableCell>Route Name</TableCell>
                      <TableCell>Sub-routes</TableCell>
                      <TableCell>Schedule</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredRoutes.map((route) => (
                      <Fragment key={route._id || route.routeNo}>
                        <TableRow hover>
                          <TableCell>
                            <span className="route-number">{route.routeNo}</span>
                          </TableCell>
                          <TableCell>
                            <strong className="route-name">{route.origin} – {route.destination}</strong>
                            {route.operator && (
                              <small className="route-operator">{route.operator.toUpperCase()}</small>
                            )}
                          </TableCell>
                          <TableCell>{route.subRoutes?.length || 0}</TableCell>
                          <TableCell>
                            {route.firstBus || route.lastBus
                              ? `${route.firstBus || "—"} – ${route.lastBus || "—"}`
                              : "Not set"}
                          </TableCell>
                          <TableCell>
                            <span className={`route-state ${routeStatusClass(route)}`}>
                              <i />
                              {routeStatus(route)}
                            </span>
                          </TableCell>
                          <TableCell align="right">
                            <Tooltip title={expandedRows[route._id] ? "Hide route details" : "View route details"}>
                              <IconButton
                                aria-label="View route details"
                                size="small"
                                onClick={() =>
                                  setExpandedRows((current) => ({
                                    ...current,
                                    [route._id]: !current[route._id],
                                  }))
                                }
                              >
                                <Visibility fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Edit route">
                              <IconButton aria-label="Edit route" size="small" onClick={() => onEditRoute(route)}>
                                <Edit fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="Delete route">
                              <IconButton
                                aria-label="Delete route"
                                size="small"
                                onClick={() => onDeleteRoute(route._id)}
                              >
                                <Delete fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                        {expandedRows[route._id] && (
                          <TableRow key={`${route._id}-details`}>
                            <TableCell colSpan={6} className="transport-detail-cell">
                              {createElement(RouteDetails, { route })}
                            </TableCell>
                          </TableRow>
                        )}
                      </Fragment>
                    ))}
                    {!filteredRoutes.length && (
                      <TableRow>
                        <TableCell colSpan={6} align="center">
                          <div className="transport-empty">
                            {routes.length ? "No routes match your search." : "No bus routes found. Add your first route to get started."}
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              )}
            </div>
          </Panel>

          <Panel title="Route Status" icon={<BusAlert />} className="transport-chart-panel">
            <div className="transport-chart-caption">
              Current route availability based on saved route records
            </div>
            <StatusChart routes={routes} />
            <div className="transport-chart-summary">
              <span><i className="status-dot status-dot--green" />{activeCount} active</span>
              <span><i className="status-dot status-dot--gray" />{routes.length - activeCount} inactive</span>
            </div>
          </Panel>
        </section>

        {children}
      </div>
    </Box>
  );
}
