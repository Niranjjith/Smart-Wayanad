import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessTime,
  Add,
  AssignmentInd,
  CheckCircleOutline,
  Close,
  Emergency,
  ErrorOutline,
  InfoOutlined,
  LocationOn,
  MapOutlined,
  NotificationsActive,
  Phone,
  Refresh,
  ReportProblem,
  Search,
  Shield,
  Timeline,
  WarningAmber,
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
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Pagination,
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
  useMediaQuery,
} from "@mui/material";
import { Link, useLocation } from "react-router-dom";
import { toast } from "react-toastify";
import Sidebar from "../layout/Sidebar.jsx";
import Topbar from "../layout/Topbar.jsx";
import ThemeContext from "../context/ThemeContext.jsx";
import { WAYANAD_HERO_IMAGE } from "../constants/branding.js";
import SOSLocationMap from "../components/emergency/SOSLocationMap.jsx";
import useSOSSocket from "../hooks/useSOSSocket.js";
import {
  acknowledgeSOS,
  addSOSNote,
  assessSOS,
  assignResponseTeam,
  createResponseTeam,
  fetchResponseTeams,
  fetchSOSDetails,
  fetchSOSMapData,
  fetchSOSRequests,
  fetchSOSStatistics,
  fetchSOSTimeline,
  requestSOSInformation,
  reviewSOSAssessment,
  updateResponseTeam,
  updateSOSPriority,
  updateSOSStatus,
} from "../services/sosService.js";
import "../styles/emergency.css";

const PRIORITIES = ["critical", "high", "medium", "low"];
const STATUSES = ["pending", "acknowledged", "in_progress", "dispatched", "on_scene", "resolved", "reopened"];
const CATEGORIES = [
  ["landslide", "Landslide"],
  ["flooding", "Flooding"],
  ["medical", "Medical emergency"],
  ["road_accident", "Road accident"],
  ["road_blockage", "Road blockage"],
  ["fire", "Fire"],
  ["wildlife_encounter", "Wildlife encounter"],
  ["missing_person", "Missing person"],
  ["other", "Other emergency"],
  ["emergency", "Emergency"],
  ["earthquake", "Earthquake"],
  ["tsunami", "Tsunami"],
];
const TEAM_TYPES = [
  ["police", "Police"],
  ["fire_rescue", "Fire and Rescue"],
  ["ambulance", "Ambulance"],
  ["disaster_response", "Disaster Response"],
  ["forest_department", "Forest Department"],
  ["medical", "Medical Team"],
  ["authorized_volunteer", "Authorized Volunteer Team"],
  ["other", "Other"],
];
const TRANSITIONS = {
  pending: ["acknowledged", "in_progress", "resolved"],
  acknowledged: ["in_progress", "dispatched", "resolved"],
  in_progress: ["acknowledged", "dispatched", "on_scene", "resolved"],
  dispatched: ["in_progress", "on_scene", "resolved"],
  on_scene: ["in_progress", "resolved"],
  resolved: ["reopened"],
  reopened: ["acknowledged", "in_progress", "resolved"],
};

function categoryName(value) {
  return CATEGORIES.find(([key]) => key === value)?.[1] ||
    (value || "Emergency").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function normalizeStatus(value) {
  const legacyStatuses = { read: "acknowledged", active: "in_progress", completed: "resolved", closed: "resolved" };
  return legacyStatuses[value] || value || "pending";
}

function statusName(value) {
  return normalizeStatus(value).replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatTime(value, options = {}) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: options.dateStyle || "medium",
        timeStyle: options.timeStyle || "short",
      }).format(date);
}

function incidentCode(id) {
  return id ? `SOS-${String(id).slice(-8).toUpperCase()}` : "SOS request";
}

function canAssignIncident(incident) {
  const status = normalizeStatus(incident?.status);
  return incident?.source === "user" && STATUSES.includes(status) && status !== "resolved";
}

function PriorityChip({ priority }) {
  return (
    <Chip
      className={`sos-priority-chip sos-priority-chip--${priority || "unknown"}`}
      label={`${priority || "Unknown"} priority`}
      size="small"
      icon={priority === "critical" || priority === "high" ? <WarningAmber /> : <InfoOutlined />}
      aria-label={`Priority: ${priority || "unknown"}`}
    />
  );
}

function StatusChip({ status }) {
  const normalizedStatus = normalizeStatus(status);
  return (
    <Chip
      className={`sos-status-chip sos-status-chip--${normalizedStatus}`}
      label={statusName(normalizedStatus)}
      size="small"
    />
  );
}

function EmptyState({ title, detail, action }) {
  return (
    <div className="sos-empty-state">
      <div className="sos-empty-state__icon"><Emergency /></div>
      <Typography component="h3">{title}</Typography>
      <Typography component="p">{detail}</Typography>
      {action}
    </div>
  );
}

function SOSRequestCard({ incident, selected, highlighted, onSelect }) {
  const coordinates = incident.location?.coordinates;
  const hasCoordinates = Array.isArray(coordinates) && coordinates.length === 2;
  const unacknowledged = incident.status === "pending" && !incident.acknowledgedAt;
  return (
    <button
      type="button"
      className={`sos-request-card${selected ? " is-selected" : ""}${highlighted ? " is-highlighted" : ""}`}
      onClick={() => onSelect(incident._id)}
      aria-pressed={selected}
    >
      <span className="sos-request-card__top">
        <span className="sos-request-card__symbol" aria-hidden="true">
          {incident.alertType === "medical" || incident.alertType === "medical_emergency" ? "+" : "!"}
        </span>
        <span className="sos-request-card__heading">
          <strong>{categoryName(incident.alertType)}</strong>
          <small>{incidentCode(incident._id)}</small>
        </span>
        {unacknowledged && <span className="sos-unread-dot" aria-label="Unacknowledged" title="Unacknowledged" />}
      </span>
      <span className="sos-request-card__message">{incident.message || "No description provided."}</span>
      <span className="sos-request-card__meta">
        <span><LocationOn fontSize="inherit" /> {incident.locationLabel || (hasCoordinates ? "GPS location recorded" : "Location unavailable")}</span>
        <span><AccessTime fontSize="inherit" /> {formatTime(incident.createdAt, { dateStyle: "short" })}</span>
      </span>
      <span className="sos-request-card__bottom">
        <PriorityChip priority={incident.priority} />
        <StatusChip status={incident.status} />
      </span>
      {incident.assignedTeam?.name && (
        <span className="sos-request-card__team">
          <AssignmentInd fontSize="inherit" /> {incident.assignedTeam.name}
        </span>
      )}
    </button>
  );
}

