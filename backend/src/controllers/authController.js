import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const ACCESS_EXPIRES = process.env.ACCESS_TOKEN_EXPIRES_IN || "15m";
const REFRESH_EXPIRES = process.env.REFRESH_TOKEN_EXPIRES_IN || "30d";

function signAccess(user) {
  return jwt.sign({ id: user._id, role: user.role, email: user.email }, JWT_SECRET, { expiresIn: ACCESS_EXPIRES });
}
function signRefresh(user) {
  return jwt.sign({ id: user._id }, JWT_REFRESH_SECRET, { expiresIn: REFRESH_EXPIRES });
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role
  };
}

export const register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    if (!name || !email || !password) { res.status(400); throw new Error("name,email,password required"); }
    const exists = await User.findOne({ email });
    if (exists) { res.status(409); throw new Error("Email already registered"); }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);
    const user = await User.create({ name, email, passwordHash, role: role || "staff" });

    const accessToken = signAccess(user);
    const refreshToken = signRefresh(user);

    user.refreshToken = refreshToken;
    await user.save();

    res.status(201).json({ user: publicUser(user), accessToken, refreshToken });
  } catch (err) { next(err); }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) { res.status(400); throw new Error("email,password required"); }
    const user = await User.findOne({ email });
    if (!user) { res.status(401); throw new Error("Invalid credentials"); }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) { res.status(401); throw new Error("Invalid credentials"); }

    const accessToken = signAccess(user);
    const refreshToken = signRefresh(user);

    user.refreshToken = refreshToken;
    await user.save();

    res.json({ user: publicUser(user), accessToken, refreshToken });
  } catch (err) { next(err); }
};

export const refreshToken = async (req, res, next) => {
  try {
    // Accept token in body or cookie
    const token = req.body.refreshToken || req.cookies?.refreshToken;
    if (!token) { res.status(401); throw new Error("No refresh token provided"); }

    let payload;
    try { payload = jwt.verify(token, JWT_REFRESH_SECRET); } catch (e) { res.status(401); throw new Error("Invalid refresh token"); }

    const user = await User.findById(payload.id);
    if (!user || user.refreshToken !== token) { res.status(401); throw new Error("Invalid refresh token"); }

    const newAccess = signAccess(user);
    const newRefresh = signRefresh(user);

    user.refreshToken = newRefresh;
    await user.save();

    res.json({ accessToken: newAccess, refreshToken: newRefresh, user: publicUser(user) });
  } catch (err) { next(err); }
};

export const logout = async (req, res, next) => {
  try {
    const token = req.body.refreshToken || req.cookies?.refreshToken;
    if (!token) return res.json({ success: true });
    let payload;
    try { payload = jwt.verify(token, JWT_REFRESH_SECRET); } catch (e) { return res.json({ success: true }); }
    await User.findByIdAndUpdate(payload.id, { $set: { refreshToken: null } });
    res.json({ success: true });
  } catch (err) { next(err); }
};

export const me = async (req, res, next) => {
  try {
    res.json({ user: publicUser(req.user) });
  } catch (err) {
    next(err);
  }
};
