import express from "express";
import {
  addLocation,
  deleteLocation,
  getAdminLocations,
  getAllLocations,
  getByType,
  updateLocation,
} from "../controllers/locationController.js";
import { requireAdmin } from "../middleware/adminMiddleware.js";

const router = express.Router();

router.get("/", getAllLocations);
router.get("/admin", requireAdmin, getAdminLocations);
router.post("/", requireAdmin, addLocation);
router.put("/:id", requireAdmin, updateLocation);
router.delete("/:id", requireAdmin, deleteLocation);
router.get("/:type", getByType);

export default router;
