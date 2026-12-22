import mongoose from "mongoose";

const adminActivitySchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Admin",
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        "login",
        "profile_updated",
        "password_changed",
        "report_reviewed",
        "public_alert_sent",
        "knowledge_uploaded",
        "system_settings_updated",
        "ai_settings_updated",
        "sos_acknowledged",
        "sos_status_updated",
        "sos_priority_updated",
        "sos_team_assigned",
        "sos_note_added",
        "sos_information_requested",
        "sos_ai_assessed",
        "sos_review_recorded",
        "response_team_created",
        "response_team_updated",
      ],
      required: true,
    },
    subjectId: { type: mongoose.Schema.Types.ObjectId, default: null },
    detail: { type: String, maxlength: 160, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

adminActivitySchema.index({ adminId: 1, createdAt: -1 });

export default mongoose.model("AdminActivity", adminActivitySchema);
