import express from "express";
import rateLimit from "express-rate-limit";
import { createAlert, getAlerts, updateAlert, deleteAlert, createAdminAlert, updateLiveLocation } from "../controllers/alertController.js";
import { requireAdmin } from "../middleware/adminMiddleware.js";
const router = express.Router();
const sosSubmissionLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many SOS submissions from this network. Please try again later." },
});
const liveLocationLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Location updates are arriving too frequently." },
});
router.get("/", requireAdmin, getAlerts);
router.post("/", sosSubmissionLimit, createAlert);
router.post("/admin", requireAdmin, createAdminAlert);
router.post("/live-location", liveLocationLimit, updateLiveLocation);
router.put("/:id", requireAdmin, updateAlert);
router.delete("/:id", requireAdmin, deleteAlert);
export default router;
