import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import { randomUUID } from "crypto";
import { mkdir, unlink, writeFile } from "fs/promises";
import { basename, extname, join } from "path";
import { fileURLToPath } from "url";
import Admin from "../models/Admin.js";
import AdminActivity from "../models/AdminActivity.js";
import CortexReview from "../models/CortexReview.js";
import { recordAdminActivity } from "../services/adminActivity.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const uploadDirectory = join(__dirname, "../../uploads/admin-profiles");
const allowedLandingPages = new Set([
  "/",
  "/alerts",
  "/bus",
  "/climate",
  "/community",
  "/cortex",
  "/cortex-studio",
  "/analytics",
  "/settings",
]);
const notificationKeys = [
  "emergencySos",
  "publicAlerts",
  "civicReports",
  "aiReviews",
  "systemHealth",
  "email",
];
const dashboardKeys = [
  "showStatistics",
  "showMap",
  "showRecentEmergencies",
  "showActivity",
  "showSystemHealth",
  "showQuickActions",
];

const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, callback) => {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      return callback(null, true);
    }
    return callback(new Error("Choose a JPEG, PNG or WebP image."));
  },
});

export function parseAdminPhoto(req, res, next) {
  photoUpload.single("profilePhoto")(req, res, (error) => {
    if (!error) return next();
    const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    return res.status(status).json({ message: error.message || "Invalid image upload." });
  });
}

function isImageBuffer(buffer, mimeType) {
  if (!buffer) return false;
  if (mimeType === "image/jpeg") {
    return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  return (
    mimeType === "image/webp" &&
    buffer.length > 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  );
}

function toPlain(value) {
  return value?.toObject ? value.toObject() : value || {};
}

export function serializeAdmin(admin) {
  const preferences = toPlain(admin.preferences);
  const notifications = toPlain(admin.notifications);
  return {
    id: String(admin._id),
    name: admin.name || "",
    email: admin.email || admin.username || "",
    phone: admin.phone || "",
    department: admin.department || "",
    designation: admin.designation || "",
    location: admin.location || "",
    profilePhoto: admin.profilePhoto || "",
    role: admin.role || "Administrator",
    createdAt: admin.createdAt || null,
    lastLoginAt: admin.lastLoginAt || null,
    notifications,
    preferences: {
      theme: preferences.theme || "light",
      language: preferences.language || "en",
      defaultLandingPage: preferences.defaultLandingPage || "/",
      dashboard: {
        showStatistics: preferences.dashboard?.showStatistics !== false,
        showMap: preferences.dashboard?.showMap !== false,
        showRecentEmergencies: preferences.dashboard?.showRecentEmergencies !== false,
        showActivity: preferences.dashboard?.showActivity !== false,
        showSystemHealth: preferences.dashboard?.showSystemHealth !== false,
        showQuickActions: preferences.dashboard?.showQuickActions !== false,
      },
      appearance: {
        sidebarMode: preferences.appearance?.sidebarMode || "auto",
        fontSize: preferences.appearance?.fontSize || "medium",
        cardDensity: preferences.appearance?.cardDensity || "comfortable",
        reducedMotion: preferences.appearance?.reducedMotion === true,
      },
    },
  };
}

function getActivityDescription(type) {
  switch (type) {
    case "login":
      return "Signed in successfully";
    case "profile_updated":
      return "Updated personal information";
    case "password_changed":
      return "Changed account password";
    case "report_reviewed":
      return "Reviewed an emergency report";
    case "public_alert_sent":
      return "Published a public alert";
    case "knowledge_uploaded":
      return "Uploaded a knowledge document";
    default:
      return "Account activity";
  }
}

export async function getAdminProfile(req, res) {
  try {
    const adminId = req.admin._id;
    const [alertReviewIds, cortexReviewedAlertIds, publicAlertIds, knowledgeDocumentIds, teamMembers, accountEvents, reviews] =
      await Promise.all([
        AdminActivity.distinct("subjectId", {
          adminId,
          type: "report_reviewed",
          subjectId: { $ne: null },
        }),
        CortexReview.distinct("alertId", { adminId }),
        AdminActivity.distinct("subjectId", {
          adminId,
          type: "public_alert_sent",
          subjectId: { $ne: null },
        }),
        AdminActivity.distinct("subjectId", {
          adminId,
          type: "knowledge_uploaded",
          subjectId: { $ne: null },
        }),
        Admin.countDocuments(),
        AdminActivity.find({ adminId }).sort({ createdAt: -1 }).limit(10).lean(),
        CortexReview.find({ adminId }).sort({ createdAt: -1 }).limit(10).select("decision createdAt").lean(),
      ]);

    const activity = [
      ...accountEvents.map((event) => ({
        type: event.type,
        title: getActivityDescription(event.type),
        detail: event.detail || "",
        at: event.createdAt,
      })),
      ...reviews.map((review) => ({
        type: "report_reviewed",
        title: "Reviewed an emergency report",
        detail: review.decision.replace(/_/g, " "),
        at: review.createdAt,
      })),
    ]
      .sort((left, right) => new Date(right.at) - new Date(left.at))
      .slice(0, 12);

    return res.json({
      profile: serializeAdmin(req.admin),
      summary: {
        reviewedReports: new Set(
          [...alertReviewIds, ...cortexReviewedAlertIds].map(String),
        ).size,
        publicAlertsSent: new Set(publicAlertIds.map(String)).size,
        knowledgeDocumentsUploaded: new Set(knowledgeDocumentIds.map(String)).size,
        teamMembers,
      },
      activity,
    });
  } catch (error) {
    console.error("Unable to load administrator profile:", error);
    return res.status(500).json({ message: "Unable to load administrator profile." });
  }
}

export async function updateAdminProfile(req, res) {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ message: "Profile information is invalid." });
    }
    const admin = await Admin.findById(req.admin._id);
    if (!admin) return res.status(404).json({ message: "Administrator account not found." });

    const fields = ["name", "phone", "department", "designation", "location"];
    for (const field of fields) {
      if (req.body[field] === undefined) continue;
      if (typeof req.body[field] !== "string") {
        return res.status(400).json({ message: `${field} must be text.` });
      }
      const value = req.body[field].trim();
      const maxLength = field === "phone" ? 32 : field === "location" ? 160 : field === "name" ? 80 : 100;
      if (value.length > maxLength || (field === "name" && value.length < 2)) {
        return res.status(400).json({ message: `Enter a valid ${field}.` });
      }
      if (field === "phone" && value && !/^[0-9+().\-\s]{3,32}$/.test(value)) {
        return res.status(400).json({ message: "Enter a valid phone number." });
      }
      admin[field] = value;
    }

    if (req.body.email !== undefined) {
      if (typeof req.body.email !== "string") {
        return res.status(400).json({ message: "Enter a valid email address." });
      }
      const email = req.body.email.trim().toLowerCase();
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ message: "Enter a valid email address." });
      }
      const duplicate = await Admin.findOne({
        _id: { $ne: admin._id },
        $or: [{ username: email }, { email }],
      }).select("_id");
      if (duplicate) return res.status(409).json({ message: "That email is already in use." });
      admin.username = email;
      admin.email = email;
    }

    await admin.save();
    await recordAdminActivity(admin._id, "profile_updated");
    return res.json({ profile: serializeAdmin(admin) });
  } catch (error) {
    console.error("Unable to update administrator profile:", error);
    return res.status(500).json({ message: "Unable to update administrator profile." });
  }
}

