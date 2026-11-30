import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireAdmin } from "../middleware/adminMiddleware.js";
import {
  createReport,
  deleteReport,
  getAdminReports,
  getPublicReports,
  updateReportStatus,
} from "../controllers/lostFoundController.js";

const router = express.Router();

router.get("/", getPublicReports);
router.post("/", protect, createReport);
router.get("/admin", requireAdmin, getAdminReports);
router.put("/admin/:id", requireAdmin, updateReportStatus);
router.delete("/admin/:id", requireAdmin, deleteReport);

export default router;
