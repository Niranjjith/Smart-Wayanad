import LostFoundReport from "../models/LostFoundReport.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cleanString = (value) => (typeof value === "string" ? value.trim() : "");

export async function getPublicReports(req, res) {
  try {
    const filter = { status: { $ne: "closed" } };
    if (["lost", "found"].includes(req.query.type)) filter.type = req.query.type;
    if (req.query.area) {
      filter.area = new RegExp(`^${escapeRegex(cleanString(req.query.area))}$`, "i");
    }
    if (req.query.search) {
      const search = new RegExp(escapeRegex(cleanString(req.query.search)), "i");
      filter.$or = [
        { itemName: search },
        { category: search },
        { description: search },
        { area: search },
      ];
    }

    const reports = await LostFoundReport.find(filter)
      .sort({ createdAt: -1 })
      .lean();
    return res.json(
      reports.map((report) => {
        delete report.reportedBy;
        if (!report.shareContact) delete report.contactPhone;
        return report;
      })
    );
  } catch (error) {
    console.error("Lost and found list failed:", error);
    return res.status(500).json({ message: "Could not load lost-and-found reports" });
  }
}

export async function createReport(req, res) {
  const type = cleanString(req.body.type);
  const itemName = cleanString(req.body.itemName);
  const category = cleanString(req.body.category);
  const description = cleanString(req.body.description);
  const area = cleanString(req.body.area);
  const incidentDate = new Date(req.body.incidentDate);
  const contactPhone = cleanString(req.body.contactPhone);
  const shareContact = req.body.shareContact === true;

  if (
    !["lost", "found"].includes(type) ||
    !itemName ||
    !category ||
    !description ||
    !area ||
    Number.isNaN(incidentDate.getTime())
  ) {
    return res.status(400).json({ message: "Please provide valid report details" });
  }
  if (shareContact && !contactPhone) {
    return res.status(400).json({
      message: "A phone number is required when sharing contact details",
    });
  }

  try {
    const report = await LostFoundReport.create({
      reportedBy: req.user._id,
      type,
      itemName,
      category,
      description,
      area,
      incidentDate,
      contactPhone,
      shareContact,
    });
    const io = req.app.get("io");
    if (io) io.emit("lost-found:new", { _id: report._id, type: report.type });
    return res.status(201).json({ message: "Report submitted", id: report._id });
  } catch (error) {
    console.error("Lost-and-found submission failed:", error);
    return res.status(500).json({ message: "Could not submit your report" });
  }
}

export async function getAdminReports(_req, res) {
  try {
    const reports = await LostFoundReport.find()
      .populate("reportedBy", "name email phone")
      .sort({ createdAt: -1 })
      .lean();
    return res.json(reports);
  } catch (error) {
    console.error("Admin lost-and-found fetch failed:", error);
    return res.status(500).json({ message: "Could not load reports" });
  }
}

export async function updateReportStatus(req, res) {
  if (!["open", "matched", "closed"].includes(req.body.status)) {
    return res.status(400).json({ message: "Invalid lost-and-found status" });
  }

  try {
    const report = await LostFoundReport.findByIdAndUpdate(
      req.params.id,
      { $set: { status: req.body.status } },
      { new: true, runValidators: true }
    ).populate("reportedBy", "name email phone");
    if (!report) {
      return res.status(404).json({ message: "Lost-and-found report not found" });
    }
    const io = req.app.get("io");
    if (io) io.emit("lost-found:update", report);
    return res.json(report);
  } catch (error) {
    console.error("Lost-and-found update failed:", error);
    return res.status(400).json({ message: "Could not update report" });
  }
}

export async function deleteReport(req, res) {
  try {
    const report = await LostFoundReport.findByIdAndDelete(req.params.id);
    if (!report) {
      return res.status(404).json({ message: "Lost-and-found report not found" });
    }
    const io = req.app.get("io");
    if (io) io.emit("lost-found:delete", report._id);
    return res.json({ message: "Report deleted" });
  } catch (error) {
    console.error("Lost-and-found delete failed:", error);
    return res.status(400).json({ message: "Could not delete report" });
  }
}
