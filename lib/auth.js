import crypto from "crypto";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { one } from "./db";

const SECRET = process.env.APP_SECRET || "dev-insecure-secret-change-me";
const COOKIE = "ot_session";
const MAX_AGE = 60 * 60 * 24 * 7; // 7 dagen

function sign(userId) {
  const exp = Date.now() + MAX_AGE * 1000;
  const payload = `${userId}.${exp}`;
  const b64 = Buffer.from(payload).toString("base64url");
  const sig = crypto.createHmac("sha256", SECRET).update(payload).digest("hex");
  return `${b64}.${sig}`;
}

export function verifyToken(token) {
  if (!token || !token.includes(".")) return null;
  const [b64, sig] = token.split(".");
  let payload;
  try {
    payload = Buffer.from(b64, "base64url").toString();
  } catch {
    return null;
  }
  const expected = crypto.createHmac("sha256", SECRET).update(payload).digest("hex");
  if (expected.length !== (sig || "").length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return null;
  const [userId, exp] = payload.split(".");
  if (Number(exp) < Date.now()) return null;
  return userId;
}

export function hashPassword(pw) {
  return bcrypt.hashSync(pw, 10);
}

export async function authenticate(email, password) {
  const user = await one("SELECT * FROM users WHERE email = $1", [String(email || "").toLowerCase()]);
  if (!user) return null;
  if (!bcrypt.compareSync(password || "", user.password_hash)) return null;
  return user;
}

export function makeSessionCookie(userId) {
  return {
    name: COOKIE,
    value: sign(userId),
    options: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: MAX_AGE,
    },
  };
}

export const SESSION_COOKIE = COOKIE;

// Huidige ingelogde gebruiker (server components / route handlers)
export async function currentUser() {
  const token = cookies().get(COOKIE)?.value;
  const userId = verifyToken(token);
  if (!userId) return null;
  return one("SELECT id, email, name, role FROM users WHERE id = $1", [userId]);
}
