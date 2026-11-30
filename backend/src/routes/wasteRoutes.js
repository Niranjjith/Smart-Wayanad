import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireAdmin } from "../middleware/adminMiddleware.js";
import {
  createMissedPickup,
  createSchedule,
  deleteSchedule,
  getMissedPickups,
  getAdminSchedules,
  getSchedules,
  updateMissedPickup,
  updateSchedule,
} from "../controllers/wasteController.js";

const router = express.Router();

router.get("/schedules", getSchedules);
router.get("/schedules/admin", requireAdmin, getAdminSchedules);
router.post("/schedules", requireAdmin, createSchedule);
router.put("/schedules/:id", requireAdmin, updateSchedule);
router.delete("/schedules/:id", requireAdmin, deleteSchedule);
router.post("/missed-pickups", protect, createMissedPickup);
router.get("/missed-pickups", requireAdmin, getMissedPickups);
router.put("/missed-pickups/:id", requireAdmin, updateMissedPickup);

export default router;
