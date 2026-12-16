import { createHmac, randomInt, createHash, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { getRequestNow } from "../time";

export const PORTAL_COOKIE_NAME = "cm_portal_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface PortalSessionUser {
  id: string;
  studentType: "internal" | "external";
  fullName: string;
  username?: string;
  batch?: string;
  institute?: string | null;
  phone?: string;
  grade?: string;
  exp: number;
}

function getSessionSecret(): string {
  const secret = process.env.PORTAL_SESSION_SECRET;
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "PORTAL_SESSION_SECRET is missing or too short in production environment."
    );
  }
  // Development fallback only when env is not set yet
  return "cmwithramal-dev-fallback-secret-change-me";
}

function signPayload(encodedPayload: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export async function createSessionToken(
  user: Omit<PortalSessionUser, "exp">
): Promise<string> {
  const now = await getRequestNow();
  const payload: PortalSessionUser = {
    ...user,
    exp: Math.floor(now / 1000) + SESSION_MAX_AGE_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export async function verifySessionToken(token: string): Promise<PortalSessionUser | null> {
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  const expectedSig = signPayload(encoded);

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const now = await getRequestNow();

    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as PortalSessionUser;
    if (!parsed.exp || parsed.exp < Math.floor(now / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function setPortalSessionCookie(
  user: Omit<PortalSessionUser, "exp">
) {
  const token = await createSessionToken(user);
  const cookieStore = await cookies();
  cookieStore.set(PORTAL_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function getPortalSession(): Promise<PortalSessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(PORTAL_COOKIE_NAME)?.value;
  if (!token) return null;
  return await verifySessionToken(token);
}

export async function clearPortalSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(PORTAL_COOKIE_NAME);
}

export function generateSixDigitOtp(): string {
  return String(randomInt(100000, 1000000));
}

export function hashOtp(phone: string, otp: string): string {
  return createHash("sha256")
    .update(`${phone}:${otp}:${getSessionSecret()}`)
    .digest("hex");
}
