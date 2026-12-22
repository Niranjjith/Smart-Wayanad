import Alert from "../models/Alert.js";
import ResponseTeam from "../models/ResponseTeam.js";
import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { recordAdminActivity } from "../services/adminActivity.js";
import { broadcastSOSEvent } from "../services/emergencyRealtime.js";
import { canTransitionSOSStatus, isSOSStatus, normalizeSOSStatus } from "../services/emergencyWorkflow.js";

// ----------------------------------------
// CREATE ALERT (User Emergency)
// ----------------------------------------
export async function createAlert(req, res) {
  try {
    const { name, message, lat, lng, phone = "", alertType = "emergency", locationLabel = "", accuracy } = req.body || {};
    if (
      typeof name !== "string" || !name.trim() || name.trim().length > 100 ||
      typeof message !== "string" || !message.trim() || message.trim().length > 2000 ||
      !Number.isFinite(lat) || lat < -90 || lat > 90 ||
      !Number.isFinite(lng) || lng < -180 || lng > 180 ||
      typeof phone !== "string" || phone.length > 32 ||
      typeof locationLabel !== "string" || locationLabel.length > 200 ||
      (accuracy !== undefined && (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100000))
    ) {
      return res.status(400).json({ message: "SOS details or coordinates are invalid." });
    }

    const allowedCategories = [
      "emergency", "earthquake", "tsunami", "flood", "flooding", "landslide", "fire",
      "medical", "medical_emergency", "road_accident", "accident", "road_blockage",
      "wildlife_encounter", "wildlife", "missing_person", "other",
    ];
    if (!allowedCategories.includes(alertType)) {
      return res.status(400).json({ message: "Emergency category is not supported." });
    }

    const locationAccessToken = randomBytes(32).toString("base64url");
    const locationAccessTokenHash = createHash("sha256").update(locationAccessToken).digest("hex");
    const receivedAt = new Date();
    const alert = await Alert.create({
      name: name.trim(),
      phone: phone.trim(),
      message: message.trim(),
      status: "pending",
      alertType,
      source: "user",
      priority: "high",
      locationLabel: locationLabel.trim(),
      locationAccuracyM: accuracy ?? null,
      locationUpdatedAt: receivedAt,
      locationAccessTokenHash,
      location: {
        type: "Point",
        coordinates: [lng, lat],
      },
      timeline: [{
        type: "submitted",
        at: receivedAt,
        actorName: "Citizen",
        note: "SOS report received by the service.",
      }],
    });

    const io = req.app.get("io");
    await broadcastSOSEvent(io, "sos:new", alert);
    if (io) {
      io.emit("alert:new", {
        _id: String(alert._id),
        source: "user",
        alertType: alert.alertType,
        priority: alert.priority,
        status: alert.status,
        createdAt: alert.createdAt,
      });
    }

    return res.status(201).json({
      _id: String(alert._id),
      status: alert.status,
      createdAt: alert.createdAt,
      locationAccessToken,
    });
  } catch (error) {
    console.error("SOS submission failed:", error);
    return res.status(500).json({ message: "Unable to submit SOS request." });
  }
}

// ----------------------------------------
// CREATE ADMIN ALERT (Broadcast)
// ----------------------------------------
export async function createAdminAlert(req, res) {
  try {
    const { message, alertType, priority } = req.body || {};

    // Required validation
    if (!message || !alertType) {
      return res.status(400).json({
        message: "Message and alertType are required",
      });
    }

    // Create the admin alert entry (without location)
    // First create the alert
    const alert = await Alert.create({
      name: "Admin",
      phone: "",
      message,
      status: "active",
      alertType: alertType || "other",
      source: "admin",
      priority: priority || "high",
    });
    
    // Immediately remove location field from database using $unset
    await Alert.findByIdAndUpdate(
      alert._id,
      { $unset: { location: "" } },
      { new: true }
    );
    
    // Reload the alert to get the clean version without location
    const cleanAlert = await Alert.findById(alert._id).lean();
    if (cleanAlert && cleanAlert.location) {
      delete cleanAlert.location;
    }
    
    // Use the clean alert for response
    const finalAlert = cleanAlert || alert;
    await recordAdminActivity(req.admin._id, "public_alert_sent", alert._id, alert.alertType);

    // Emit real-time event to all users
    const io = req.app.get("io");
    if (io) {
      io.emit("alert:new", finalAlert); // For notifications page
      io.emit("admin:alert", finalAlert); // For real-time notifications
    }

    res.status(201).json(finalAlert);
  } catch (err) {
    console.error("❌ createAdminAlert error:", err);
    res.status(500).json({ message: err.message });
  }
}

