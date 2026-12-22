import mongoose from "mongoose";
import Admin from "../models/Admin.js";
import AdminActivity from "../models/AdminActivity.js";
import SystemSettings from "../models/SystemSettings.js";
import { recordAdminActivity } from "../services/adminActivity.js";
import {
  configureCortexSettings,
  getCortexSettings,
} from "../services/cortex.js";

const landingPages = new Set([
  "/",
  "/alerts",
  "/bus",
  "/climate",
  "/community",
  "/cortex",
  "/cortex-studio",
  "/analytics",
  "/settings",
]);

const generalDefaults = {
  applicationName: "Smart Wayanad Cortex",
  districtName: "Wayanad",
  state: "Kerala",
  contactEmail: "",
  contactPhone: "",
  officeAddress: "",
  description: "",
  language: "en",
  timeZone: "Asia/Kolkata",
  dateFormat: "DD/MM/YYYY",
  timeFormat: "24h",
  defaultLandingPage: "/",
};

const generalFields = Object.keys(generalDefaults);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[0-9+().\-\s]{3,32}$/;
const modelPattern = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/;
const cortexBooleanFields = ["enabled", "retrievalEnabled", "visionEnabled"];
const cortexNumberRanges = {
  temperature: [0, 1],
  maxTokens: [64, 2048],
  contextWindow: [512, 16384],
  timeoutMs: [3000, 90000],
  retrievalLimit: [1, 10],
  similarityThreshold: [0, 1],
  chunkSize: [250, 5000],
  chunkOverlap: [0, 1000],
  maxImageMb: [1, 4],
};

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function settingsFrom(document) {
  return {
    general: { ...generalDefaults, ...(document?.general || {}) },
    cortex: { ...getCortexSettings(), ...(document?.cortex || {}) },
    updatedAt: document?.updatedAt || null,
  };
}

function errorMessage(error) {
  if (error?.name === "ValidationError") return "One or more settings are invalid.";
  if (error?.code === 11000) return "Settings could not be saved because of a duplicate record.";
  return "Unable to complete the settings request.";
}

async function listInstalledModels() {
  const baseUrl = (process.env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/+$/, "");
  const startedAt = Date.now();
  try {
    const response = await fetch(`${baseUrl}/api/tags`, { signal: AbortSignal.timeout(3000) });
    if (!response.ok) {
      return { connected: false, models: [], latencyMs: Date.now() - startedAt };
    }
    const data = await response.json();
    const models = Array.isArray(data.models)
      ? data.models.map((item) => item?.name).filter((name) => typeof name === "string")
      : [];
    return { connected: true, models, latencyMs: Date.now() - startedAt };
  } catch {
    return { connected: false, models: [], latencyMs: Date.now() - startedAt };
  }
}

export async function getAdminSettings(req, res) {
  try {
    const document = await SystemSettings.findOne({ key: "global" }).lean();
    return res.json({ settings: settingsFrom(document) });
  } catch (error) {
    console.error("Unable to load administrator settings:", error);
    return res.status(500).json({ message: errorMessage(error) });
  }
}

