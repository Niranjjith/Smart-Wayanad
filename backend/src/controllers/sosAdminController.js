import mongoose from "mongoose";
import Alert from "../models/Alert.js";
import CortexReview from "../models/CortexReview.js";
import Location from "../models/Location.js";
import ResponseTeam from "../models/ResponseTeam.js";
import { recordAdminActivity } from "../services/adminActivity.js";
import {
  broadcastSOSEvent,
  getSOSStatistics as fetchSOSStatistics,
} from "../services/emergencyRealtime.js";
import {
  canTransitionSOSStatus,
  createSOSAssessment,
  isSOSStatus,
  normalizeSOSStatus,
  SOS_PRIORITIES,
  SOS_STATUSES,
} from "../services/emergencyWorkflow.js";

const categories = [
  "emergency",
  "earthquake",
  "tsunami",
  "flood",
  "flooding",
  "landslide",
  "fire",
  "medical",
  "medical_emergency",
  "road_accident",
  "accident",
  "road_blockage",
  "wildlife_encounter",
  "wildlife",
  "missing_person",
  "other",
];

const teamTypes = [
  "police",
  "fire_rescue",
  "ambulance",
  "disaster_response",
  "forest_department",
  "medical",
  "authorized_volunteer",
  "other",
];

const listFields = [
  "_id",
  "name",
  "message",
  "status",
  "alertType",
  "priority",
  "source",
  "location",
  "locationLabel",
  "locationAccuracyM",
  "locationUpdatedAt",
  "assignedTeam",
  "createdAt",
  "updatedAt",
  "resolvedAt",
].join(" ");

function isObjectId(value) {
  return typeof value === "string" && /^[a-f\d]{24}$/i.test(value);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function dateBound(value, endOfDay = false) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  if (endOfDay) date.setUTCDate(date.getUTCDate() + 1);
  return date;
}

function timelineEntry(req, type, note = "", extra = {}) {
  return {
    type,
    at: new Date(),
    actorId: req.admin._id,
    actorName: req.admin.name || req.admin.username,
    note,
    ...extra,
  };
}

function respondError(res, error, message) {
  console.error(message, error);
  return res.status(500).json({ message });
}

async function getAlertOrNull(id) {
  if (!isObjectId(id)) return null;
  return Alert.findById(id);
}

async function emitUpdate(req, eventName, alert) {
  await broadcastSOSEvent(req.app.get("io"), eventName, alert);
}

