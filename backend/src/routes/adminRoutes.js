import express from "express";
import { loginAdmin } from "../controllers/adminAuthController.js";
import {
  changeAdminPassword,
  getAdminProfile,
  parseAdminPhoto,
  updateAdminPreferences,
  updateAdminProfile,
  uploadAdminPhoto,
} from "../controllers/adminProfileController.js";
import {
  getAdminAuditLogs,
  getAdminDirectory,
  getAdminSettings,
  getAdminSettingsStatus,
  resetGeneralSettings,
  updateCortexSettings,
  updateGeneralSettings,
} from "../controllers/adminSettingsController.js";
import { requireAdmin } from "../middleware/adminMiddleware.js";
import sosRoutes from "./sosRoutes.js";

const router = express.Router();

router.post("/login", loginAdmin);
router.get("/profile", requireAdmin, getAdminProfile);
router.put("/profile", requireAdmin, updateAdminProfile);
router.put("/profile/preferences", requireAdmin, updateAdminPreferences);
router.post("/profile/photo", requireAdmin, parseAdminPhoto, uploadAdminPhoto);
router.put("/profile/password", requireAdmin, changeAdminPassword);
router.use("/sos", sosRoutes);
router.get("/settings", requireAdmin, getAdminSettings);
router.put("/settings/general", requireAdmin, updateGeneralSettings);
router.post("/settings/general/reset", requireAdmin, resetGeneralSettings);
router.put("/settings/cortex", requireAdmin, updateCortexSettings);
router.get("/settings/status", requireAdmin, getAdminSettingsStatus);
router.get("/settings/users", requireAdmin, getAdminDirectory);
router.get("/settings/audit", requireAdmin, getAdminAuditLogs);

export default router;