export async function updateGeneralSettings(req, res) {
  if (!isRecord(req.body) || !isRecord(req.body.general)) {
    return res.status(400).json({ message: "General settings are invalid." });
  }
  const input = req.body.general;
  if (Object.keys(input).some((key) => !generalFields.includes(key))) {
    return res.status(400).json({ message: "General settings contain unsupported fields." });
  }

  let savedSettings;
  try {
    savedSettings = await SystemSettings.findOne({ key: "global" }).lean();
  } catch (error) {
    console.error("Unable to read existing general administrator settings:", error);
    return res.status(500).json({ message: errorMessage(error) });
  }
  const next = { ...generalDefaults, ...(savedSettings?.general || {}) };
  for (const field of generalFields) {
    if (input[field] === undefined) continue;
    if (typeof input[field] !== "string") {
      return res.status(400).json({ message: `${field} must be text.` });
    }
    next[field] = input[field].trim();
  }
  if (next.applicationName.length < 2 || next.districtName.length < 2 || next.state.length < 2) {
    return res.status(400).json({ message: "Application, district and state names are required." });
  }
  if (next.contactEmail && (next.contactEmail.length > 254 || !emailPattern.test(next.contactEmail))) {
    return res.status(400).json({ message: "Enter a valid administrative email address." });
  }
  if (next.contactPhone && !phonePattern.test(next.contactPhone)) {
    return res.status(400).json({ message: "Enter a valid administrative phone number." });
  }
  if (!["en", "ml"].includes(next.language)) {
    return res.status(400).json({ message: "Language must be English or Malayalam." });
  }
  if (!["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"].includes(next.dateFormat)) {
    return res.status(400).json({ message: "Date format is invalid." });
  }
  if (!["12h", "24h"].includes(next.timeFormat)) {
    return res.status(400).json({ message: "Time format is invalid." });
  }
  if (!landingPages.has(next.defaultLandingPage)) {
    return res.status(400).json({ message: "Default landing page is invalid." });
  }
  try {
    new Intl.DateTimeFormat("en", { timeZone: next.timeZone });
  } catch {
    return res.status(400).json({ message: "Choose a valid time zone." });
  }
  if (
    next.applicationName.length > 80 ||
    next.districtName.length > 80 ||
    next.state.length > 80 ||
    next.officeAddress.length > 300 ||
    next.description.length > 500
  ) {
    return res.status(400).json({ message: "One or more general settings exceed the allowed length." });
  }

  try {
    const document = await SystemSettings.findOneAndUpdate(
      { key: "global" },
      { $set: { general: next } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    await recordAdminActivity(req.admin._id, "system_settings_updated", null, "Updated general system settings");
    return res.json({ settings: settingsFrom(document) });
  } catch (error) {
    console.error("Unable to save general administrator settings:", error);
    return res.status(500).json({ message: errorMessage(error) });
  }
}

export async function resetGeneralSettings(req, res) {
  try {
    const document = await SystemSettings.findOneAndUpdate(
      { key: "global" },
      { $set: { general: generalDefaults } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    await recordAdminActivity(req.admin._id, "system_settings_updated", null, "Reset general system settings");
    return res.json({ settings: settingsFrom(document) });
  } catch (error) {
    console.error("Unable to reset general administrator settings:", error);
    return res.status(500).json({ message: errorMessage(error) });
  }
}

export async function updateCortexSettings(req, res) {
  if (!isRecord(req.body) || !isRecord(req.body.cortex)) {
    return res.status(400).json({ message: "Cortex settings are invalid." });
  }
  const input = req.body.cortex;
  const allowedFields = new Set([
    ...cortexBooleanFields,
    ...Object.keys(cortexNumberRanges),
    "model",
    "embeddingModel",
    "visionModel",
  ]);
  if (Object.keys(input).some((key) => !allowedFields.has(key))) {
    return res.status(400).json({ message: "Cortex settings contain unsupported fields." });
  }
  for (const field of cortexBooleanFields) {
    if (input[field] !== undefined && typeof input[field] !== "boolean") {
      return res.status(400).json({ message: `${field} must be enabled or disabled.` });
    }
  }
  for (const [field, [minimum, maximum]] of Object.entries(cortexNumberRanges)) {
    if (input[field] === undefined) continue;
    if (
      typeof input[field] !== "number" ||
      !Number.isFinite(input[field]) ||
      input[field] < minimum ||
      input[field] > maximum ||
      (field !== "temperature" && field !== "similarityThreshold" && !Number.isInteger(input[field]))
    ) {
      return res.status(400).json({ message: `${field} is outside the supported range.` });
    }
  }
  if (
    input.chunkSize !== undefined &&
    input.chunkOverlap !== undefined &&
    input.chunkOverlap >= input.chunkSize / 2
  ) {
    return res.status(400).json({ message: "Chunk overlap must be less than half the chunk size." });
  }

  const current = getCortexSettings();
  const next = { ...current };
  for (const field of cortexBooleanFields) {
    if (input[field] !== undefined) next[field] = input[field];
  }
  for (const field of Object.keys(cortexNumberRanges)) {
    if (input[field] !== undefined) next[field] = input[field];
  }
  for (const field of ["model", "embeddingModel", "visionModel"]) {
    if (input[field] === undefined) continue;
    if (field === "embeddingModel" && input[field] === "") {
      next[field] = "";
      continue;
    }
    if (typeof input[field] !== "string" || !modelPattern.test(input[field])) {
      return res.status(400).json({ message: `${field} is invalid.` });
    }
    next[field] = input[field];
  }
  if (next.chunkOverlap >= next.chunkSize / 2) {
    return res.status(400).json({ message: "Chunk overlap must be less than half the chunk size." });
  }

  const modelFields = ["model", "visionModel"];
  const requestedModelChanges = modelFields.some((field) => input[field] !== undefined && input[field] !== current[field]) ||
    (input.embeddingModel !== undefined && input.embeddingModel !== "" && input.embeddingModel !== current.embeddingModel);
  if (requestedModelChanges) {
    const installed = await listInstalledModels();
    if (!installed.connected) {
      return res.status(503).json({ message: "Connect to Ollama before changing model selections." });
    }
    if (
      modelFields.some((field) => input[field] !== undefined && !installed.models.includes(input[field])) ||
      (input.embeddingModel && !installed.models.includes(input.embeddingModel))
    ) {
      return res.status(400).json({ message: "Select a model currently installed in Ollama." });
    }
  }

  try {
    const document = await SystemSettings.findOneAndUpdate(
      { key: "global" },
      { $set: { cortex: next } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    configureCortexSettings(next);
    await recordAdminActivity(req.admin._id, "ai_settings_updated", null, "Updated Cortex AI settings");
    return res.json({ settings: settingsFrom(document) });
  } catch (error) {
    console.error("Unable to save Cortex AI settings:", error);
    return res.status(500).json({ message: errorMessage(error) });
  }
}

export async function getAdminSettingsStatus(req, res) {
  const database = {
    connected: mongoose.connection.readyState === 1,
    collectionCount: null,
    documentCount: null,
    dataSizeBytes: null,
    collections: [],
  };
  if (database.connected) {
    try {
      const stats = await mongoose.connection.db.stats();
      database.collectionCount = stats.collections ?? null;
      database.documentCount = stats.objects ?? null;
      database.dataSizeBytes = stats.dataSize ?? null;
      const collections = await mongoose.connection.db.listCollections({}, { nameOnly: true }).toArray();
      database.collections = collections.map((collection) => collection.name).sort();
    } catch (error) {
      console.error("Unable to read MongoDB statistics:", error);
    }
  }

  const ollama = await listInstalledModels();
  return res.json({
    database,
    ollama: {
      connected: ollama.connected,
      models: ollama.models,
      latencyMs: ollama.latencyMs,
      configuredModel: getCortexSettings().model,
    },
    socketIo: { available: Boolean(req.app.get("io")) },
    services: {
      email: { configured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) },
      firebase: { configured: Boolean(process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) },
      sms: { configured: Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_PHONE_NUMBER) },
      weather: { configured: Boolean(process.env.WEATHER_API_KEY || process.env.OPENWEATHER_API_KEY) },
    },
  });
}

export async function getAdminDirectory(req, res) {
  const query = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
  const filter = query
    ? {
        $or: [
          { name: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
          { username: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
        ],
      }
    : {};
  try {
    const admins = await Admin.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .select("name username role createdAt lastLoginAt")
      .lean();
    return res.json({
      users: admins.map((admin) => ({
        id: String(admin._id),
        name: admin.name || "Name not provided",
        email: admin.username,
        role: admin.role || "Administrator",
        createdAt: admin.createdAt || null,
        lastLoginAt: admin.lastLoginAt || null,
      })),
      roleManagementAvailable: false,
      message: "Role editing and account activation are unavailable until role-based authorization is implemented.",
    });
  } catch (error) {
    console.error("Unable to load administrator directory:", error);
    return res.status(500).json({ message: errorMessage(error) });
  }
}

export async function getAdminAuditLogs(req, res) {
  const limitValue = Number.parseInt(req.query.limit, 10);
  const limit = Number.isFinite(limitValue) ? Math.min(Math.max(limitValue, 1), 100) : 50;
  const type = typeof req.query.type === "string" ? req.query.type : "";
  const filter = type ? { type } : {};
  try {
    const records = await AdminActivity.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate({ path: "adminId", select: "name username role" })
      .lean();
    return res.json({
      logs: records.map((record) => ({
        id: String(record._id),
        at: record.createdAt,
        administrator: record.adminId?.name || record.adminId?.username || "Administrator",
        email: record.adminId?.username || "",
        action: record.type,
        result: "Success",
        details: record.detail || "",
      })),
    });
  } catch (error) {
    console.error("Unable to load administrator audit logs:", error);
    return res.status(500).json({ message: errorMessage(error) });
  }
}

