import mongoose from "mongoose";

const lostFoundReportSchema = new mongoose.Schema(
  {
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    type: { type: String, enum: ["lost", "found"], required: true },
    itemName: { type: String, required: true, trim: true },
    category: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    area: { type: String, required: true, trim: true },
    incidentDate: { type: Date, required: true },
    contactPhone: { type: String, trim: true, default: "" },
    shareContact: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ["open", "matched", "closed"],
      default: "open",
      index: true,
    },
  },
  { timestamps: true }
);

lostFoundReportSchema.index({ type: 1, area: 1, status: 1, createdAt: -1 });

export default mongoose.model("LostFoundReport", lostFoundReportSchema);
