import mongoose from "mongoose";

const timelineEventSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: [
        "submitted",
        "acknowledged",
        "status_changed",
        "priority_changed",
        "team_assigned",
        "team_reassigned",
        "team_released",
        "note",
        "information_requested",
        "incident_reopened",
      ],
      required: true,
    },
    at: { type: Date, required: true, default: Date.now },
    status: { type: String, default: "" },
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    actorName: { type: String, trim: true, maxlength: 100, default: "" },
    teamId: { type: mongoose.Schema.Types.ObjectId, ref: "ResponseTeam", default: null },
    teamName: { type: String, trim: true, maxlength: 120, default: "" },
    note: { type: String, trim: true, maxlength: 2000, default: "" },
  },
  { _id: true },
);

const workflowEventSchema = new mongoose.Schema(
  {
    stage: {
      type: String,
      enum: ["perceive", "remember", "reason", "verify", "decide", "human_review", "learn", "llama_advisory"],
      required: true,
    },
    status: {
      type: String,
      enum: ["completed", "unavailable", "recorded"],
      required: true,
    },
    at: { type: Date, required: true, default: Date.now },
    detail: { type: String, trim: true, maxlength: 500, default: "" },
    sources: [{
      id: { type: String, maxlength: 180 },
      label: { type: String, maxlength: 180 },
      updatedAt: { type: Date, default: null },
    }],
    adminId: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
  },
  { _id: false },
);

const aiAssessmentSchema = new mongoose.Schema(
  {
    assessedAt: { type: Date, required: true },
    mode: { type: String, enum: ["llama-rag-advisory", "rule-based-advisory"], required: true },
    model: { type: String, trim: true, maxlength: 100, default: "" },
    suggestedCategory: { type: String, trim: true, maxlength: 60, default: "" },
    suggestedPriority: { type: String, enum: ["low", "medium", "high", "critical"], default: "high" },
    summary: { type: String, trim: true, maxlength: 1200, default: "" },
    riskFactors: [{ type: String, trim: true, maxlength: 240 }],
    missingInformation: [{ type: String, trim: true, maxlength: 240 }],
    suggestedActions: [{ type: String, trim: true, maxlength: 300 }],
    sources: [{
      id: { type: String, maxlength: 180 },
      label: { type: String, maxlength: 180 },
      updatedAt: { type: Date, default: null },
    }],
    humanReviewRequired: { type: Boolean, default: true },
  },
  { _id: false },
);

const alertSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, default: "", trim: true, maxlength: 32 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    status: { type: String, default: "pending", index: true },
    alertType: { 
      type: String, 
      enum: [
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
      ],
      default: "emergency" 
    },
    source: { 
      type: String, 
      enum: ["user", "admin"], 
      default: "user" 
    },
    priority: { 
      type: String, 
      enum: ["low", "medium", "high", "critical"], 
      default: "medium" 
    },
    locationLabel: { type: String, trim: true, maxlength: 200, default: "" },
    locationAccuracyM: { type: Number, min: 0, max: 100000, default: null },
    locationUpdatedAt: { type: Date, default: null },
    locationAccessTokenHash: { type: String, select: false, default: "" },
    reporterUser: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, select: false },
    assignedTeam: { type: mongoose.Schema.Types.ObjectId, ref: "ResponseTeam", default: null },
    acknowledgedAt: { type: Date, default: null },
    resolvedAt: { type: Date, default: null },
    informationRequestedAt: { type: Date, default: null },
    informationRequestNote: { type: String, trim: true, maxlength: 1000, default: "" },
    timeline: { type: [timelineEventSchema], default: [] },
    workflowEvents: { type: [workflowEventSchema], default: [] },
    aiAssessment: { type: aiAssessmentSchema, default: undefined },
    evidence: [{
      url: { type: String, trim: true, maxlength: 500 },
      fileName: { type: String, trim: true, maxlength: 200 },
      mimeType: { type: String, trim: true, maxlength: 100 },
      uploadedAt: { type: Date, default: null },
    }],

    // GEOJSON LOCATION (optional for admin alerts)
    location: {
      type: {
        type: String,
        enum: ["Point"],
        required: false,
        default: undefined, // Explicitly no default
      },
      coordinates: {
        type: [Number], // [lng, lat]
        required: false,
        default: undefined, // Explicitly no default
        validate: {
          validator: function(v) {
            // If coordinates are provided, must be an array of 2 numbers
            if (v == null || v === undefined) return true; // Allow null/undefined
            return Array.isArray(v) && v.length === 2 && 
                   typeof v[0] === 'number' && typeof v[1] === 'number';
          },
          message: 'Coordinates must be an array of 2 numbers [lng, lat]'
        }
      },
    },
  },
  { timestamps: true }
);

// Pre-update hook for findOneAndUpdate, updateOne, etc.
alertSchema.pre(['findOneAndUpdate', 'updateOne', 'updateMany'], function(next) {
  const update = this.getUpdate();
  // If source is admin or location has no coordinates, remove location
  if (update && (update.source === 'admin' || 
      (update.location && (!update.location.coordinates || update.location.coordinates.length === 0)))) {
    this.set({ location: undefined });
  }
  next();
});

// Sparse index for location - only indexes documents with location coordinates
alertSchema.index({ location: "2dsphere" }, { sparse: true });
alertSchema.index({ createdAt: -1 });
alertSchema.index({ alertType: 1 });
alertSchema.index({ createdBy: 1, createdAt: -1 });
alertSchema.index({ source: 1, status: 1, createdAt: -1 });
alertSchema.index({ assignedTeam: 1, status: 1 });

export default mongoose.model("Alert", alertSchema);