export async function listSOSRequests(req, res) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const filter = { source: req.query.view === "alerts" ? "admin" : "user" };
    const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";

    if (req.query.priority && req.query.priority !== "all") {
      if (!SOS_PRIORITIES.includes(req.query.priority)) {
        return res.status(400).json({ message: "Priority filter is invalid." });
      }
      filter.priority = req.query.priority;
    }
    if (req.query.status && req.query.status !== "all") {
      if (req.query.status === "active") {
        filter.status = { $nin: ["resolved", "closed", "completed"] };
      } else {
        const status = normalizeSOSStatus(req.query.status);
        if (!isSOSStatus(status)) return res.status(400).json({ message: "Status filter is invalid." });
        const legacyStatuses = {
          acknowledged: ["acknowledged", "read"],
          in_progress: ["in_progress", "active"],
          resolved: ["resolved", "closed", "completed"],
        };
        filter.status = { $in: legacyStatuses[status] || [status] };
      }
    }
    if (req.query.category && req.query.category !== "all") {
      if (!categories.includes(req.query.category)) {
        return res.status(400).json({ message: "Category filter is invalid." });
      }
      filter.alertType = req.query.category;
    }

    const from = req.query.from ? dateBound(req.query.from) : null;
    const to = req.query.to ? dateBound(req.query.to, true) : null;
    if ((req.query.from && !from) || (req.query.to && !to)) {
      return res.status(400).json({ message: "Date filters must use YYYY-MM-DD." });
    }
    if (from && to && from >= to) {
      return res.status(400).json({ message: "The start date must be on or before the end date." });
    }
    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = from;
      if (to) filter.createdAt.$lt = to;
    }

    if (search) {
      const escaped = escapeRegex(search);
      const searchTerms = [
        { name: { $regex: escaped, $options: "i" } },
        { message: { $regex: escaped, $options: "i" } },
        { alertType: { $regex: escaped, $options: "i" } },
        { locationLabel: { $regex: escaped, $options: "i" } },
        {
          $expr: {
            $regexMatch: {
              input: { $toString: "$_id" },
              regex: escaped,
              options: "i",
            },
          },
        },
      ];
      if (/^[\d.-]{3,30}$/.test(search)) {
        const coordinate = Number(search);
        if (Number.isFinite(coordinate)) {
          searchTerms.push(
            { "location.coordinates.0": { $gte: coordinate - 0.0001, $lte: coordinate + 0.0001 } },
            { "location.coordinates.1": { $gte: coordinate - 0.0001, $lte: coordinate + 0.0001 } },
          );
        }
      }
      filter.$or = searchTerms;
    }

    const skip = (page - 1) * pageSize;
    const [total, items] = await Promise.all([
      Alert.countDocuments(filter),
      req.query.sort === "urgency"
        ? Alert.aggregate([
            { $match: filter },
            {
              $addFields: {
                _priorityRank: {
                  $switch: {
                    branches: [
                      { case: { $eq: ["$priority", "critical"] }, then: 4 },
                      { case: { $eq: ["$priority", "high"] }, then: 3 },
                      { case: { $eq: ["$priority", "medium"] }, then: 2 },
                      { case: { $eq: ["$priority", "low"] }, then: 1 },
                    ],
                    default: 0,
                  },
                },
              },
            },
            { $sort: { _priorityRank: -1, createdAt: -1 } },
            { $skip: skip },
            { $limit: pageSize },
            {
              $lookup: {
                from: ResponseTeam.collection.name,
                localField: "assignedTeam",
                foreignField: "_id",
                as: "_assignedTeam",
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                message: 1,
                status: 1,
                alertType: 1,
                priority: 1,
                source: 1,
                location: 1,
                locationLabel: 1,
                locationAccuracyM: 1,
                locationUpdatedAt: 1,
                createdAt: 1,
                updatedAt: 1,
                resolvedAt: 1,
                assignedTeam: {
                  $cond: [
                    { $gt: [{ $size: "$_assignedTeam" }, 0] },
                    {
                      $let: {
                        vars: { team: { $arrayElemAt: ["$_assignedTeam", 0] } },
                        in: {
                          _id: "$$team._id",
                          name: "$$team.name",
                          availability: "$$team.availability",
                        },
                      },
                    },
                    null,
                  ],
                },
              },
            },
          ])
        : Alert.find(filter)
          .select(listFields)
          .populate("assignedTeam", "name availability")
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(pageSize)
          .lean(),
    ]);

    return res.json({ items, total, page, pageSize });
  } catch (error) {
    return respondError(res, error, "Unable to load SOS requests.");
  }
}

export async function getSOSStatisticsController(_req, res) {
  try {
    return res.json(await fetchSOSStatistics());
  } catch (error) {
    return respondError(res, error, "Unable to load emergency statistics.");
  }
}

export async function getSOSDetails(req, res) {
  try {
    const alert = await getAlertOrNull(req.params.id);
    if (!alert) return res.status(404).json({ message: "SOS request not found." });
    await alert.populate({
      path: "assignedTeam",
      select: "name department type contact availability currentSOS locationTrackingAuthorized lastKnownLocation locationUpdatedAt",
    });
    return res.json({ incident: alert });
  } catch (error) {
    return respondError(res, error, "Unable to load SOS details.");
  }
}