// ----------------------------------------
// GET ALL ALERTS
// ----------------------------------------
export async function getAlerts(req, res) {
  try {
    const data = await Alert.find().select("-locationAccessTokenHash -reporterUser").sort({ createdAt: -1 });
    res.json(data);
  } catch (err) {
    console.error("❌ getAlerts error:", err);
    res.status(500).json({ message: err.message });
  }
}

// ----------------------------------------
// UPDATE ALERT
// ----------------------------------------
export async function updateAlert(req, res) {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ message: "Alert changes are invalid." });
    }
    const allowedFields = ["status", "priority", "alertType", "message"];
    const changes = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) changes[field] = req.body[field];
    }
    if (Object.keys(changes).length === 0) {
      return res.status(400).json({ message: "No supported alert changes were supplied." });
    }
    const allowedCategories = [
      "emergency", "earthquake", "tsunami", "flood", "flooding", "landslide", "fire",
      "medical", "medical_emergency", "road_accident", "accident", "road_blockage",
      "wildlife_encounter", "wildlife", "missing_person", "other",
    ];
    if (
      (changes.status !== undefined && !isSOSStatus(normalizeSOSStatus(changes.status))) ||
      (changes.priority !== undefined && !["low", "medium", "high", "critical"].includes(changes.priority)) ||
      (changes.alertType !== undefined && !allowedCategories.includes(changes.alertType)) ||
      (changes.message !== undefined && (typeof changes.message !== "string" || !changes.message.trim() || changes.message.trim().length > 2000))
    ) {
      return res.status(400).json({ message: "Alert changes are invalid." });
    }
    if (changes.message) changes.message = changes.message.trim();
    if (changes.status !== undefined) changes.status = normalizeSOSStatus(changes.status);

    const current = await Alert.findById(req.params.id).select("status priority assignedTeam");
    if (!current) return res.status(404).json({ message: "Alert not found" });
    const wasPending = current.status === "pending";
    if (changes.status && !canTransitionSOSStatus(current.status, changes.status)) {
      return res.status(409).json({ message: `Status cannot change from ${current.status} to ${changes.status}.` });
    }
    const timeline = changes.status && changes.status !== current.status
      ? {
          type: changes.status === "acknowledged" ? "acknowledged" : changes.status === "reopened" ? "incident_reopened" : "status_changed",
          at: new Date(),
          actorId: req.admin._id,
          actorName: req.admin.name || req.admin.username,
          status: changes.status,
          note: `Status changed from ${current.status} to ${changes.status}.`,
        }
      : null;
    const timelineEntries = timeline ? [timeline] : [];
    const set = { ...changes };
    if (changes.status === "resolved") set.resolvedAt = new Date();
    if (changes.status === "reopened") set.resolvedAt = null;
    if (changes.status === "acknowledged") set.acknowledgedAt = new Date();
    if (changes.status === "resolved" && current.assignedTeam) {
      set.assignedTeam = null;
      timelineEntries.push({
        type: "team_released",
        at: new Date(),
        actorId: req.admin._id,
        actorName: req.admin.name || req.admin.username,
        note: "Response team released after incident resolution.",
      });
    }
    const update = {
      $set: set,
      ...(timelineEntries.length ? { $push: { timeline: { $each: timelineEntries, $slice: -500 } } } : {}),
    };
    const updated = await Alert.findOneAndUpdate(
      { _id: req.params.id, status: current.status },
      update,
      { new: true, runValidators: true },
    );
    if (!updated) return res.status(409).json({ message: "The alert changed; refresh and try again." });

    if (changes.status === "resolved" && current.assignedTeam) {
      const releasedTeam = await ResponseTeam.findOneAndUpdate(
        { _id: current.assignedTeam, currentSOS: updated._id },
        { $set: { currentSOS: null, availability: "available" } },
        { new: true },
      );
      if (!releasedTeam) {
        console.error("Resolved alert has no matching response team assignment:", updated._id);
      }
    }

    if (wasPending && changes.status && changes.status !== "pending") {
      await recordAdminActivity(req.admin._id, "report_reviewed", updated._id);
    }

    const io = req.app.get("io");
    await broadcastSOSEvent(io, changes.status === "resolved" ? "sos:resolved" : "sos:updated", updated);

    res.json(updated);
  } catch (err) {
    console.error("❌ updateAlert error:", err);
    res.status(500).json({ message: err.message });
  }
}

