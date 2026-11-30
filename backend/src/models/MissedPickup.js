import mongoose from "mongoose";

const missedPickupSchema = new mongoose.Schema(
  {
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    area: { type: String, required: true, trim: true },
    ward: { type: String, trim: true, default: "" },
    address: { type: String, required: true, trim: true },
    details: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ["pending", "in_progress", "resolved"],
      default: "pending",
      index: true,
    },
  },
  { timestamps: true }
);

export default mongoose.model("MissedPickup", missedPickupSchema);