export async function getSOSMapData(_req, res) {
  try {
    const [incidents, facilities, teams] = await Promise.all([
      Alert.find({
        source: "user",
        status: { $nin: ["resolved", "closed", "completed"] },
        "location.coordinates.0": { $gte: -180, $lte: 180 },
        "location.coordinates.1": { $gte: -90, $lte: 90 },
      })
        .select("_id alertType priority status location locationLabel locationAccuracyM locationUpdatedAt createdAt")
        .lean(),
      Location.find({
        verified: true,
        isActive: true,
        type: { $in: ["hospital", "clinic", "police_station", "fire_station", "rescue_station", "relief_camp"] },
        latitude: { $gte: -90, $lte: 90 },
        longitude: { $gte: -180, $lte: 180 },
      })
        .select("name type address area contact latitude longitude verified updatedAt")
        .limit(500)
        .lean(),
      ResponseTeam.find({
        locationTrackingAuthorized: true,
        "lastKnownLocation.coordinates.0": { $gte: -180, $lte: 180 },
        "lastKnownLocation.coordinates.1": { $gte: -90, $lte: 90 },
      })
        .select("name department availability lastKnownLocation locationUpdatedAt")
        .limit(200)
        .lean(),
    ]);
    return res.json({ incidents, facilities, teams });
  } catch (error) {
    return respondError(res, error, "Unable to load emergency map data.");
  }
}

async function transitionStatus(req, res, alertId, requestedStatus) {
  const status = normalizeSOSStatus(requestedStatus);
  if (!isSOSStatus(status)) return res.status(400).json({ message: "Incident status is invalid." });
  const alert = await getAlertOrNull(alertId);
  if (!alert) return res.status(404).json({ message: "SOS request not found." });
  if (status === alert.status) return res.json({ incident: alert });
  if (!canTransitionSOSStatus(alert.status, status)) {
    return res.status(409).json({
      message: `Status cannot change from ${alert.status} to ${status}.`,
      allowed: SOS_STATUSES.filter((candidate) => canTransitionSOSStatus(alert.status, candidate)),
    });
  }

  const eventType = status === "acknowledged"
    ? "acknowledged"
    : status === "reopened"
      ? "incident_reopened"
      : "status_changed";
  const event = timelineEntry(req, eventType, `Status changed from ${alert.status} to ${status}.`, { status });
  const timelineEvents = [event];
  if (status === "resolved" && alert.assignedTeam) {
    timelineEvents.push(
      timelineEntry(req, "team_released", "Response team released after incident resolution."),
    );
  }
  const changes = {
    status,
    ...(status === "acknowledged" && !alert.acknowledgedAt ? { acknowledgedAt: event.at } : {}),
    ...(status === "resolved" ? { resolvedAt: event.at } : {}),
    ...(status === "reopened" ? { resolvedAt: null } : {}),
    ...(status === "resolved" && alert.assignedTeam ? { assignedTeam: null } : {}),
  };
  const updated = await Alert.findOneAndUpdate(
    { _id: alert._id, status: alert.status },
    { $set: changes, $push: { timeline: { $each: timelineEvents, $slice: -500 } } },
    { new: true, runValidators: true },
  );
  if (!updated) return res.status(409).json({ message: "The SOS status changed; refresh and try again." });

  if (status === "resolved" && alert.assignedTeam) {
    const releasedTeam = await ResponseTeam.findOneAndUpdate(
      { _id: alert.assignedTeam, currentSOS: alert._id },
      { $set: { currentSOS: null, availability: "available" } },
      { new: true },
    );
    if (!releasedTeam) {
      console.error("Resolved SOS has no matching active response team assignment:", alert._id);
    }
  }

  await recordAdminActivity(
    req.admin._id,
    status === "acknowledged" ? "sos_acknowledged" : "sos_status_updated",
    updated._id,
    `Status: ${status}`,
  );
  await emitUpdate(req, status === "resolved" ? "sos:resolved" : "sos:status-changed", updated);
  return res.json({ incident: updated });
}

export async function acknowledgeSOS(req, res) {
  try {
    return await transitionStatus(req, res, req.params.id, "acknowledged");
  } catch (error) {
    return respondError(res, error, "Unable to acknowledge SOS.");
  }
}

export async function updateSOSStatus(req, res) {
  try {
    return await transitionStatus(req, res, req.params.id, req.body?.status);
  } catch (error) {
    return respondError(res, error, "Unable to update SOS status.");
  }
}