// ----------------------------------------
// DELETE ALERT
// ----------------------------------------
export async function deleteAlert(req, res) {
  try {
    const deleted = await Alert.findByIdAndDelete(req.params.id);

    if (!deleted) {
      return res.status(404).json({ message: "Alert not found" });
    }

    if (deleted.assignedTeam) {
      const releasedTeam = await ResponseTeam.findOneAndUpdate(
        { _id: deleted.assignedTeam, currentSOS: deleted._id },
        { $set: { currentSOS: null, availability: "available" } },
        { new: true },
      );
      if (!releasedTeam) {
        console.error("Deleted alert has no matching response team assignment:", deleted._id);
      }
    }

    const io = req.app.get("io");
    if (io) io.to("admin:emergency").emit("sos:deleted", String(deleted._id));

    res.json({
      message: "Deleted successfully",
      id: deleted._id,
    });
  } catch (err) {
    console.error("❌ deleteAlert error:", err);
    res.status(500).json({ message: err.message });
  }
}

// ----------------------------------------
// UPDATE LIVE LOCATION (Real-time tracking)
// ----------------------------------------
export async function updateLiveLocation(req, res) {
  try {
    const { lat, lng, alertId, locationAccessToken, accuracy } = req.body || {};
    if (
      !Number.isFinite(lat) || lat < -90 || lat > 90 ||
      !Number.isFinite(lng) || lng < -180 || lng > 180 ||
      typeof alertId !== "string" || !/^[a-f\d]{24}$/i.test(alertId) ||
      typeof locationAccessToken !== "string" || locationAccessToken.length < 32 ||
      (accuracy !== undefined && (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 100000))
    ) {
      return res.status(400).json({ message: "An incident, valid access token and valid coordinates are required." });
    }

    const alert = await Alert.findById(alertId).select("+locationAccessTokenHash status source");
    if (!alert || alert.source !== "user") return res.status(404).json({ message: "SOS request not found." });
    if (!alert.locationAccessTokenHash) return res.status(403).json({ message: "Location sharing is not authorized for this request." });
    const suppliedHash = createHash("sha256").update(locationAccessToken).digest();
    const storedHash = Buffer.from(alert.locationAccessTokenHash, "hex");
    if (suppliedHash.length !== storedHash.length || !timingSafeEqual(suppliedHash, storedHash)) {
      return res.status(403).json({ message: "Location access token is invalid." });
    }
    if (["resolved", "closed", "completed"].includes(alert.status)) {
      return res.status(409).json({ message: "Location sharing has ended for this incident." });
    }

    const locationUpdatedAt = new Date();
    const updated = await Alert.findOneAndUpdate(
      {
        _id: alert._id,
        source: "user",
        locationAccessTokenHash: alert.locationAccessTokenHash,
        status: { $nin: ["resolved", "closed", "completed"] },
      },
      {
        $set: {
          location: { type: "Point", coordinates: [lng, lat] },
          locationAccuracyM: accuracy ?? null,
          locationUpdatedAt,
        },
      },
      { new: true, runValidators: true },
    ).select("_id location locationAccuracyM locationUpdatedAt status");
    if (!updated) {
      return res.status(409).json({ message: "Location sharing has ended for this incident." });
    }

    const io = req.app.get("io");
    if (io) {
      await broadcastSOSEvent(
        io,
        "sos:location-updated",
        updated,
        { updateStatistics: false },
      );
    }
    return res.json({
      success: true,
      location: updated.location,
      accuracy: updated.locationAccuracyM,
      updatedAt: updated.locationUpdatedAt,
    });
  } catch (error) {
    console.error("SOS location update failed:", error);
    return res.status(500).json({ message: "Unable to update the SOS location." });
  }
}
