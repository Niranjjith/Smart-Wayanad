import mongoose from "mongoose";

const wasteScheduleSchema = new mongoose.Schema(
  {
    area: { type: String, required: true, trim: true },
    ward: { type: String, trim: true, default: "" },
    collectionDays: {
      type: [{ type: String, trim: true }],
      required: true,
      validate: {
        validator: (days) => days.length > 0,
        message: "At least one collection day is required",
      },
    },
    collectionWindow: { type: String, required: true, trim: true },
    contact: { type: String, trim: true, default: "" },
    notes: { type: String, trim: true, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

wasteScheduleSchema.index({ area: 1, ward: 1, isActive: 1 });

export default mongoose.model("WasteSchedule", wasteScheduleSchema);