export async function updateSOSPriority(req, res) {
  try {
    const { priority } = req.body || {};
    if (!SOS_PRIORITIES.includes(priority)) {
      return res.status(400).json({ message: "Priority must be low, medium, high or critical." });
    }
    const alert = await getAlertOrNull(req.params.id);
    if (!alert) return res.status(404).json({ message: "SOS request not found." });
    if (alert.priority === priority) return res.json({ incident: alert });

    const event = timelineEntry(req, "priority_changed", `Priority changed from ${alert.priority} to ${priority}.`);
    const updated = await Alert.findOneAndUpdate(
      { _id: alert._id, priority: alert.priority },
      { $set: { priority }, $push: { timeline: { $each: [event], $slice: -500 } } },
      { new: true, runValidators: true },
    );
    if (!updated) return res.status(409).json({ message: "Priority changed; refresh and try again." });
    await recordAdminActivity(req.admin._id, "sos_priority_updated", updated._id, `Priority: ${priority}`);
    await emitUpdate(req, "sos:priority-changed", updated);
    return res.json({ incident: updated });
  } catch (error) {
    return respondError(res, error, "Unable to update SOS priority.");
  }
}

async function addIncidentNote(req, res, { requestInformation = false } = {}) {
  const note = typeof req.body?.note === "string" ? req.body.note.trim() : "";
  if (note.length < 3 || note.length > (requestInformation ? 1000 : 2000)) {
    return res.status(400).json({ message: "Enter a note between 3 and the allowed maximum characters." });
  }
  const alert = await getAlertOrNull(req.params.id);
  if (!alert) return res.status(404).json({ message: "SOS request not found." });
  const now = new Date();
  const type = requestInformation ? "information_requested" : "note";
  const entry = timelineEntry(req, type, note);
  const changes = requestInformation
    ? { informationRequestedAt: now, informationRequestNote: note }
    : {};
  const updated = await Alert.findByIdAndUpdate(
    alert._id,
    { $set: changes, $push: { timeline: { $each: [entry], $slice: -500 } } },
    { new: true, runValidators: true },
  );
  if (!updated) return res.status(404).json({ message: "SOS request not found." });
  await recordAdminActivity(
    req.admin._id,
    requestInformation ? "sos_information_requested" : "sos_note_added",
    updated._id,
    requestInformation ? "Information request recorded" : "Internal note added",
  );
  await emitUpdate(req, "sos:updated", updated);
  return res.json({ incident: updated });
}

export async function addSOSNote(req, res) {
  try {
    return await addIncidentNote(req, res);
  } catch (error) {
    return respondError(res, error, "Unable to add incident note.");
  }
}

export async function requestSOSInformation(req, res) {
  try {
    return await addIncidentNote(req, res, { requestInformation: true });
  } catch (error) {
    return respondError(res, error, "Unable to record the information request.");
  }
}

