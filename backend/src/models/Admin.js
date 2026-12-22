import mongoose from "mongoose";
import bcrypt from "bcrypt";

const adminSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, lowercase: true, trim: true },
    email: { type: String, lowercase: true, trim: true, sparse: true, unique: true },
    name: { type: String, trim: true, maxlength: 80, default: "" },
    phone: { type: String, trim: true, maxlength: 32, default: "" },
    department: { type: String, trim: true, maxlength: 100, default: "" },
    designation: { type: String, trim: true, maxlength: 100, default: "" },
    location: { type: String, trim: true, maxlength: 160, default: "" },
    profilePhoto: { type: String, default: "" },
    role: { type: String, default: "Administrator", immutable: true },
    password: { type: String, required: true, select: false },
    tokenVersion: { type: Number, default: 0 },
    passwordChangedAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    notifications: {
      emergencySos: { type: Boolean, default: true },
      publicAlerts: { type: Boolean, default: true },
      civicReports: { type: Boolean, default: true },
      aiReviews: { type: Boolean, default: true },
      systemHealth: { type: Boolean, default: true },
      email: { type: Boolean, default: false },
    },
    preferences: {
      theme: { type: String, enum: ["light", "dark", "system"], default: "light" },
      language: { type: String, enum: ["en", "ml"], default: "en" },
      defaultLandingPage: { type: String, default: "/" },
      dashboard: {
        showStatistics: { type: Boolean, default: true },
        showMap: { type: Boolean, default: true },
        showRecentEmergencies: { type: Boolean, default: true },
        showActivity: { type: Boolean, default: true },
        showSystemHealth: { type: Boolean, default: true },
        showQuickActions: { type: Boolean, default: true },
      },
      appearance: {
        sidebarMode: { type: String, enum: ["auto", "compact", "expanded"], default: "auto" },
        fontSize: { type: String, enum: ["small", "medium", "large"], default: "medium" },
        cardDensity: { type: String, enum: ["comfortable", "compact"], default: "comfortable" },
        reducedMotion: { type: Boolean, default: false },
      },
    },
  },
  { timestamps: true }
);

// Detect if already a bcrypt hash to avoid double-hashing
function looksHashed(pw) {
  return typeof pw === "string" && /^\$2[aby]\$[\d]{2}\$/.test(pw);
}

adminSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  if (looksHashed(this.password)) return next(); // don't hash again
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

export default mongoose.model("Admin", adminSchema);
