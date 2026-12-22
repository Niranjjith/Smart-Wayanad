import jwt from "jsonwebtoken";
import Admin from "../models/Admin.js";

export const requireAdmin = async (req, res, next) => {
  const authorization = req.headers.authorization;
  if (!authorization || !authorization.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Admin authentication required" });
  }
  if (!process.env.JWT_SECRET) {
    return res.status(503).json({ message: "Administrator authentication is not configured." });
  }

  let decoded;
  try {
    const token = authorization.slice(7);
    decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );
  } catch {
    return res.status(401).json({ message: "Invalid admin token" });
  }
  if (decoded.isAdmin !== true) {
    return res.status(403).json({ message: "Admin access required" });
  }

  try {
    req.admin = await Admin.findById(decoded.id).select("-password");
    if (!req.admin) {
      return res.status(401).json({ message: "Admin account not found" });
    }
    if ((decoded.tokenVersion || 0) !== (req.admin.tokenVersion || 0)) {
      return res.status(401).json({ message: "Admin session has expired" });
    }
    return next();
  } catch (error) {
    return next(error);
  }
};
