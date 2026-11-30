import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import Admin from "../models/Admin.js";

export async function loginAdmin(req, res) {
  const username =
    typeof req.body.username === "string"
      ? req.body.username.trim().toLowerCase()
      : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";

  if (!username || !password) {
    return res.status(400).json({ message: "Username and password are required" });
  }

  try {
    const admin = await Admin.findOne({ username });
    if (!admin || !(await bcrypt.compare(password, admin.password))) {
      return res.status(401).json({ message: "Invalid admin credentials" });
    }

    const token = jwt.sign(
      { id: admin._id, isAdmin: true },
      process.env.JWT_SECRET || "smartwayanadsecret",
      { expiresIn: "12h" }
    );
    return res.json({
      id: admin._id,
      username: admin.username,
      token,
    });
  } catch (error) {
    console.error("Admin login failed:", error);
    return res.status(500).json({ message: "Could not sign in" });
  }
}
