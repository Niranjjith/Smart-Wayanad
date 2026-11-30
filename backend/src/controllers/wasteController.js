import MissedPickup from "../models/MissedPickup.js";
import WasteSchedule from "../models/WasteSchedule.js";

const cleanString = (value) => (typeof value === "string" ? value.trim() : "");

export async function getSchedules(req, res) {
  try {
    const filter = { isActive: { $ne: false } };
    if (req.query.area) {
      filter.area = new RegExp(
        `^${String(req.query.area).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
        "i"
      );
    }
    if (req.query.ward) filter.ward = cleanString(req.query.ward);

    const schedules = await WasteSchedule.find(filter)
      .sort({ area: 1, ward: 1 })
      .lean();
    return res.json(schedules);
  } catch (error) {
    console.error("Waste schedule fetch failed:", error);
    return res.status(500).json({ message: "Could not load waste schedules" });
  }
}

export async function getAdminSchedules(_req, res) {
  try {
    const schedules = await WasteSchedule.find().sort({ area: 1, ward: 1 }).lean();
    return res.json(schedules);
  } catch (error) {
    console.error("Admin waste schedule fetch failed:", error);
    return res.status(500).json({ message: "Could not load waste schedules" });
  }
}

export async function createSchedule(req, res) {
  try {
    const schedule = await WasteSchedule.create({
      area: cleanString(req.body.area),
      ward: cleanString(req.body.ward),
      collectionDays: Array.isArray(req.body.collectionDays)
        ? req.body.collectionDays.map(cleanString).filter(Boolean)
        : [],
      collectionWindow: cleanString(req.body.collectionWindow),
      contact: cleanString(req.body.contact),
      notes: cleanString(req.body.notes),
    });
    return res.status(201).json(schedule);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

export async function updateSchedule(req, res) {
  try {
    const schedule = await WasteSchedule.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          area: cleanString(req.body.area),
          ward: cleanString(req.body.ward),
          collectionDays: Array.isArray(req.body.collectionDays)
            ? req.body.collectionDays.map(cleanString).filter(Boolean)
            : [],
          collectionWindow: cleanString(req.body.collectionWindow),
          contact: cleanString(req.body.contact),
          notes: cleanString(req.body.notes),
          isActive: req.body.isActive !== false,
        },
      },
      { new: true, runValidators: true }
    );
    if (!schedule) {
      return res.status(404).json({ message: "Waste schedule not found" });
    }
    return res.json(schedule);
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

export async function deleteSchedule(req, res) {
  try {
    const schedule = await WasteSchedule.findByIdAndDelete(req.params.id);
    if (!schedule) {
      return res.status(404).json({ message: "Waste schedule not found" });
    }
    return res.json({ message: "Waste schedule deleted" });
  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
}

export async function createMissedPickup(req, res) {
  const area = cleanString(req.body.area);
  const address = cleanString(req.body.address);
  const details = cleanString(req.body.details);
  if (!area || !address || !details) {
    return res.status(400).json({
      message: "Area, address and pickup details are required",
    });
  }

  try {
    const report = await MissedPickup.create({
      reportedBy: req.user._id,
      area,
      ward: cleanString(req.body.ward),
      address,
      details,
    });
    const io = req.app.get("io");
    if (io) io.emit("waste:missed-pickup:new", report);
    return res.status(201).json(report);
  } catch (error) {
    console.error("Missed pickup report failed:", error);
    return res.status(500).json({ message: "Could not submit missed pickup" });
  }
}

export async function getMissedPickups(_req, res) {
  try {
    const reports = await MissedPickup.find()
      .populate("reportedBy", "name email phone")
      .sort({ createdAt: -1 })
      .lean();
    return res.json(reports);
  } catch (error) {
    console.error("Missed pickup reports fetch failed:", error);
    return res.status(500).json({ message: "Could not load pickup reports" });
  }
}

export async function updateMissedPickup(req, res) {
  const allowedStatuses = ["pending", "in_progress", "resolved"];
  if (!allowedStatuses.includes(req.body.status)) {
    return res.status(400).json({ message: "Invalid missed pickup status" });
  }

  try {
    const report = await MissedPickup.findByIdAndUpdate(
      req.params.id,
      { $set: { status: req.body.status } },
      { new: true, runValidators: true }
    ).populate("reportedBy", "name email phone");
    if (!report) {
      return res.status(404).json({ message: "Missed pickup report not found" });
    }
    const io = req.app.get("io");
    if (io) io.emit("waste:missed-pickup:update", report);
    return res.json(report);
  } catch (error) {
    console.error("Missed pickup update failed:", error);
    return res.status(400).json({ message: "Could not update pickup report" });
  }
}
