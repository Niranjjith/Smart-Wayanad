import mongoose from "mongoose";

const generalSchema = new mongoose.Schema(
  {
    applicationName: { type: String, default: "Smart Wayanad Cortex", maxlength: 80 },
    districtName: { type: String, default: "Wayanad", maxlength: 80 },
    state: { type: String, default: "Kerala", maxlength: 80 },
    contactEmail: { type: String, default: "", maxlength: 254 },
    contactPhone: { type: String, default: "", maxlength: 32 },
    officeAddress: { type: String, default: "", maxlength: 300 },
    description: { type: String, default: "", maxlength: 500 },
    language: { type: String, enum: ["en", "ml"], default: "en" },
    timeZone: { type: String, default: "Asia/Kolkata", maxlength: 64 },
    dateFormat: { type: String, enum: ["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"], default: "DD/MM/YYYY" },
    timeFormat: { type: String, enum: ["12h", "24h"], default: "24h" },
    defaultLandingPage: { type: String, default: "/" },
  },
  { _id: false },
);

const cortexSchema = new mongoose.Schema(
  {
    enabled: { type: Boolean, default: true },
    model: { type: String, default: "llama3.2:3b", maxlength: 128 },
    temperature: { type: Number, default: 0, min: 0, max: 1 },
    maxTokens: { type: Number, default: 450, min: 64, max: 2048 },
    contextWindow: { type: Number, default: 4096, min: 512, max: 16384 },
    timeoutMs: { type: Number, default: 45000, min: 3000, max: 90000 },
    retrievalEnabled: { type: Boolean, default: true },
    embeddingModel: { type: String, default: "", maxlength: 128 },
    retrievalLimit: { type: Number, default: 5, min: 1, max: 10 },
    similarityThreshold: { type: Number, default: 0.45, min: 0, max: 1 },
    chunkSize: { type: Number, default: 1200, min: 250, max: 5000 },
    chunkOverlap: { type: Number, default: 120, min: 0, max: 1000 },
    visionEnabled: { type: Boolean, default: true },
    visionModel: { type: String, default: "llama3.2-vision:11b", maxlength: 128 },
    maxImageMb: { type: Number, default: 4, min: 1, max: 4 },
  },
  { _id: false },
);

const systemSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: "global", unique: true, immutable: true },
    general: { type: generalSchema, default: () => ({}) },
    cortex: { type: cortexSchema, default: () => ({}) },
  },
  { timestamps: true },
);

export default mongoose.model("SystemSettings", systemSettingsSchema);
