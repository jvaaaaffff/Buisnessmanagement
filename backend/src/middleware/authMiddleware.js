import jwt from "jsonwebtoken";
import User from "../models/User.js";

const JWT_SECRET = process.env.JWT_SECRET;

export const protect = async (req, res, next) => {
  try {
    const auth = req.headers.authorization;
    if (!auth || !auth.startsWith("Bearer ")) { res.status(401); throw new Error("Not authorized"); }
    const token = auth.split(" ")[1];
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(payload.id).select("-passwordHash -refreshToken");
    if (!user) { res.status(401); throw new Error("Not authorized"); }
    req.user = user;
    next();
  } catch (err) { next(err); }
};

export const permit = (...allowedRoles) => (req, res, next) => {
  if (!req.user) { res.status(401); return next(new Error("Not authorized")); }
  if (!allowedRoles.includes(req.user.role)) { res.status(403); return next(new Error("Forbidden")); }
  next();
};
