import mongoose from "mongoose";

const responseTeamSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    department: { type: String, required: true, trim: true, maxlength: 120 },
    type: {
      type: String,
      required: true,
      enum: [
        "police",
        "fire_rescue",
        "ambulance",
        "disaster_response",
        "forest_department",
        "medical",
        "authorized_volunteer",
        "other",
      ],
    },
    contact: { type: String, trim: true, maxlength: 80, default: "" },
    availability: {
      type: String,
      enum: ["available", "busy", "offline"],
      default: "available",
      index: true,
    },
    currentSOS: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Alert",
      default: null,
      index: true,
    },
    lastAssignedAt: { type: Date, default: null },
    locationTrackingAuthorized: { type: Boolean, default: false },
    lastKnownLocation: {
      type: {
        type: String,
        enum: ["Point"],
        default: undefined,
      },
      coordinates: {
        type: [Number],
        default: undefined,
        validate: {
          validator(value) {
            return value == null || (
              Array.isArray(value) &&
              value.length === 2 &&
              value.every(Number.isFinite) &&
              value[0] >= -180 && value[0] <= 180 &&
              value[1] >= -90 && value[1] <= 90
            );
          },
          message: "Response team coordinates must be [longitude, latitude].",
        },
      },
    },
    locationUpdatedAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", default: null },
  },
  { timestamps: true },
);

responseTeamSchema.index({ name: 1, department: 1 }, { unique: true });

export default mongoose.model("ResponseTeam", responseTeamSchema);