export async function assignResponseTeam(req, res) {
  try {
    const { teamId, note = "" } = req.body || {};
    if (!isObjectId(teamId)) return res.status(400).json({ message: "A valid response team is required." });
    if (typeof note !== "string" || note.length > 1000) {
      return res.status(400).json({ message: "Assignment note is invalid." });
    }
    const alert = await getAlertOrNull(req.params.id);
    if (!alert) return res.status(404).json({ message: "SOS request not found." });
    const status = normalizeSOSStatus(alert.status);
    if (alert.source !== "user" || !isSOSStatus(status) || status === "resolved") {
      return res.status(409).json({ message: "Only active citizen SOS requests can be assigned." });
    }

    const team = await ResponseTeam.findById(teamId);
    if (!team) return res.status(404).json({ message: "Response team not found." });
    const oldTeamId = alert.assignedTeam ? String(alert.assignedTeam) : null;
    if (oldTeamId === String(team._id)) return res.json({ incident: alert, team });
    if (team.availability !== "available" || team.currentSOS) {
      return res.status(409).json({ message: "This response team is not available for assignment." });
    }

    const claimedTeam = await ResponseTeam.findOneAndUpdate(
      { _id: team._id, availability: "available", currentSOS: null },
      { $set: { availability: "busy", currentSOS: alert._id, lastAssignedAt: new Date(), updatedBy: req.admin._id } },
      { new: true },
    );
    if (!claimedTeam) return res.status(409).json({ message: "The response team was assigned elsewhere; refresh and try again." });

    const entry = timelineEntry(
      req,
      oldTeamId ? "team_reassigned" : "team_assigned",
      note.trim() || `Response team ${team.name} assigned.`,
      { teamId: team._id, teamName: team.name },
    );
    const updated = await Alert.findOneAndUpdate(
      {
        _id: alert._id,
        source: "user",
        status: alert.status,
        assignedTeam: oldTeamId ? new mongoose.Types.ObjectId(oldTeamId) : null,
      },
      { $set: { assignedTeam: team._id }, $push: { timeline: { $each: [entry], $slice: -500 } } },
      { new: true, runValidators: true },
    );
    if (!updated) {
      await ResponseTeam.findOneAndUpdate(
        { _id: team._id, currentSOS: alert._id },
        { $set: { currentSOS: null, availability: "available" } },
      );
      return res.status(409).json({ message: "The SOS assignment changed; refresh and try again." });
    }

    if (oldTeamId) {
      await ResponseTeam.findOneAndUpdate(
        { _id: oldTeamId, currentSOS: alert._id },
        { $set: { currentSOS: null, availability: "available" } },
      );
    }
    await updated.populate("assignedTeam", "name department type contact availability currentSOS locationTrackingAuthorized lastKnownLocation locationUpdatedAt");
    await recordAdminActivity(req.admin._id, "sos_team_assigned", updated._id, `Team: ${team.name}`);
    await emitUpdate(req, "sos:team-assigned", updated);
    return res.json({ incident: updated, team: claimedTeam });
  } catch (error) {
    return respondError(res, error, "Unable to assign the response team.");
  }
}

export async function getSOSTimeline(req, res) {
  try {
    const alert = await getAlertOrNull(req.params.id);
    if (!alert) return res.status(404).json({ message: "SOS request not found." });
    const reviews = await CortexReview.find({ alertId: alert._id })
      .select("adminId decision note createdAt")
      .populate("adminId", "name username")
      .sort({ createdAt: 1 })
      .lean();
    return res.json({
      timeline: alert.timeline,
      workflow: alert.workflowEvents,
      reviews: reviews.map((review) => ({
        decision: review.decision,
        note: review.note,
        at: review.createdAt,
        admin: review.adminId?.name || review.adminId?.username || "Administrator",
      })),
    });
  } catch (error) {
    return respondError(res, error, "Unable to load the incident timeline.");
  }
}

export async function assessSOS(req, res) {
  try {
    const alert = await getAlertOrNull(req.params.id);
    if (!alert) return res.status(404).json({ message: "SOS request not found." });
    const { assessment, workflow } = await createSOSAssessment(alert);
    const updated = await Alert.findByIdAndUpdate(
      alert._id,
      {
        $set: { aiAssessment: assessment },
        $push: { workflowEvents: { $each: workflow, $slice: -200 } },
      },
      { new: true, runValidators: true },
    );
    if (!updated) return res.status(404).json({ message: "SOS request no longer exists." });
    await recordAdminActivity(req.admin._id, "sos_ai_assessed", updated._id, `Mode: ${assessment.mode}`);
    await emitUpdate(req, "sos:updated", updated);
    return res.json({ assessment, workflow });
  } catch (error) {
    return respondError(res, error, "Unable to assess this SOS request.");
  }
}

export async function reviewSOSAssessment(req, res) {
  try {
    const { decision, note = "" } = req.body || {};
    if (!["confirmed", "needs_information", "incorrect"].includes(decision)) {
      return res.status(400).json({ message: "Review decision is invalid." });
    }
    if (typeof note !== "string" || note.length > 1000) {
      return res.status(400).json({ message: "Review note must be 1000 characters or fewer." });
    }
    const alert = await getAlertOrNull(req.params.id);
    if (!alert) return res.status(404).json({ message: "SOS request not found." });

    const review = await CortexReview.create({
      alertId: alert._id,
      adminId: req.admin._id,
      decision,
      note: note.trim(),
    });
    await recordAdminActivity(req.admin._id, "sos_review_recorded", alert._id, `Review: ${decision}`);
    await emitUpdate(req, "sos:updated", alert);
    return res.status(201).json({ review });
  } catch (error) {
    return respondError(res, error, "Unable to save the administrator review.");
  }
}

