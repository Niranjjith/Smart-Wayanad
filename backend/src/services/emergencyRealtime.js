import Alert from "../models/Alert.js";
import ResponseTeam from "../models/ResponseTeam.js";

export const ADMIN_EMERGENCY_ROOM = "admin:emergency";

const activeStatuses = ["pending", "acknowledged", "in_progress", "dispatched", "on_scene", "reopened", "read", "active"];

export async function getSOSStatistics() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const [activeSos, inProgress, resolvedThisMonth, teamsAvailable, unacknowledgedSos] = await Promise.all([
    Alert.countDocuments({ source: "user", status: { $in: activeStatuses } }),
    Alert.countDocuments({
      source: "user",
      status: { $in: ["in_progress", "dispatched", "on_scene", "active"] },
    }),
    Alert.countDocuments({
      source: "user",
      status: "resolved",
      resolvedAt: { $gte: monthStart },
    }),
    ResponseTeam.countDocuments({ availability: "available", currentSOS: null }),
    Alert.countDocuments({ source: "user", status: "pending" }),
  ]);

  return {
    activeSos,
    inProgress,
    resolvedThisMonth,
    teamsAvailable,
    unacknowledgedSos,
    responseTeamsOnline: null,
    onlineTrackingConfigured: false,
    generatedAt: now,
  };
}

export function serializeSOSForAdmin(alert) {
  const value = typeof alert?.toObject === "function" ? alert.toObject() : { ...alert };
  delete value.locationAccessTokenHash;
  delete value.reporterUser;
  return value;
}

export async function broadcastSOSEvent(io, eventName, alert, { updateStatistics = true } = {}) {
  if (!io) return;
  const payload = serializeSOSForAdmin(alert);
  io.to(ADMIN_EMERGENCY_ROOM).emit(eventName, payload);
  if (!updateStatistics) return;
  try {
    const stats = await getSOSStatistics();
    io.to(ADMIN_EMERGENCY_ROOM).emit("sos:stats", stats);
  } catch (error) {
    console.error("Unable to broadcast SOS statistics:", error);
  }
}
