import { useCallback, useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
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
import { Add, Delete, Edit, Refresh } from "@mui/icons-material";
import { toast } from "react-toastify";
import API from "../services/api.js";
import Sidebar from "../layout/Sidebar.jsx";
import Topbar from "../layout/Topbar.jsx";

const locationTypes = [
  ["hospital", "Hospital"],
  ["clinic", "Clinic"],
  ["taxi", "Taxi"],
  ["helpline", "Helpline"],
  ["hotel", "Hotel / accommodation"],
  ["restaurant", "Restaurant"],
  ["tourist_attraction", "Tourist attraction"],
  ["electrician", "Electrician"],
  ["plumber", "Plumber"],
  ["mechanic", "Mechanic"],
  ["other_service", "Other local service"],
];

const blankSchedule = {
  area: "",
  ward: "",
  collectionDays: "",
  collectionWindow: "",
  contact: "",
  notes: "",
};

const blankLocation = {
  name: "",
  type: "tourist_attraction",
  area: "",
  address: "",
  contact: "",
  website: "",
  bookingUrl: "",
  description: "",
  openingHours: "",
  latitude: "",
  longitude: "",
  verified: false,
};

const missedStatuses = ["pending", "in_progress", "resolved"];
const lostStatuses = ["open", "matched", "closed"];

export default function CommunityServices() {
  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(true);
  const [schedules, setSchedules] = useState([]);
  const [locations, setLocations] = useState([]);
  const [missedReports, setMissedReports] = useState([]);
  const [lostReports, setLostReports] = useState([]);
  const [scheduleDialog, setScheduleDialog] = useState(false);
  const [locationDialog, setLocationDialog] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState(null);
  const [editingLocation, setEditingLocation] = useState(null);
  const [scheduleForm, setScheduleForm] = useState(blankSchedule);
  const [locationForm, setLocationForm] = useState(blankLocation);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [scheduleRes, locationRes, missedRes, lostRes] = await Promise.all([
        API.get("/waste/schedules/admin"),
        API.get("/location/admin"),
        API.get("/waste/missed-pickups"),
        API.get("/lost-found/admin"),
      ]);
      setSchedules(scheduleRes.data || []);
      setLocations(locationRes.data || []);
      setMissedReports(missedRes.data || []);
      setLostReports(lostRes.data || []);
    } catch (error) {
      console.error("Community services load failed:", error);
      toast.error(error.response?.data?.message || "Could not load community services");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openScheduleEditor = (schedule = null) => {
    setEditingSchedule(schedule);
    setScheduleForm(
      schedule
        ? {
            area: schedule.area || "",
            ward: schedule.ward || "",
            collectionDays: (schedule.collectionDays || []).join(", "),
            collectionWindow: schedule.collectionWindow || "",
            contact: schedule.contact || "",
            notes: schedule.notes || "",
          }
        : blankSchedule
    );
    setScheduleDialog(true);
  };

  const saveSchedule = async () => {
    if (
      !scheduleForm.area.trim() ||
      !scheduleForm.collectionWindow.trim() ||
      !scheduleForm.collectionDays.trim()
    ) {
      toast.error("Area, collection days and time are required");
      return;
    }
    const payload = {
      ...scheduleForm,
      collectionDays: scheduleForm.collectionDays
        .split(",")
        .map((day) => day.trim())
        .filter(Boolean),
    };
    setSaving(true);
    try {
      if (editingSchedule) {
        await API.put(`/waste/schedules/${editingSchedule._id}`, payload);
        toast.success("Schedule updated");
      } else {
        await API.post("/waste/schedules", payload);
        toast.success("Schedule added");
      }
      setScheduleDialog(false);
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save schedule");
    } finally {
      setSaving(false);
    }
  };

  const removeSchedule = async (id) => {
    if (!window.confirm("Delete this waste collection schedule?")) return;
    try {
      await API.delete(`/waste/schedules/${id}`);
      setSchedules((items) => items.filter((item) => item._id !== id));
      toast.success("Schedule deleted");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete schedule");
    }
  };

  const openLocationEditor = (location = null) => {
    setEditingLocation(location);
    setLocationForm(
      location ? { ...blankLocation, ...location } : blankLocation
    );
    setLocationDialog(true);
  };

  const saveLocation = async () => {
    if (!locationForm.name.trim() || !locationForm.area.trim()) {
      toast.error("Name and area are required");
      return;
    }
    const payload = {
      ...locationForm,
      latitude: locationForm.latitude === "" ? undefined : Number(locationForm.latitude),
      longitude:
        locationForm.longitude === "" ? undefined : Number(locationForm.longitude),
    };
    setSaving(true);
    try {
      if (editingLocation) {
        await API.put(`/location/${editingLocation._id}`, payload);
        toast.success("Directory listing updated");
      } else {
        await API.post("/location", payload);
        toast.success("Directory listing added");
      }
      setLocationDialog(false);
      await loadData();
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not save listing");
    } finally {
      setSaving(false);
    }
  };

  const removeLocation = async (id) => {
    if (!window.confirm("Delete this directory listing?")) return;
    try {
      await API.delete(`/location/${id}`);
      setLocations((items) => items.filter((item) => item._id !== id));
      toast.success("Listing deleted");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete listing");
    }
  };

  const updateMissedStatus = async (report, status) => {
    try {
      const { data } = await API.put(`/waste/missed-pickups/${report._id}`, {
        status,
      });
      setMissedReports((items) =>
        items.map((item) => (item._id === data._id ? data : item))
      );
      toast.success("Pickup report updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update report");
    }
  };

  const updateLostStatus = async (report, status) => {
    try {
      const { data } = await API.put(`/lost-found/admin/${report._id}`, {
        status,
      });
      setLostReports((items) =>
        items.map((item) => (item._id === data._id ? data : item))
      );
      toast.success("Lost-and-found report updated");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not update report");
    }
  };

  const deleteLostReport = async (id) => {
    if (!window.confirm("Delete this lost-and-found report?")) return;
    try {
      await API.delete(`/lost-found/admin/${id}`);
      setLostReports((items) => items.filter((item) => item._id !== id));
      toast.success("Report deleted");
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not delete report");
    }
  };

  return (
    <Box sx={{ display: "flex", bgcolor: "#f4f6f8", minHeight: "100vh" }}>
      <Sidebar />
      <Box component="main" sx={{ flexGrow: 1, ml: "260px", p: 3 }}>
        <Topbar />
        <Toolbar />
        <Stack
          direction={{ xs: "column", sm: "row" }}
          justifyContent="space-between"
          alignItems={{ xs: "stretch", sm: "center" }}
          spacing={2}
          sx={{ mb: 2 }}
        >
          <Box>
            <Typography variant="h5" fontWeight={700}>
              Community Services
            </Typography>
            <Typography color="text.secondary">
              Manage collection schedules, public directory listings, and resident reports.
            </Typography>
          </Box>
          <Button
            startIcon={<Refresh />}
            onClick={loadData}
            disabled={loading}
            variant="outlined"
          >
            Refresh
          </Button>
        </Stack>

        <Paper sx={{ borderRadius: 2 }}>
          <Tabs
            value={tab}
            onChange={(_, value) => setTab(value)}
            variant="scrollable"
            allowScrollButtonsMobile
          >
            <Tab label={`Waste schedules (${schedules.length})`} />
            <Tab label={`Local & tourist directory (${locations.length})`} />
            <Tab label={`Missed pickups (${missedReports.length})`} />
            <Tab label={`Lost & found (${lostReports.length})`} />
          </Tabs>
        </Paper>

        {loading ? (
          <Box sx={{ display: "grid", placeItems: "center", p: 8 }}>
            <CircularProgress />
          </Box>
        ) : (
          <Box sx={{ mt: 2 }}>
            {tab === 0 && (
              <Paper sx={{ p: 2 }}>
                <Button
                  startIcon={<Add />}
                  variant="contained"
                  onClick={() => openScheduleEditor()}
                  sx={{ mb: 2 }}
                >
                  Add schedule
                </Button>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Area / ward</TableCell>
                      <TableCell>Collection days</TableCell>
                      <TableCell>Time window</TableCell>
                      <TableCell>Contact</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {schedules.map((schedule) => (
                      <TableRow key={schedule._id}>
                        <TableCell>
                          {schedule.area}
                          {schedule.ward ? ` / ${schedule.ward}` : ""}
                        </TableCell>
                        <TableCell>{(schedule.collectionDays || []).join(", ")}</TableCell>
                        <TableCell>{schedule.collectionWindow}</TableCell>
                        <TableCell>{schedule.contact || "—"}</TableCell>
                        <TableCell align="right">
                          <IconButton onClick={() => openScheduleEditor(schedule)}>
                            <Edit />
                          </IconButton>
                          <IconButton onClick={() => removeSchedule(schedule._id)}>
                            <Delete />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                    {schedules.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5}>No schedules configured.</TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </Paper>
            )}

            {tab === 1 && (
              <Paper sx={{ p: 2 }}>
                <Button
                  startIcon={<Add />}
                  variant="contained"
                  onClick={() => openLocationEditor()}
                  sx={{ mb: 2 }}
                >
                  Add directory listing
                </Button>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Name</TableCell>
                      <TableCell>Type</TableCell>
                      <TableCell>Area</TableCell>
                      <TableCell>Contact</TableCell>
                      <TableCell>Verified</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {locations.map((location) => (
                      <TableRow key={location._id}>
                        <TableCell>{location.name}</TableCell>
                        <TableCell>
                          {locationTypes.find(([value]) => value === location.type)?.[1] ||
                            location.type}
                        </TableCell>
                        <TableCell>{location.area || "—"}</TableCell>
                        <TableCell>{location.contact || "—"}</TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={location.verified ? "Verified" : "Unverified"}
                            color={location.verified ? "success" : "default"}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <IconButton onClick={() => openLocationEditor(location)}>
                            <Edit />
                          </IconButton>
                          <IconButton onClick={() => removeLocation(location._id)}>
                            <Delete />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                    {locations.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={6}>
                          No public directory listings configured.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </Paper>
            )}

            {tab === 2 && (
              <ReportTable
                rows={missedReports}
                columns={[
                  ["Area", (row) => `${row.area}${row.ward ? ` / ${row.ward}` : ""}`],
                  ["Address", (row) => row.address],
                  ["Details", (row) => row.details],
                  ["Reported by", (row) => row.reportedBy?.name || "Resident"],
                  ["Contact", (row) => row.reportedBy?.phone || "—"],
                ]}
                statuses={missedStatuses}
                onStatusChange={updateMissedStatus}
              />
            )}

            {tab === 3 && (
              <ReportTable
                rows={lostReports}
                columns={[
                  ["Type", (row) => row.type],
                  ["Item", (row) => row.itemName],
                  ["Category / area", (row) => `${row.category} / ${row.area}`],
                  ["Description", (row) => row.description],
                  ["Reporter", (row) => row.reportedBy?.name || "Resident"],
                  ["Private contact", (row) => row.contactPhone || "Not provided"],
                ]}
                statuses={lostStatuses}
                onStatusChange={updateLostStatus}
                onDelete={(row) => deleteLostReport(row._id)}
              />
            )}
          </Box>
        )}

        <ScheduleDialog
          open={scheduleDialog}
          onClose={() => setScheduleDialog(false)}
          form={scheduleForm}
          setForm={setScheduleForm}
          saving={saving}
          editing={Boolean(editingSchedule)}
          onSave={saveSchedule}
        />
        <LocationDialog
          open={locationDialog}
          onClose={() => setLocationDialog(false)}
          form={locationForm}
          setForm={setLocationForm}
          saving={saving}
          editing={Boolean(editingLocation)}
          onSave={saveLocation}
        />
      </Box>
    </Box>
  );
}

function ReportTable({ rows, columns, statuses, onStatusChange, onDelete }) {
  return (
    <Paper sx={{ p: 2, overflowX: "auto" }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            {columns.map(([label]) => (
              <TableCell key={label}>{label}</TableCell>
            ))}
            <TableCell>Status</TableCell>
            {onDelete && <TableCell align="right">Actions</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row._id}>
              {columns.map(([label, value]) => (
                <TableCell key={label}>{value(row) || "—"}</TableCell>
              ))}
              <TableCell sx={{ minWidth: 150 }}>
                <TextField
                  select
                  size="small"
                  value={row.status}
                  onChange={(event) => onStatusChange(row, event.target.value)}
                >
                  {statuses.map((status) => (
                    <MenuItem key={status} value={status}>
                      {status.replace("_", " ")}
                    </MenuItem>
                  ))}
                </TextField>
              </TableCell>
              {onDelete && (
                <TableCell align="right">
                  <Tooltip title="Delete report">
                    <IconButton onClick={() => onDelete(row)}>
                      <Delete />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              )}
            </TableRow>
          ))}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={columns.length + (onDelete ? 2 : 1)}>
                No reports to review.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Paper>
  );
}

function ScheduleDialog({ open, onClose, form, setForm, saving, editing, onSave }) {
  const set = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));
  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>{editing ? "Edit collection schedule" : "Add collection schedule"}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Area / panchayat" value={form.area} onChange={set("area")} required />
          <TextField label="Ward (optional)" value={form.ward} onChange={set("ward")} />
          <TextField
            label="Collection days (comma-separated)"
            placeholder="Monday, Thursday"
            value={form.collectionDays}
            onChange={set("collectionDays")}
            required
          />
          <TextField
            label="Collection time window"
            placeholder="7:00 AM - 10:00 AM"
            value={form.collectionWindow}
            onChange={set("collectionWindow")}
            required
          />
          <TextField label="Contact" value={form.contact} onChange={set("contact")} />
          <TextField label="Notes" value={form.notes} onChange={set("notes")} multiline rows={2} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button onClick={onSave} variant="contained" disabled={saving}>
          {saving ? <CircularProgress size={20} /> : "Save"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function LocationDialog({ open, onClose, form, setForm, saving, editing, onSave }) {
  const set = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));
  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="md">
      <DialogTitle>{editing ? "Edit directory listing" : "Add directory listing"}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField label="Name" value={form.name} onChange={set("name")} required />
          <TextField select label="Category" value={form.type} onChange={set("type")}>
            {locationTypes.map(([value, label]) => (
              <MenuItem key={value} value={value}>{label}</MenuItem>
            ))}
          </TextField>
          <TextField label="Area / panchayat" value={form.area} onChange={set("area")} required />
          <TextField label="Address" value={form.address} onChange={set("address")} />
          <TextField label="Phone" value={form.contact} onChange={set("contact")} />
          <TextField label="Website URL" value={form.website} onChange={set("website")} />
          <TextField label="Booking URL" value={form.bookingUrl} onChange={set("bookingUrl")} />
          <TextField label="Description" value={form.description} onChange={set("description")} multiline rows={2} />
          <TextField label="Opening hours" value={form.openingHours} onChange={set("openingHours")} />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField label="Latitude" value={form.latitude ?? ""} onChange={set("latitude")} />
            <TextField label="Longitude" value={form.longitude ?? ""} onChange={set("longitude")} />
          </Stack>
          <TextField
            select
            label="Verification"
            value={form.verified ? "true" : "false"}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                verified: event.target.value === "true",
              }))
            }
          >
            <MenuItem value="false">Unverified</MenuItem>
            <MenuItem value="true">Verified</MenuItem>
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button onClick={onSave} variant="contained" disabled={saving}>
          {saving ? <CircularProgress size={20} /> : "Save"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
