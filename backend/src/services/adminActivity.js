import AdminActivity from "../models/AdminActivity.js";

export async function recordAdminActivity(adminId, type, subjectId = null, detail = "") {
  try {
    await AdminActivity.create({ adminId, type, subjectId, detail });
  } catch (error) {
    console.error(`Unable to record admin activity (${type}):`, error);
  }
}