function StatCard({ title, value, detail, icon, tone, unavailable = false }) {
  return (
    <Card className={`sos-stat-card sos-stat-card--${tone}${unavailable ? " is-unavailable" : ""}`} elevation={0}>
      <CardContent>
        <div className="sos-stat-card__top">
          <span>{title}</span>
          <span className="sos-stat-card__icon">{icon}</span>
        </div>
        <Typography component="strong">{value}</Typography>
        <Typography component="small">{detail}</Typography>
      </CardContent>
    </Card>
  );
}

function AssessmentCard({ incident, busy, onAssess, onReview }) {
  const [reviewNote, setReviewNote] = useState("");
  const assessment = incident.aiAssessment;
  const workflow = incident.workflowEvents || [];
  return (
    <Paper className="sos-detail-section sos-ai-card" elevation={0}>
      <div className="sos-section-heading">
        <div>
          <Typography component="h3">Cortex AI assessment</Typography>
          <Typography component="p">Advisory support only. A human administrator controls every action.</Typography>
        </div>
        {assessment && <Chip size="small" label={assessment.mode === "llama-rag-advisory" ? "Llama + retrieved records" : "Rule-based fallback"} />}
      </div>
      {!assessment ? (
        <Button
          variant="outlined"
          startIcon={busy ? <CircularProgress size={16} /> : <Shield />}
          disabled={busy}
          onClick={onAssess}
        >
          Run advisory assessment
        </Button>
      ) : (
        <Stack spacing={1.5}>
          <div className="sos-ai-priority">
            <span>Suggested category: <strong>{categoryName(assessment.suggestedCategory)}</strong></span>
            <PriorityChip priority={assessment.suggestedPriority} />
          </div>
          <Typography className="sos-ai-timestamp">
            Assessed {formatTime(assessment.assessedAt)}{assessment.model ? ` · ${assessment.model}` : ""}
          </Typography>
          {assessment.summary
            ? <Typography className="sos-ai-summary">{assessment.summary}</Typography>
            : <Alert severity="info">An AI summary is unavailable. The original report remains actionable.</Alert>}
          {assessment.riskFactors?.length > 0 && (
            <div className="sos-ai-list">
              <strong>Potential risk factors (model suggestions)</strong>
              <ul>{assessment.riskFactors.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul>
            </div>
          )}
          {assessment.missingInformation?.length > 0 && (
            <div className="sos-ai-list">
              <strong>Information to verify</strong>
              <ul>{assessment.missingInformation.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul>
            </div>
          )}
          {assessment.suggestedActions?.length > 0 && (
            <div className="sos-ai-list">
              <strong>Suggested actions</strong>
              <ul>{assessment.suggestedActions.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)}</ul>
            </div>
          )}
          <div className="sos-ai-list">
            <strong>Retrieved records</strong>
            {assessment.sources?.length
              ? <ul>{assessment.sources.map((source) => (
                  <li key={source.id}>
                    {source.label}
                    {source.updatedAt ? ` · updated ${formatTime(source.updatedAt)}` : ""}
                  </li>
                ))}</ul>
              : <Typography component="p">No relevant source records were retrieved.</Typography>}
          </div>
          <TextField
            label="Review note (optional)"
            value={reviewNote}
            onChange={(event) => setReviewNote(event.target.value)}
            inputProps={{ maxLength: 1000 }}
            multiline
            minRows={2}
            size="small"
          />
          <Stack direction="row" flexWrap="wrap" gap={1}>
            <Button size="small" variant="contained" disabled={busy} onClick={() => onReview("confirmed", reviewNote)}>Confirm</Button>
            <Button size="small" variant="outlined" disabled={busy} onClick={() => onReview("needs_information", reviewNote)}>Needs information</Button>
            <Button size="small" color="error" variant="outlined" disabled={busy} onClick={() => onReview("incorrect", reviewNote)}>Mark incorrect</Button>
            <Button size="small" onClick={onAssess} disabled={busy}>Re-run assessment</Button>
          </Stack>
          <Typography className="sos-ai-disclaimer">
            No confidence score is shown. Cortex does not dispatch teams, change incident priority or resolve reports.
          </Typography>
          {workflow.length > 0 && <CognitiveWorkflow events={workflow} />}
        </Stack>
      )}
    </Paper>
  );
}

function CognitiveWorkflow({ events }) {
  const names = {
    perceive: "Perceive",
    remember: "Remember",
    reason: "Reason",
    verify: "Verify",
    decide: "Decide",
    human_review: "Human review",
    learn: "Learn",
    llama_advisory: "Llama advisory",
  };
  const ordered = [...events].sort((a, b) => new Date(a.at) - new Date(b.at));
  return (
    <details className="sos-workflow">
      <summary><Timeline fontSize="small" /> Cognitive workflow history</summary>
      <ol>
        {ordered.map((event, index) => (
          <li key={`${event.stage}-${event.at}-${index}`} className={`is-${event.status}`}>
            <strong>{names[event.stage] || event.stage}</strong>
            <time>{formatTime(event.at)}</time>
            <span>{event.detail || statusName(event.status)}</span>
            {event.sources?.length > 0 && (
              <small>Sources: {event.sources.map((source) => source.label).join(", ")}</small>
            )}
          </li>
        ))}
      </ol>
      <Typography component="p">Only recorded processing outcomes are shown; hidden model reasoning is not exposed or fabricated.</Typography>
    </details>
  );
}

function IncidentTimeline({ timeline = [], reviews = [] }) {
  const entries = [
    ...timeline.map((event) => ({ ...event, eventType: event.type })),
    ...reviews.map((review) => ({
      _id: `review-${review.at}-${review.decision}`,
      eventType: "review",
      at: review.at,
      actorName: review.admin,
      note: `Assessment review: ${review.decision}${review.note ? ` — ${review.note}` : ""}`,
    })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at));

  return (
    <Paper className="sos-detail-section" elevation={0}>
      <div className="sos-section-heading">
        <div>
          <Typography component="h3">Response timeline</Typography>
          <Typography component="p">Persisted incident and administrator actions.</Typography>
        </div>
      </div>
      {entries.length === 0 ? (
        <Typography className="sos-muted">No timeline events are recorded yet.</Typography>
      ) : (
        <ol className="sos-timeline">
          {entries.map((event, index) => (
            <li key={event._id || `${event.eventType}-${event.at}-${index}`}>
              <span className="sos-timeline__dot" />
              <div>
                <strong>{event.eventType === "submitted" ? "SOS submitted" : statusName(event.eventType)}</strong>
                <time>{formatTime(event.at)}</time>
                {event.actorName && <small>{event.actorName}</small>}
                {event.teamName && <small>Team: {event.teamName}</small>}
                {event.note && <p>{event.note}</p>}
              </div>
            </li>
          ))}
        </ol>
      )}
    </Paper>
  );
}

function TeamDialog({ open, onClose, teams, selectedTeam, setSelectedTeam, note, setNote, busy, onSubmit, onAddTeam }) {
  const available = teams.filter((team) => team.availability === "available" && !team.currentSOS);
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Assign response team</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {available.length ? (
            <FormControl fullWidth>
              <InputLabel id="sos-team-label">Available response team</InputLabel>
              <Select
                labelId="sos-team-label"
                label="Available response team"
                value={selectedTeam}
                onChange={(event) => setSelectedTeam(event.target.value)}
              >
                {available.map((team) => (
                  <MenuItem key={team._id} value={team._id}>
                    {team.name} · {team.department} · {team.type.replaceAll("_", " ")}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          ) : (
            <Alert severity="info">No available teams are recorded. Add a verified response team before assigning.</Alert>
          )}
          <TextField
            label="Assignment note (optional)"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            inputProps={{ maxLength: 1000 }}
            multiline
            minRows={2}
          />
          <Button startIcon={<Add />} onClick={onAddTeam} variant="text" sx={{ alignSelf: "flex-start" }}>
            Add response team
          </Button>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button onClick={onSubmit} variant="contained" disabled={busy || !selectedTeam}>
          {busy ? <CircularProgress size={18} /> : "Assign team"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function AddTeamDialog({ open, onClose, onSubmit, busy }) {
  const [form, setForm] = useState({ name: "", department: "", type: "", contact: "" });
  useEffect(() => {
    if (open) setForm({ name: "", department: "", type: "", contact: "" });
  }, [open]);
  const change = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Add response team</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Team name" value={form.name} onChange={change("name")} required inputProps={{ maxLength: 120 }} />
          <TextField label="Department" value={form.department} onChange={change("department")} required inputProps={{ maxLength: 120 }} />
          <FormControl fullWidth required>
            <InputLabel id="team-type-label">Team type</InputLabel>
            <Select labelId="team-type-label" label="Team type" value={form.type} onChange={change("type")}>
              {TEAM_TYPES.map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
            </Select>
          </FormControl>
          <TextField label="Contact information (optional)" value={form.contact} onChange={change("contact")} inputProps={{ maxLength: 80 }} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button
          variant="contained"
          disabled={busy || !form.name.trim() || !form.department.trim() || !form.type}
          onClick={() => onSubmit(form)}
        >
          {busy ? <CircularProgress size={18} /> : "Save team"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function TeamManagement({ teams, onAdd, onAvailabilityChange, busy }) {
  if (!teams.length) {
    return (
      <Paper className="sos-panel sos-teams-panel" elevation={0}>
        <div className="sos-panel-heading">
          <div><Typography component="h2">Response teams</Typography><Typography component="p">Register only verified operational teams.</Typography></div>
          <Button startIcon={<Add />} variant="contained" onClick={onAdd}>Add team</Button>
        </div>
        <EmptyState title="No response teams recorded" detail="Add verified teams before making assignments. No sample teams are preloaded." action={<Button onClick={onAdd}>Create first team</Button>} />
      </Paper>
    );
  }
  return (
    <Paper className="sos-panel sos-teams-panel" elevation={0}>
      <div className="sos-panel-heading">
        <div><Typography component="h2">Response teams</Typography><Typography component="p">Availability and assignments currently recorded in the system.</Typography></div>
        <Button startIcon={<Add />} variant="contained" onClick={onAdd}>Add team</Button>
      </div>
      <div className="sos-team-table-wrap">
        <table className="sos-team-table">
          <thead><tr><th>Team</th><th>Department</th><th>Type</th><th>Availability</th><th>Current assignment</th><th>Manage</th></tr></thead>
          <tbody>
            {teams.map((team) => (
              <tr key={team._id}>
                <td><strong>{team.name}</strong>{team.contact && <small>{team.contact}</small>}</td>
                <td>{team.department}</td>
                <td>{team.type.replaceAll("_", " ")}</td>
                <td><Chip size="small" label={statusName(team.availability)} color={team.availability === "available" ? "success" : team.availability === "busy" ? "warning" : "default"} /></td>
                <td>{team.currentSOS ? `${categoryName(team.currentSOS.alertType)} · ${statusName(team.currentSOS.status)}` : "None"}</td>
                <td>
                  <FormControl size="small" sx={{ minWidth: 130 }}>
                    <InputLabel id={`availability-${team._id}`}>Set status</InputLabel>
                    <Select
                      labelId={`availability-${team._id}`}
                      label="Set status"
                      value={team.availability === "busy" ? "busy" : team.availability}
                      disabled={busy || Boolean(team.currentSOS)}
                      onChange={(event) => onAvailabilityChange(team, event.target.value)}
                    >
                      <MenuItem value="available">Available</MenuItem>
                      <MenuItem value="offline">Offline</MenuItem>
                      {team.availability === "busy" && <MenuItem value="busy" disabled>Busy (assigned)</MenuItem>}
                    </Select>
                  </FormControl>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Paper>
  );
}

export default function SOSRequests() {
  const location = useLocation();
  const view = location.pathname.split("/")[2] || "requests";
  const { dark } = useContext(ThemeContext);
  const compactLayout = useMediaQuery("(max-width: 1399px)");
  const mobileLayout = useMediaQuery("(max-width: 767px)");
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [mapData, setMapData] = useState({ incidents: [], facilities: [], teams: [] });
  const [teams, setTeams] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [incident, setIncident] = useState(null);
  const [timelineData, setTimelineData] = useState({ timeline: [], workflow: [], reviews: [] });
  const [filters, setFilters] = useState({
    search: "",
    priority: "all",
    status: view === "history" ? "resolved" : view === "incidents" ? "all" : view === "alerts" ? "all" : "active",
    category: "all",
    from: "",
    to: "",
    sort: "urgency",
  });
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [highlightedId, setHighlightedId] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState(0);
  const [dialog, setDialog] = useState("");
  const [priorityDraft, setPriorityDraft] = useState("");
  const [statusDraft, setStatusDraft] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [teamNote, setTeamNote] = useState("");
  const [selectedTeam, setSelectedTeam] = useState("");
  const [evidencePreview, setEvidencePreview] = useState(null);
  const detailsRequest = useRef(0);
  const mainRef = useRef(null);

  useEffect(() => {
    setPage(1);
    setFilters((current) => ({
      ...current,
      status: view === "history" ? "resolved" : view === "incidents" || view === "alerts" ? "all" : "active",
    }));
    setSelectedId("");
    setIncident(null);
  }, [view]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setFilters((current) => ({ ...current, search: searchInput.trim() }));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const query = useMemo(() => ({
    page,
    limit: 20,
    view: view === "alerts" ? "alerts" : "sos",
    ...filters,
  }), [filters, page, view]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    const [listResult, statsResult, mapResult, teamsResult] = await Promise.allSettled([
      fetchSOSRequests(query),
      fetchSOSStatistics(),
      fetchSOSMapData(),
      fetchResponseTeams(),
    ]);

    if (listResult.status === "fulfilled") {
      const { items: nextItems, total, page: currentPage, pageSize } = listResult.value;
      setItems(Array.isArray(nextItems) ? nextItems : []);
      setPageCount(Math.max(1, Math.ceil((total || 0) / (pageSize || 20))));
      setPage(currentPage || 1);
      setLastUpdated(new Date());
    } else {
      console.error("SOS list request failed:", listResult.reason);
      const message = listResult.reason?.response?.data?.message || "Unable to load SOS requests.";
      setError(message);
      toast.error(message);
    }

    if (statsResult.status === "fulfilled") setStats(statsResult.value);
    else console.error("SOS statistics request failed:", statsResult.reason);

    if (mapResult.status === "fulfilled") setMapData(mapResult.value);
    else {
      console.error("SOS map request failed:", mapResult.reason);
      toast.error(mapResult.reason?.response?.data?.message || "Unable to load emergency map data.");
    }

    if (teamsResult.status === "fulfilled") setTeams(teamsResult.value);
    else console.error("Response team request failed:", teamsResult.reason);
    setLoading(false);
  }, [query]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  useEffect(() => {
    if (!selectedId) {
      setIncident(null);
      setTimelineData({ timeline: [], workflow: [], reviews: [] });
      setDetailsLoading(false);
      return undefined;
    }
    const requestId = ++detailsRequest.current;
    setDetailsLoading(true);
    Promise.all([fetchSOSDetails(selectedId), fetchSOSTimeline(selectedId)])
      .then(([nextIncident, nextTimeline]) => {
        if (requestId !== detailsRequest.current) return;
        setIncident(nextIncident);
        setTimelineData(nextTimeline);
        setPriorityDraft(nextIncident.priority || "medium");
        setStatusDraft(normalizeStatus(nextIncident.status));
      })
      .catch((requestError) => {
        if (requestId !== detailsRequest.current) return;
        console.error("SOS details request failed:", requestError);
        toast.error(requestError.response?.data?.message || "Unable to load SOS details.");
      })
      .finally(() => {
        if (requestId === detailsRequest.current) setDetailsLoading(false);
      });
    return () => {
      detailsRequest.current += 1;
    };
  }, [selectedId, refreshKey]);

  const handleSocketEvent = useCallback((eventName, payload) => {
    if (eventName === "sos:stats") {
      setStats(payload);
      return;
    }
    if (eventName === "sos:new") {
      const id = String(payload?._id || "");
      setHighlightedId(id);
      toast.info("New SOS request received.");
      window.setTimeout(() => setHighlightedId(""), 3000);
    }
    if (eventName === "sos:deleted" && String(payload) === selectedId) {
      setSelectedId("");
    }
    setRefreshKey((current) => current + 1);
  }, [selectedId]);
  const { connected, connectionError } = useSOSSocket(handleSocketEvent);

  const selectIncident = (id) => {
    if (String(id) !== selectedId) setIncident(null);
    setSelectedId(String(id));
    setDetailsOpen(true);
    if (mobileLayout) setMobileTab(2);
  };

  const refresh = () => setRefreshKey((current) => current + 1);

  const runMutation = async (operation, successMessage) => {
    if (!incident?._id || busy) return false;
    setBusy(true);
    try {
      const updated = await operation(incident._id);
      if (updated?._id) setIncident(updated);
      toast.success(successMessage);
      setRefreshKey((current) => current + 1);
      if (updated?.timeline) setTimelineData((current) => ({ ...current, timeline: updated.timeline }));
      return true;
    } catch (requestError) {
      console.error("SOS action failed:", requestError);
      toast.error(requestError.response?.data?.message || "The SOS action could not be completed.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleAcknowledge = () => runMutation(acknowledgeSOS, "SOS acknowledged.");
  const handleStatusUpdate = () => runMutation((id) => updateSOSStatus(id, statusDraft), "Incident status updated.");
  const handlePriorityUpdate = () => runMutation((id) => updateSOSPriority(id, priorityDraft), "Incident priority updated.");

  const handleAssessment = async () => {
    if (!incident?._id || busy) return;
    setBusy(true);
    try {
      const result = await assessSOS(incident._id);
      setIncident((current) => current ? {
        ...current,
        aiAssessment: result.assessment,
        workflowEvents: [...(current.workflowEvents || []), ...result.workflow],
      } : current);
      setTimelineData((current) => ({ ...current, workflow: [...(current.workflow || []), ...result.workflow] }));
      toast.success(result.assessment.mode === "llama-rag-advisory" ? "Cortex advisory assessment completed." : "Rule-based advisory returned; live AI or evidence was unavailable.");
    } catch (requestError) {
      console.error("SOS assessment failed:", requestError);
      toast.error(requestError.response?.data?.message || "Unable to run the advisory assessment.");
    } finally {
      setBusy(false);
    }
  };

  const handleReview = async (decision, note) => {
    if (!incident?._id || busy) return;
    setBusy(true);
    try {
      await reviewSOSAssessment(incident._id, decision, note);
      const next = await fetchSOSTimeline(incident._id);
      setTimelineData(next);
      setIncident((current) => current ? { ...current, workflowEvents: next.workflow } : current);
      toast.success("Administrator review recorded.");
    } catch (requestError) {
      console.error("SOS review failed:", requestError);
      toast.error(requestError.response?.data?.message || "Unable to record the assessment review.");
    } finally {
      setBusy(false);
    }
  };

  const handleAddNote = async () => {
    if (!noteDraft.trim()) return toast.error("Enter a note before saving.");
    const saved = await runMutation((id) => addSOSNote(id, noteDraft.trim()), "Internal note added to the timeline.");
    if (!saved) return;
    setNoteDraft("");
    setDialog("");
  };

  const handleRequestInformation = async () => {
    if (!noteDraft.trim()) return toast.error("Describe the information requested.");
    const saved = await runMutation(
      (id) => requestSOSInformation(id, noteDraft.trim()),
      "Information request recorded for administrator follow-up.",
    );
    if (!saved) return;
    setNoteDraft("");
    setDialog("");
  };

  const handleAssign = async () => {
    if (!incident?._id || !selectedTeam || !canAssignIncident(incident)) return;
    setBusy(true);
    try {
      const updated = await assignResponseTeam(incident._id, selectedTeam, teamNote);
      setIncident(updated);
      setDialog("");
      setTeamNote("");
      setSelectedTeam("");
      setRefreshKey((current) => current + 1);
      toast.success("Response team assigned.");
    } catch (requestError) {
      console.error("Response team assignment failed:", requestError);
      toast.error(requestError.response?.data?.message || "Unable to assign the response team.");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateTeam = async (team) => {
    setBusy(true);
    try {
      const created = await createResponseTeam(team);
      setTeams((current) => [...current, created]);
      if (canAssignIncident(incident)) {
        setSelectedTeam(created._id);
        setDialog("assign-team");
      } else {
        setDialog("");
      }
      toast.success("Response team added.");
    } catch (requestError) {
      console.error("Response team creation failed:", requestError);
      toast.error(requestError.response?.data?.message || "Unable to add response team.");
    } finally {
      setBusy(false);
    }
  };

  const handleAvailabilityChange = async (team, availability) => {
    setBusy(true);
    try {
      const updated = await updateResponseTeam(team._id, { availability });
      setTeams((current) => current.map((item) => item._id === updated._id ? updated : item));
      toast.success(`Team marked ${availability}.`);
    } catch (requestError) {
      console.error("Response team availability update failed:", requestError);
      toast.error(requestError.response?.data?.message || "Unable to update team availability.");
    } finally {
      setBusy(false);
    }
  };

  const pageTitle = view === "history"
    ? "Emergency History"
    : view === "teams"
      ? "Response Teams"
      : view === "alerts"
        ? "Disaster Alerts"
        : view === "incidents"
          ? "Incident Reports"
          : "SOS Requests";
  const normalizedIncidentStatus = normalizeStatus(incident?.status);
  const selectedIsActive = canAssignIncident(incident);
  const markerIncidents = ["alerts", "history"].includes(view) ? [] : mapData.incidents || [];
  const currentTimeline = timelineData.timeline?.length ? timelineData.timeline : incident?.timeline || [];
  const currentWorkflow = timelineData.workflow?.length ? timelineData.workflow : incident?.workflowEvents || [];
  const coordinates = incident?.location?.coordinates;
  const selectedLatLng = Array.isArray(coordinates) && coordinates.length === 2
    ? `${coordinates[1].toFixed(6)}, ${coordinates[0].toFixed(6)}`
    : "Not recorded";
  const allowedNextStatuses = incident
    ? TRANSITIONS[normalizedIncidentStatus] || []
    : [];

  const renderDetails = (insideDrawer = false) => (
    <div className={`sos-details-panel${insideDrawer ? " sos-details-panel--drawer" : ""}`}>
      {detailsLoading ? (
        <div className="sos-details-loading">
          <Skeleton variant="rounded" height={72} />
          <Skeleton variant="text" />
          <Skeleton variant="text" />
          <Skeleton variant="rounded" height={180} />
        </div>
      ) : !incident ? (
        <EmptyState title="Select an SOS request" detail="Choose a report from the live list or map to review its details and actions." />
      ) : (
        <>
          <Paper className="sos-detail-section sos-detail-overview" elevation={0}>
            <div className="sos-detail-title">
              <Avatar className={`sos-detail-avatar sos-detail-avatar--${incident.priority || "unknown"}`}><Emergency /></Avatar>
              <div>
                <Typography component="h2">{categoryName(incident.alertType)}</Typography>
                <Typography component="p">{incidentCode(incident._id)}</Typography>
              </div>
              {insideDrawer && <IconButton aria-label="Close incident details" onClick={() => setDetailsOpen(false)}><Close /></IconButton>}
            </div>
            <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1.5 }}>
              <PriorityChip priority={incident.priority} />
              <StatusChip status={incident.status} />
            </Stack>
            <Typography className="sos-detail-description">{incident.message || "No citizen description was provided."}</Typography>
            {incident.informationRequestedAt && (
              <Alert severity="info" icon={<InfoOutlined />} sx={{ mt: 1.5 }}>
                Follow-up request recorded {formatTime(incident.informationRequestedAt)}. This system does not currently deliver citizen messages.
              </Alert>
            )}
          </Paper>

          <Paper className="sos-detail-section" elevation={0}>
            <Typography component="h3">Incident information</Typography>
            <dl className="sos-detail-grid">
              <div><dt>Reported</dt><dd>{formatTime(incident.createdAt)}</dd></div>
              <div><dt>Last updated</dt><dd>{formatTime(incident.updatedAt)}</dd></div>
              <div><dt>Location</dt><dd>{incident.locationLabel || (coordinates ? "Citizen GPS location" : "Not recorded")}</dd></div>
              <div><dt>GPS coordinates</dt><dd>{selectedLatLng}</dd></div>
              <div><dt>Location accuracy</dt><dd>{Number.isFinite(incident.locationAccuracyM) ? `±${Math.round(incident.locationAccuracyM)} m` : "Not provided"}</dd></div>
              <div><dt>Last location update</dt><dd>{formatTime(incident.locationUpdatedAt)}</dd></div>
              {incident.assignedTeam && <div><dt>Assigned team</dt><dd>{incident.assignedTeam.name} · {incident.assignedTeam.department}</dd></div>}
            </dl>
            <Button
              size="small"
              variant="outlined"
              startIcon={<MapOutlined />}
              disabled={!coordinates}
              onClick={() => {
                document.getElementById("sos-map-panel")?.scrollIntoView({ behavior: "smooth", block: "center" });
                if (mobileLayout) setMobileTab(1);
              }}
            >
              View on map
            </Button>
          </Paper>

          <Paper className="sos-detail-section" elevation={0}>
            <Typography component="h3">Reporter information</Typography>
            <dl className="sos-detail-grid">
              <div><dt>Citizen</dt><dd>{incident.name || "Not recorded"}</dd></div>
              <div><dt>Phone</dt><dd>{incident.phone || "Not recorded"}</dd></div>
              <div><dt>Account verification</dt><dd>Not recorded by the current citizen SOS API</dd></div>
            </dl>
            {incident.phone ? (
              <Button component="a" href={`tel:${incident.phone}`} startIcon={<Phone />} variant="outlined" size="small">
                Contact reporter
              </Button>
            ) : (
              <Tooltip title="No phone number was provided with this report.">
                <span><Button disabled startIcon={<Phone />} size="small">Contact reporter</Button></span>
              </Tooltip>
            )}
          </Paper>

          <Paper className="sos-detail-section" elevation={0}>
            <div className="sos-section-heading">
              <div><Typography component="h3">Attached evidence</Typography><Typography component="p">Evidence is shown only when supplied with the report.</Typography></div>
            </div>
            {incident.evidence?.length ? (
              <div className="sos-evidence-grid">
                {incident.evidence.map((file, index) => {
                  const isImage = (file.mimeType || "").startsWith("image/");
                  return (
                    <button
                      type="button"
                      key={`${file.url}-${index}`}
                      className="sos-evidence-item"
                      onClick={() => setEvidencePreview(file)}
                    >
                      {isImage ? <img src={file.url} alt={file.fileName || `Incident evidence ${index + 1}`} /> : <span><ReportProblem />{file.fileName || "Evidence file"}</span>}
                    </button>
                  );
                })}
              </div>
            ) : <Typography className="sos-muted">No attachments were submitted with this SOS request.</Typography>}
          </Paper>

          <Paper className="sos-detail-section sos-actions-section" elevation={0}>
            <Typography component="h3">Incident actions</Typography>
            <Stack spacing={1.25}>
              {incident.source === "user" && normalizedIncidentStatus === "pending" && (
                <Button variant="contained" onClick={handleAcknowledge} disabled={busy} startIcon={<CheckCircleOutline />}>
                  Acknowledge SOS
                </Button>
              )}
              {selectedIsActive && (
                <Button variant="outlined" onClick={() => { setSelectedTeam(""); setDialog("assign-team"); }} disabled={busy} startIcon={<AssignmentInd />}>
                  {incident.assignedTeam ? "Reassign response team" : "Assign response team"}
                </Button>
              )}
              {allowedNextStatuses.length > 0 && (
                <Stack direction="row" alignItems="center" gap={1}>
                  <FormControl size="small" fullWidth>
                    <InputLabel id="sos-next-status-label">New status</InputLabel>
                    <Select
                      labelId="sos-next-status-label"
                      label="New status"
                      value={allowedNextStatuses.includes(statusDraft) ? statusDraft : ""}
                      onChange={(event) => setStatusDraft(event.target.value)}
                    >
                      {allowedNextStatuses.map((status) => <MenuItem key={status} value={status}>{statusName(status)}</MenuItem>)}
                    </Select>
                  </FormControl>
                  <Button variant="outlined" disabled={busy || !allowedNextStatuses.includes(statusDraft)} onClick={() => statusDraft === "resolved" ? setDialog("resolve") : handleStatusUpdate()}>
                    Update
                  </Button>
                </Stack>
              )}
              <FormControl size="small" fullWidth>
                <InputLabel id="sos-priority-label">Priority</InputLabel>
                <Select labelId="sos-priority-label" label="Priority" value={priorityDraft} onChange={(event) => setPriorityDraft(event.target.value)}>
                  {PRIORITIES.map((priority) => <MenuItem key={priority} value={priority}>{statusName(priority)}</MenuItem>)}
                </Select>
              </FormControl>
              <Button variant="outlined" disabled={busy || priorityDraft === incident.priority} onClick={handlePriorityUpdate}>
                Save priority
              </Button>
              <Stack direction="row" gap={1}>
                <Button size="small" variant="text" onClick={() => { setNoteDraft(""); setDialog("note"); }} disabled={busy}>Add internal note</Button>
                <Button size="small" variant="text" onClick={() => { setNoteDraft(""); setDialog("request-info"); }} disabled={busy}>Request information</Button>
              </Stack>
            </Stack>
            <Typography className="sos-muted sos-action-note">
              Information requests are recorded for follow-up; no citizen messaging service is connected.
            </Typography>
          </Paper>

          <AssessmentCard
            incident={{ ...incident, workflowEvents: currentWorkflow }}
            busy={busy}
            onAssess={handleAssessment}
            onReview={handleReview}
          />
          <IncidentTimeline timeline={currentTimeline} reviews={timelineData.reviews || []} />
        </>
      )}
    </div>
  );

  const onMapSelect = (id) => selectIncident(id);

  const renderListPanel = () => (
    <Paper className="sos-panel sos-live-panel" elevation={0}>
      <div className="sos-panel-heading">
        <div>
          <Typography component="h2">
            {view === "alerts" ? "Disaster alerts" : view === "history" ? "Resolved emergencies" : "Live SOS requests"}
          </Typography>
          <Typography component="p">{loading ? "Updating emergency feed…" : `${items.length} shown · ${items.filter((item) => item.status === "pending").length} awaiting acknowledgement`}</Typography>
        </div>
        <Tooltip title="Refresh SOS requests">
          <span><IconButton aria-label="Refresh SOS requests" onClick={refresh} disabled={loading}><Refresh /></IconButton></span>
        </Tooltip>
      </div>
      <div className="sos-filter-grid">
        <TextField
          size="small"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="ID, location or category"
          inputProps={{ "aria-label": "Search SOS requests" }}
          InputProps={{ startAdornment: <Search fontSize="small" /> }}
          className="sos-filter-search"
        />
        <FormControl size="small">
          <InputLabel id="sos-priority-filter-label">Priority</InputLabel>
          <Select labelId="sos-priority-filter-label" label="Priority" value={filters.priority} onChange={(event) => { setPage(1); setFilters((current) => ({ ...current, priority: event.target.value })); }}>
            <MenuItem value="all">All priorities</MenuItem>
            {PRIORITIES.map((priority) => <MenuItem key={priority} value={priority}>{statusName(priority)}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl size="small">
          <InputLabel id="sos-status-filter-label">Status</InputLabel>
          <Select labelId="sos-status-filter-label" label="Status" value={filters.status} onChange={(event) => { setPage(1); setFilters((current) => ({ ...current, status: event.target.value })); }}>
            <MenuItem value="active">Active requests</MenuItem>
            <MenuItem value="all">All statuses</MenuItem>
            {STATUSES.map((status) => <MenuItem key={status} value={status}>{statusName(status)}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl size="small">
          <InputLabel id="sos-category-filter-label">Category</InputLabel>
          <Select labelId="sos-category-filter-label" label="Category" value={filters.category} onChange={(event) => { setPage(1); setFilters((current) => ({ ...current, category: event.target.value })); }}>
            <MenuItem value="all">All categories</MenuItem>
            {CATEGORIES.map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
          </Select>
        </FormControl>
        <TextField
          size="small"
          type="date"
          label="From"
          value={filters.from}
          onChange={(event) => { setPage(1); setFilters((current) => ({ ...current, from: event.target.value })); }}
          InputLabelProps={{ shrink: true }}
        />
        <TextField
          size="small"
          type="date"
          label="To"
          value={filters.to}
          onChange={(event) => { setPage(1); setFilters((current) => ({ ...current, to: event.target.value })); }}
          InputLabelProps={{ shrink: true }}
        />
        <FormControl size="small">
          <InputLabel id="sos-sort-label">Sort</InputLabel>
          <Select labelId="sos-sort-label" label="Sort" value={filters.sort} onChange={(event) => { setPage(1); setFilters((current) => ({ ...current, sort: event.target.value })); }}>
            <MenuItem value="urgency">Urgency</MenuItem>
            <MenuItem value="latest">Latest first</MenuItem>
          </Select>
        </FormControl>
      </div>
      {error && <Alert severity="error" sx={{ m: 1.5 }}>{error}</Alert>}
      <div className="sos-request-list" aria-live="polite">
        {loading ? (
          Array.from({ length: 4 }, (_, index) => <Skeleton key={index} variant="rounded" height={142} sx={{ mb: 1.25 }} />)
        ) : items.length ? (
          items.map((item) => (
            <SOSRequestCard
              key={item._id}
              incident={item}
              selected={String(selectedId) === String(item._id)}
              highlighted={highlightedId === String(item._id)}
              onSelect={selectIncident}
            />
          ))
        ) : (
          <EmptyState
            title={view === "alerts" ? "No disaster alerts found" : "No SOS requests found"}
            detail={filters.search || filters.priority !== "all" || filters.category !== "all"
              ? "Try changing the filters or date range."
              : "New citizen reports will appear here when the service receives them."}
          />
        )}
      </div>
      {pageCount > 1 && (
        <div className="sos-pagination">
          <Typography component="span">Page {page} of {pageCount}</Typography>
          <Pagination count={pageCount} page={page} onChange={(_event, value) => setPage(value)} size="small" />
        </div>
      )}
    </Paper>
  );

  const renderMapPanel = () => (
    <Paper className="sos-panel sos-map-panel" elevation={0}>
      <div className="sos-panel-heading">
        <div>
          <Typography component="h2">SOS location map</Typography>
          <Typography component="p">Citizen coordinates are visible only to signed-in administrators.</Typography>
        </div>
        <Chip size="small" icon={<LocationOn />} label={`${markerIncidents.length} mapped active`} variant="outlined" />
      </div>
      {markerIncidents.length === 0 && !loading && (
        <Alert severity="info" className="sos-map-empty-alert">
          No active SOS report has valid coordinates. No incident locations are estimated or fabricated.
        </Alert>
      )}
      <SOSLocationMap
        incidents={markerIncidents}
        facilities={mapData.facilities || []}
        teams={mapData.teams || []}
        selectedId={selectedId}
        onSelect={onMapSelect}
      />
      <div className="sos-map-source-note">
        <InfoOutlined fontSize="small" />
        <span>Only valid incident GPS, verified civic directory locations and explicitly authorized team locations are plotted.</span>
      </div>
    </Paper>
  );

  const header = (
    <section
      className="sos-hero"
      style={{ "--sos-hero-image": `url("${WAYANAD_HERO_IMAGE}")` }}
    >
      <Breadcrumbs className="sos-breadcrumb" aria-label="Breadcrumb">
        <Link to="/sos">Emergency &amp; Safety</Link>
        <Typography>{pageTitle}</Typography>
      </Breadcrumbs>
      <div className="sos-hero__row">
        <div className="sos-hero__title">
          <Avatar className="sos-hero__icon"><Emergency /></Avatar>
          <div>
            <Typography component="h1">{pageTitle}</Typography>
            <Typography component="p">
              {view === "teams"
                ? "Coordinate verified response teams and current availability."
                : "Real-time emergency requests from citizens across Wayanad."}
            </Typography>
          </div>
        </div>
        <div className="sos-hero__actions">
          <Chip
            className={connected ? "sos-connection-chip is-connected" : "sos-connection-chip"}
            icon={connected ? <CheckCircleOutline /> : <ErrorOutline />}
            label={connected ? "Live updates connected" : "Reconnecting"}
            title={connectionError || undefined}
          />
          <span className="sos-updated-at">{lastUpdated ? `Updated ${formatTime(lastUpdated, { dateStyle: "short" })}` : "Waiting for data"}</span>
          <Tooltip title="Refresh all emergency data">
            <span><IconButton aria-label="Refresh emergency data" onClick={refresh} disabled={loading} className="sos-hero-refresh"><Refresh /></IconButton></span>
          </Tooltip>
        </div>
      </div>
    </section>
  );

  const statCards = (
    <div className="sos-stats-grid">
      <StatCard title="Active SOS" value={stats?.activeSos ?? "—"} detail="Open citizen incidents" icon={<Emergency />} tone="critical" />
      <StatCard title="In Progress" value={stats?.inProgress ?? "—"} detail="Acknowledged or dispatched" icon={<AccessTime />} tone="warning" />
      <StatCard title="Resolved This Month" value={stats?.resolvedThisMonth ?? "—"} detail="Recorded this calendar month" icon={<CheckCircleOutline />} tone="success" />
      <StatCard
        title="Response Teams Online"
        value={stats?.onlineTrackingConfigured ? stats.responseTeamsOnline : "—"}
        detail={stats?.onlineTrackingConfigured ? `${stats.responseTeamsOnline} reporting online` : `${stats?.teamsAvailable ?? 0} available · live check-ins not configured`}
        icon={<NotificationsActive />}
        tone="info"
        unavailable={!stats?.onlineTrackingConfigured}
      />
    </div>
  );

  return (
    <Box className="sos-shell" data-theme={dark ? "dark" : "light"}>
      <Sidebar alertCount={stats?.unacknowledgedSos || 0} />
      <Topbar title="SOS Requests" notifCount={stats?.unacknowledgedSos || 0} searchPlaceholder="Search emergency records..." />
      <Box component="main" className="sos-main">
        <Toolbar />
        <div className="sos-content" ref={mainRef}>
          {header}
          {statCards}
          {view === "teams" ? (
            <TeamManagement
              teams={teams}
              onAdd={() => setDialog("add-team")}
              onAvailabilityChange={handleAvailabilityChange}
              busy={busy}
            />
          ) : (
            <>
              {mobileLayout && (
                <Tabs
                  className="sos-mobile-tabs"
                  value={mobileTab}
                  onChange={(_event, value) => setMobileTab(value)}
                  variant="fullWidth"
                  aria-label="Emergency dashboard sections"
                >
                  <Tab label="List" icon={<Emergency />} iconPosition="start" />
                  <Tab label="Map" icon={<MapOutlined />} iconPosition="start" />
                  <Tab label="Details" icon={<InfoOutlined />} iconPosition="start" />
                </Tabs>
              )}
              <div className={`sos-dashboard-grid${view === "alerts" ? " is-alerts-view" : ""}`}>
                <div className={`sos-grid-list${mobileLayout && mobileTab !== 0 ? " is-mobile-hidden" : ""}`}>
                  {renderListPanel()}
                </div>
                <div className={`sos-grid-map${mobileLayout && mobileTab !== 1 ? " is-mobile-hidden" : ""}`}>
                  {renderMapPanel()}
                </div>
                {!compactLayout && (
                  <div className="sos-grid-details">
                    {renderDetails()}
                  </div>
                )}
                {mobileLayout && mobileTab === 2 && (
                  <div className="sos-grid-details">
                    {renderDetails()}
                  </div>
                )}
              </div>
            </>
          )}
          {compactLayout && !mobileLayout && (
            <Drawer
              anchor="right"
              open={detailsOpen && Boolean(selectedId)}
              onClose={() => setDetailsOpen(false)}
              PaperProps={{ className: "sos-detail-drawer-paper" }}
            >
              {renderDetails(true)}
            </Drawer>
          )}
        </div>
      </Box>

      <TeamDialog
        open={dialog === "assign-team"}
        onClose={() => setDialog("")}
        teams={teams}
        selectedTeam={selectedTeam}
        setSelectedTeam={setSelectedTeam}
        note={teamNote}
        setNote={setTeamNote}
        busy={busy}
        onSubmit={handleAssign}
        onAddTeam={() => setDialog("add-team")}
      />
      <AddTeamDialog
        open={dialog === "add-team"}
        onClose={() => setDialog(canAssignIncident(incident) ? "assign-team" : "")}
        onSubmit={handleCreateTeam}
        busy={busy}
      />
      <Dialog open={dialog === "note" || dialog === "request-info"} onClose={() => setDialog("")} fullWidth maxWidth="sm">
        <DialogTitle>{dialog === "note" ? "Add internal note" : "Request more information"}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 1 }}>
            {dialog === "request-info" && <Alert severity="info">This records a follow-up request for administrators. Citizen notifications are not configured, so no message will be sent.</Alert>}
            <TextField
              autoFocus
              fullWidth
              multiline
              minRows={4}
              label={dialog === "note" ? "Internal note" : "Information to request"}
              value={noteDraft}
              onChange={(event) => setNoteDraft(event.target.value)}
              inputProps={{ maxLength: dialog === "note" ? 2000 : 1000 }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog("")} disabled={busy}>Cancel</Button>
          <Button variant="contained" onClick={dialog === "note" ? handleAddNote : handleRequestInformation} disabled={busy || !noteDraft.trim()}>
            {busy ? <CircularProgress size={18} /> : "Record"}
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog open={dialog === "resolve"} onClose={() => setDialog("")} maxWidth="xs" fullWidth>
        <DialogTitle>Resolve this incident?</DialogTitle>
        <DialogContent>
          <Typography>Marking the SOS resolved closes active location sharing. The incident record and timeline remain available for review.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialog("")}>Cancel</Button>
          <Button color="success" variant="contained" disabled={busy} onClick={async () => { if (await handleStatusUpdate()) setDialog(""); }}>Mark resolved</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(evidencePreview)} onClose={() => setEvidencePreview(null)} maxWidth="lg" fullWidth>
        <DialogActions><IconButton aria-label="Close evidence viewer" onClick={() => setEvidencePreview(null)}><Close /></IconButton></DialogActions>
        <DialogContent className="sos-evidence-preview">
          {evidencePreview?.mimeType?.startsWith("image/")
            ? <img src={evidencePreview.url} alt={evidencePreview.fileName || "Emergency evidence"} />
            : <Button component="a" href={evidencePreview?.url} target="_blank" rel="noreferrer">Open evidence file</Button>}
        </DialogContent>
      </Dialog>
    </Box>
  );
}
