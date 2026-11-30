import Location from "../models/Location.js";

export const getAllLocations = async (req, res) => {
  try {
    const filter = { isActive: { $ne: false } };
    if (req.query.type) filter.type = req.query.type;
    if (req.query.area) filter.area = new RegExp(
      `^${String(req.query.area).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
      "i"
    );
    if (req.query.search) {
      const search = new RegExp(
        String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "i"
      );
      filter.$or = [
        { name: search },
        { address: search },
        { area: search },
        { description: search },
      ];
    }

    const locations = await Location.find(filter).sort({ type: 1, name: 1 }).lean();
    return res.json(locations);
  } catch (err) {
    console.error("Location fetch failed:", err);
    return res.status(500).json({ message: "Could not load directory listings" });
  }
};

export async function getAdminLocations(_req, res) {
  try {
    const locations = await Location.find().sort({ type: 1, name: 1 }).lean();
    return res.json(locations);
  } catch (err) {
    console.error("Admin location fetch failed:", err);
    return res.status(500).json({ message: "Could not load directory listings" });
  }
}

export const addLocation = async (req, res) => {
  try {
    const location = await Location.create(locationFields(req.body));
    return res.status(201).json(location);
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
};

export const getByType = async (req, res) => {
  try {
    const locations = await Location.find({
      type: req.params.type,
      isActive: { $ne: false },
      ...(req.query.area
        ? {
            area: new RegExp(
              `^${String(req.query.area).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
              "i"
            ),
          }
        : {}),
    })
      .sort({ name: 1 })
      .lean();
    return res.json(locations);
  } catch (err) {
    console.error("Location category fetch failed:", err);
    return res.status(500).json({ message: "Could not load directory listings" });
  }
};

export async function updateLocation(req, res) {
  try {
    const location = await Location.findByIdAndUpdate(
      req.params.id,
      { $set: locationFields(req.body) },
      { new: true, runValidators: true }
    );
    if (!location) return res.status(404).json({ message: "Location not found" });
    return res.json(location);
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
}

export async function deleteLocation(req, res) {
  try {
    const location = await Location.findByIdAndDelete(req.params.id);
    if (!location) return res.status(404).json({ message: "Location not found" });
    return res.json({ message: "Location deleted" });
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
}

function locationFields(body) {
  return {
    name: body.name,
    type: body.type,
    contact: body.contact,
    address: body.address,
    area: body.area,
    latitude: body.latitude,
    longitude: body.longitude,
    website: validateHttpUrl(body.website),
    bookingUrl: validateHttpUrl(body.bookingUrl),
    description: body.description,
    openingHours: body.openingHours,
    isActive: body.isActive !== false,
    verified: body.verified === true,
  };
}

function validateHttpUrl(value) {
  if (value == null || value === "") return "";
  if (typeof value !== "string") {
    throw new Error("Directory URLs must be HTTP or HTTPS links");
  }
  const trimmed = value.trim();
  let url;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error("Directory URLs must be valid HTTP or HTTPS links");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Directory URLs must use HTTP or HTTPS");
  }
  return url.toString();
}
