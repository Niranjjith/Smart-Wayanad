import mongoose from "mongoose";

const locationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: [
        "hospital",
        "police_station",
        "fire_station",
        "rescue_station",
        "relief_camp",
        "taxi",
        "clinic",
        "helpline",
        "hotel",
        "restaurant",
        "tourist_attraction",
        "electrician",
        "plumber",
        "mechanic",
        "other_service",
      ],
      required: true,
    },
    contact: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    area: { type: String, trim: true, default: "", index: true },
    latitude: { type: Number, min: -90, max: 90 },
    longitude: { type: Number, min: -180, max: 180 },
    website: { type: String, trim: true, default: "" },
    bookingUrl: { type: String, trim: true, default: "" },
    description: { type: String, trim: true, default: "" },
    openingHours: { type: String, trim: true, default: "" },
    isActive: { type: Boolean, default: true },
    verified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.model("Location", locationSchema);
