import mongoose from 'mongoose';
const cortexDocumentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, maxlength: 160 },
    text: { type: String, required: true, maxlength: 40000 },
    expiresAt: { type: Date, required: true },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
export default mongoose.model("CortexDocument", cortexDocumentSchema);
