import API from "./api.js";

export async function fetchSystemSettings() {
  const { data } = await API.get("/admin/settings");
  return data.settings;
}

export async function saveGeneralSettings(general) {
  const { data } = await API.put("/admin/settings/general", { general });
  return data.settings;
}

export async function resetGeneralSettings() {
  const { data } = await API.post("/admin/settings/general/reset");
  return data.settings;
}

export async function saveCortexSettings(cortex) {
  const { data } = await API.put("/admin/settings/cortex", { cortex });
  return data.settings;
}

export async function fetchSystemStatus() {
  const { data } = await API.get("/admin/settings/status");
  return data;
}

export async function fetchAdministratorDirectory() {
  const { data } = await API.get("/admin/settings/users");
  return data;
}

export async function fetchAuditLog(limit = 100) {
  const { data } = await API.get("/admin/settings/audit", { params: { limit } });
  return data.logs;
}