export async function updateAdminPreferences(req, res) {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ message: "Preferences are invalid." });
    }
    const admin = await Admin.findById(req.admin._id);
    if (!admin) return res.status(404).json({ message: "Administrator account not found." });

    if (req.body.notifications !== undefined) {
      if (!req.body.notifications || typeof req.body.notifications !== "object" || Array.isArray(req.body.notifications)) {
        return res.status(400).json({ message: "Notification settings are invalid." });
      }
      for (const [key, value] of Object.entries(req.body.notifications)) {
        if (!notificationKeys.includes(key) || typeof value !== "boolean") {
          return res.status(400).json({ message: "Notification settings are invalid." });
        }
        admin.notifications[key] = value;
      }
    }

    if (req.body.preferences !== undefined) {
      const preferences = req.body.preferences;
      if (!preferences || typeof preferences !== "object" || Array.isArray(preferences)) {
        return res.status(400).json({ message: "Preferences are invalid." });
      }
      if (preferences.theme !== undefined) {
        if (!["light", "dark", "system"].includes(preferences.theme)) {
          return res.status(400).json({ message: "Theme preference is invalid." });
        }
        admin.preferences.theme = preferences.theme;
      }
      if (preferences.language !== undefined) {
        if (!["en", "ml"].includes(preferences.language)) {
          return res.status(400).json({ message: "Language preference is invalid." });
        }
        admin.preferences.language = preferences.language;
      }
      if (preferences.defaultLandingPage !== undefined) {
        if (!allowedLandingPages.has(preferences.defaultLandingPage)) {
          return res.status(400).json({ message: "Default page is invalid." });
        }
        admin.preferences.defaultLandingPage = preferences.defaultLandingPage;
      }
      if (preferences.dashboard !== undefined) {
        if (!preferences.dashboard || typeof preferences.dashboard !== "object" || Array.isArray(preferences.dashboard)) {
          return res.status(400).json({ message: "Dashboard preferences are invalid." });
        }
        for (const [key, value] of Object.entries(preferences.dashboard)) {
          if (!dashboardKeys.includes(key) || typeof value !== "boolean") {
            return res.status(400).json({ message: "Dashboard preferences are invalid." });
          }
          admin.preferences.dashboard[key] = value;
        }
      }
      if (preferences.appearance !== undefined) {
        const appearance = preferences.appearance;
        const appearanceKeys = ["sidebarMode", "fontSize", "cardDensity", "reducedMotion"];
        if (!appearance || typeof appearance !== "object" || Array.isArray(appearance)) {
          return res.status(400).json({ message: "Appearance preferences are invalid." });
        }
        for (const [key, value] of Object.entries(appearance)) {
          if (!appearanceKeys.includes(key)) {
            return res.status(400).json({ message: "Appearance preferences contain unsupported fields." });
          }
          if (key === "sidebarMode" && !["auto", "compact", "expanded"].includes(value)) {
            return res.status(400).json({ message: "Sidebar preference is invalid." });
          }
          if (key === "fontSize" && !["small", "medium", "large"].includes(value)) {
            return res.status(400).json({ message: "Font size preference is invalid." });
          }
          if (key === "cardDensity" && !["comfortable", "compact"].includes(value)) {
            return res.status(400).json({ message: "Card density preference is invalid." });
          }
          if (key === "reducedMotion" && typeof value !== "boolean") {
            return res.status(400).json({ message: "Reduced motion preference must be enabled or disabled." });
          }
        }
        if (!admin.preferences.appearance) admin.preferences.appearance = {};
        for (const [key, value] of Object.entries(appearance)) {
          admin.preferences.appearance[key] = value;
        }
      }
    }

    await admin.save();
    await recordAdminActivity(admin._id, "profile_updated", null, "Updated administrator preferences");
    return res.json({ profile: serializeAdmin(admin) });
  } catch (error) {
    console.error("Unable to save administrator preferences:", error);
    return res.status(500).json({ message: "Unable to save preferences." });
  }
}

