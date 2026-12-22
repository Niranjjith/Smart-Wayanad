import express from "express";
import rateLimit from "express-rate-limit";
import { requireAdmin } from "../middleware/adminMiddleware.js";
import {
  acknowledgeSOS,
  addSOSNote,
  assessSOS,
  assignResponseTeam,
  createResponseTeam,
  getSOSDetails,
  getSOSMapData,
  getSOSStatisticsController,
  getSOSTimeline,
  listResponseTeams,
  listSOSRequests,
  requestSOSInformation,
  reviewSOSAssessment,
  updateResponseTeam,
  updateSOSPriority,
  updateSOSStatus,
} from "../controllers/sosAdminController.js";

const router = express.Router();
const assessmentLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  keyGenerator: (req) => String(req.admin?._id || req.ip),
  message: { message: "Assessment limit reached. Try again shortly." },
});

router.use(requireAdmin);

router.get("/stats", getSOSStatisticsController);
router.get("/map", getSOSMapData);
router.get("/teams", listResponseTeams);
router.post("/teams", createResponseTeam);
router.patch("/teams/:teamId", updateResponseTeam);
router.get("/", listSOSRequests);
router.get("/:id", getSOSDetails);
router.get("/:id/timeline", getSOSTimeline);
router.post("/:id/acknowledge", acknowledgeSOS);
router.patch("/:id/status", updateSOSStatus);
router.patch("/:id/priority", updateSOSPriority);
router.post("/:id/assign-team", assignResponseTeam);
router.post("/:id/notes", addSOSNote);
router.post("/:id/request-information", requestSOSInformation);
router.post("/:id/assessment", assessmentLimit, assessSOS);
router.post("/:id/review", reviewSOSAssessment);

export default router;
