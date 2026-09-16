import { cookies } from "next/headers";
import { SessionUser } from "./types";

const SESSION_COOKIE = "bingepulse_session";
const JWT_SECRET = process.env.JWT_SECRET || "bingepulse-crypto-secret-key-yvanmigisha-2026";

// HMAC-SHA256 Token Signature Helpers
async function signToken(payload: any): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(JSON.stringify(payload));
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(JWT_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, data);
  
  // Custom base64Url encoding to avoid cookie-unsafe characters
  const signatureBase64 = btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
    
  const payloadBase64 = btoa(JSON.stringify(payload))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

  return `${payloadBase64}.${signatureBase64}`;
}

async function verifyToken(token: string): Promise<any | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payloadBase64, signatureBase64] = parts;
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(JWT_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    // Reconstruct base64 padding if needed
    const padBase64 = (str: string) => {
      let main = str.replace(/-/g, "+").replace(/_/g, "/");
      while (main.length % 4) main += "=";
      return main;
    };

    const payloadStr = atob(padBase64(payloadBase64));
    const payload = JSON.parse(payloadStr);

    if (payload.exp && Date.now() > payload.exp) {
      return null;
    }

    const data = encoder.encode(payloadStr);
    const signatureBinary = new Uint8Array(
      atob(padBase64(signatureBase64))
        .split("")
        .map((c) => c.charCodeAt(0))
    );

    const isValid = await crypto.subtle.verify("HMAC", key, signatureBinary, data);
    return isValid ? payload : null;
  } catch (e) {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const session = await verifyToken(token);
    if (!session) return null;
    return {
      email: session.email,
      role: session.role,
    };
  } catch (e) {
    return null;
  }
}

export async function setSessionUser(email: string, role: "admin" | "user") {
  const ONE_MONTH_SECONDS = 30 * 24 * 60 * 60; // 30 days
  const ONE_MONTH_MS = ONE_MONTH_SECONDS * 1000;

  const payload = {
    email: email.toLowerCase().trim(),
    role,
    exp: Date.now() + ONE_MONTH_MS, // 1 month
  };
  const token = await signToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ONE_MONTH_SECONDS, // 1 month
  });
}

export async function clearSessionUser() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}
