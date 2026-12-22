import API from "./api.js";

export async function fetchSOSRequests(params = {}) {
  const { data } = await API.get("/admin/sos", { params });
  return data;
}

export async function fetchSOSStatistics() {
  const { data } = await API.get("/admin/sos/stats");
  return data;
}

export async function fetchSOSMapData() {
  const { data } = await API.get("/admin/sos/map");
  return data;
}

export async function fetchSOSDetails(id) {
  const { data } = await API.get(`/admin/sos/${encodeURIComponent(id)}`);
  return data.incident;
}

export async function fetchSOSTimeline(id) {
  const { data } = await API.get(`/admin/sos/${encodeURIComponent(id)}/timeline`);
  return data;
}

export async function fetchResponseTeams() {
  const { data } = await API.get("/admin/sos/teams");
  return data.teams;
}

export async function acknowledgeSOS(id) {
  const { data } = await API.post(`/admin/sos/${encodeURIComponent(id)}/acknowledge`);
  return data.incident;
}

export async function updateSOSStatus(id, status) {
  const { data } = await API.patch(`/admin/sos/${encodeURIComponent(id)}/status`, { status });
  return data.incident;
}

export async function updateSOSPriority(id, priority) {
  const { data } = await API.patch(`/admin/sos/${encodeURIComponent(id)}/priority`, { priority });
  return data.incident;
}

export async function assignResponseTeam(id, teamId, note = "") {
  const { data } = await API.post(`/admin/sos/${encodeURIComponent(id)}/assign-team`, { teamId, note });
  return data.incident;
}

export async function addSOSNote(id, note) {
  const { data } = await API.post(`/admin/sos/${encodeURIComponent(id)}/notes`, { note });
  return data.incident;
}

export async function requestSOSInformation(id, note) {
  const { data } = await API.post(`/admin/sos/${encodeURIComponent(id)}/request-information`, { note });
  return data.incident;
}

export async function assessSOS(id) {
  const { data } = await API.post(`/admin/sos/${encodeURIComponent(id)}/assessment`);
  return data;
}

export async function reviewSOSAssessment(id, decision, note = "") {
  const { data } = await API.post(`/admin/sos/${encodeURIComponent(id)}/review`, { decision, note });
  return data.review;
}

export async function createResponseTeam(team) {
  const { data } = await API.post("/admin/sos/teams", team);
  return data.team;
}

export async function updateResponseTeam(id, changes) {
  const { data } = await API.patch(`/admin/sos/teams/${encodeURIComponent(id)}`, changes);
  return data.team;
}