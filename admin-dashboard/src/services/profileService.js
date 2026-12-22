import API, { API_BASE_URL } from "./api.js";

const backendOrigin = API_BASE_URL.replace(/\/api\/?$/, "");

export function getAdminAssetUrl(path) {
  if (!path) return "";
  if (/^(https?:|data:)/i.test(path)) return path;
  return `${backendOrigin}${path.startsWith("/") ? "" : "/"}${path}`;
}

export async function fetchAdminProfile() {
  const { data } = await API.get("/admin/profile");
  return data;
}

export async function updateAdminProfile(payload) {
  const { data } = await API.put("/admin/profile", payload);
  return data.profile;
}

export async function uploadAdminPhoto(file) {
  const formData = new FormData();
  formData.append("profilePhoto", file);
  const { data } = await API.post("/admin/profile/photo", formData);
  return data.profile;
}

export async function changeAdminPassword(payload) {
  const { data } = await API.put("/admin/profile/password", payload);
  return data;
}

export async function updateAdminPreferences(payload) {
  const { data } = await API.put("/admin/profile/preferences", payload);
  return data.profile;
}
