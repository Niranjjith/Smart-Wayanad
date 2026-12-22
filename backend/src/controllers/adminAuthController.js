import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Admin from "../models/Admin.js";
import SystemSettings from "../models/SystemSettings.js";
import { recordAdminActivity } from "../services/adminActivity.js";
import { serializeAdmin } from "./adminProfileController.js";

export async function loginAdmin(req, res) {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return res.status(400).json({ message: "Username and password are required" });
  }
  const username =
    typeof req.body.username === "string"
      ? req.body.username.trim().toLowerCase()
      : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!username || !password) {
    return res.status(400).json({ message: "Username and password are required" });
  }
  if (!process.env.JWT_SECRET) {
    return res.status(503).json({ message: "Administrator authentication is not configured." });
  }

  try {
    const admin = await Admin.findOne({ username }).select("+password");
    if (!admin || !(await bcrypt.compare(password, admin.password))) {
      return res.status(401).json({ message: "Invalid admin credentials" });
    }

    admin.lastLoginAt = new Date();
    await admin.save();
    await recordAdminActivity(admin._id, "login");
    let defaultLandingPage = "/";
    try {
      const systemSettings = await SystemSettings.findOne({ key: "global" })
        .select("general.defaultLandingPage")
        .lean();
      defaultLandingPage = systemSettings?.general?.defaultLandingPage || "/";
    } catch (error) {
      console.error("Unable to load the system landing page preference:", error.message);
    }

    const token = jwt.sign(
      { id: admin._id, isAdmin: true, tokenVersion: admin.tokenVersion || 0 },
      process.env.JWT_SECRET,
      { expiresIn: "12h" }
    );
    return res.json({
      id: admin._id,
      username: admin.username,
      user: serializeAdmin(admin),
      defaultLandingPage,
      token,
    });
  } catch (error) {
    console.error("Admin login failed:", error);
    return res.status(500).json({ message: "Could not sign in" });
  }
}