export async function listResponseTeams(_req, res) {
  try {
    const teams = await ResponseTeam.find()
      .populate("currentSOS", "alertType priority status createdAt")
      .sort({ availability: 1, name: 1 })
      .limit(300)
      .lean();
    return res.json({ teams });
  } catch (error) {
    return respondError(res, error, "Unable to load response teams.");
  }
}

export async function createResponseTeam(req, res) {
  try {
    const { name, department, type, contact = "" } = req.body || {};
    if (
      typeof name !== "string" || !name.trim() || name.trim().length > 120 ||
      typeof department !== "string" || !department.trim() || department.trim().length > 120 ||
      !teamTypes.includes(type) ||
      typeof contact !== "string" || contact.length > 80
    ) {
      return res.status(400).json({ message: "Team name, department, type or contact is invalid." });
    }
    const team = await ResponseTeam.create({
      name: name.trim(),
      department: department.trim(),
      type,
      contact: contact.trim(),
      createdBy: req.admin._id,
      updatedBy: req.admin._id,
    });
    await recordAdminActivity(req.admin._id, "response_team_created", team._id, team.name);
    await broadcastSOSEvent(req.app.get("io"), "sos:team-updated", { _id: team._id, team });
    return res.status(201).json({ team });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: "A team with that name and department already exists." });
    return respondError(res, error, "Unable to create the response team.");
  }
}

export async function updateResponseTeam(req, res) {
  try {
    if (!isObjectId(req.params.teamId)) return res.status(400).json({ message: "Response team ID is invalid." });
    const team = await ResponseTeam.findById(req.params.teamId);
    if (!team) return res.status(404).json({ message: "Response team not found." });
    const { name, department, type, contact, availability } = req.body || {};
    const changes = {};
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim() || name.trim().length > 120) {
        return res.status(400).json({ message: "Team name is invalid." });
      }
      changes.name = name.trim();
    }
    if (department !== undefined) {
      if (typeof department !== "string" || !department.trim() || department.trim().length > 120) {
        return res.status(400).json({ message: "Department is invalid." });
      }
      changes.department = department.trim();
    }
    if (type !== undefined) {
      if (!teamTypes.includes(type)) return res.status(400).json({ message: "Team type is invalid." });
      changes.type = type;
    }
    if (contact !== undefined) {
      if (typeof contact !== "string" || contact.length > 80) return res.status(400).json({ message: "Team contact is invalid." });
      changes.contact = contact.trim();
    }
    if (availability !== undefined) {
      if (!["available", "offline"].includes(availability)) {
        return res.status(400).json({ message: "Set availability to available or offline; assignment controls busy status." });
      }
      if (availability === "offline" && team.currentSOS) {
        return res.status(409).json({ message: "A team assigned to an active SOS cannot be marked offline." });
      }
      changes.availability = availability;
    }
    if (!Object.keys(changes).length) return res.status(400).json({ message: "No supported team changes were supplied." });
    changes.updatedBy = req.admin._id;
    const updateFilter = { _id: team._id };
    if (availability !== undefined) updateFilter.currentSOS = null;
    const updated = await ResponseTeam.findOneAndUpdate(
      updateFilter,
      { $set: changes },
      { new: true, runValidators: true },
    );
    if (!updated) return res.status(409).json({ message: "Team assignment changed; refresh and try again." });
    await recordAdminActivity(req.admin._id, "response_team_updated", updated._id, updated.name);
    await broadcastSOSEvent(req.app.get("io"), "sos:team-updated", { _id: updated._id, team: updated });
    return res.json({ team: updated });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ message: "A team with that name and department already exists." });
    return respondError(res, error, "Unable to update the response team.");
  }
}