export async function uploadAdminPhoto(req, res) {
  if (!req.file || !isImageBuffer(req.file.buffer, req.file.mimetype)) {
    return res.status(400).json({ message: "The uploaded file is not a valid JPEG, PNG or WebP image." });
  }
  let destination;
  try {
    const admin = await Admin.findById(req.admin._id);
    if (!admin) return res.status(404).json({ message: "Administrator account not found." });

    const extension = req.file.mimetype === "image/jpeg" ? ".jpg" : extname(`image.${req.file.mimetype.split("/")[1]}`);
    const filename = `${randomUUID()}${extension}`;
    destination = join(uploadDirectory, filename);
    await mkdir(uploadDirectory, { recursive: true });
    await writeFile(destination, req.file.buffer, { flag: "wx" });
    const previousPhoto = admin.profilePhoto;
    admin.profilePhoto = `/uploads/admin-profiles/${filename}`;
    await admin.save();
    await recordAdminActivity(admin._id, "profile_updated");
    if (previousPhoto.startsWith("/uploads/admin-profiles/")) {
      const previousPath = join(uploadDirectory, basename(previousPhoto));
      await unlink(previousPath).catch((error) => {
        if (error.code !== "ENOENT") console.error("Unable to remove previous admin photo:", error);
      });
    }
    return res.json({ profile: serializeAdmin(admin) });
  } catch (error) {
    if (destination) {
      await unlink(destination).catch((cleanupError) => {
        if (cleanupError.code !== "ENOENT") console.error("Unable to clean failed admin photo upload:", cleanupError);
      });
    }
    console.error("Unable to upload administrator photo:", error);
    return res.status(500).json({ message: "Unable to save profile photo." });
  }
}

export async function changeAdminPassword(req, res) {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return res.status(400).json({ message: "Current and new passwords are required." });
  }
  if (!process.env.JWT_SECRET) {
    return res.status(503).json({ message: "Administrator authentication is not configured." });
  }
  const { currentPassword, newPassword } = req.body;
  if (typeof currentPassword !== "string" || typeof newPassword !== "string") {
    return res.status(400).json({ message: "Current and new passwords are required." });
  }
  if (
    newPassword.length < 10 ||
    newPassword.length > 72 ||
    !/[a-z]/.test(newPassword) ||
    !/[A-Z]/.test(newPassword) ||
    !/[0-9]/.test(newPassword)
  ) {
    return res.status(400).json({
      message: "Use 10-72 characters with at least one uppercase letter, lowercase letter and number.",
    });
  }

  try {
    const admin = await Admin.findById(req.admin._id).select("+password");
    if (!admin) return res.status(404).json({ message: "Administrator account not found." });
    if (!(await bcrypt.compare(currentPassword, admin.password))) {
      return res.status(401).json({ message: "Current password is incorrect." });
    }

    admin.password = newPassword;
    admin.tokenVersion = (admin.tokenVersion || 0) + 1;
    admin.passwordChangedAt = new Date();
    await admin.save();
    await recordAdminActivity(admin._id, "password_changed");

    const token = jwt.sign(
      { id: admin._id, isAdmin: true, tokenVersion: admin.tokenVersion },
      process.env.JWT_SECRET,
      { expiresIn: "12h" },
    );
    return res.json({ token });
  } catch (error) {
    console.error("Unable to change administrator password:", error);
    return res.status(500).json({ message: "Unable to change password." });
  }
}
