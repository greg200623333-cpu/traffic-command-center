import { SignJWT, jwtVerify } from "jose";
import { compare, hash } from "bcryptjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const COOKIE_NAME = "shumai_session";
const OPERATOR_COOKIE = "shumai_operator_name";
const REMEMBER_COOKIE = "shumai_remember_me";
const CSRF_COOKIE = "shumai_csrf";

function getSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is required");
  }
  if (secret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long");
  }
  return new TextEncoder().encode(secret);
}

export interface JwtPayload {
  sub: string;
  username: string;
  operatorName: string;
  role: string;
}

export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, 12);
}

export async function comparePassword(plain: string, hashed: string): Promise<boolean> {
  return compare(plain, hashed);
}

export async function signJwt(payload: JwtPayload): Promise<string> {
  return new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("15d")
    .sign(getSecret());
}

export async function verifyJwt(token: string): Promise<JwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret(), { clockTolerance: 60 });
    return payload as unknown as JwtPayload;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<JwtPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifyJwt(token);
}

export function setAuthCookies(
  response: NextResponse,
  payload: { token: string; operatorName: string; remember: boolean }
): NextResponse {
  const maxAge = payload.remember ? 60 * 60 * 24 * 15 : undefined;

  response.cookies.set({
    name: COOKIE_NAME,
    value: payload.token,
    httpOnly: true,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge,
  });

  response.cookies.set({
    name: OPERATOR_COOKIE,
    value: payload.operatorName,
    httpOnly: true,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge,
  });

  const csrfToken = crypto.randomUUID();
  response.cookies.set({
    name: CSRF_COOKIE,
    value: csrfToken,
    httpOnly: false,
    path: "/",
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge,
  });

  if (payload.remember) {
    response.cookies.set({
      name: REMEMBER_COOKIE,
      value: "true",
      httpOnly: false,
      path: "/",
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge,
    });
  } else {
    response.cookies.set({
      name: REMEMBER_COOKIE,
      value: "",
      httpOnly: false,
      path: "/",
      maxAge: 0,
    });
  }

  return response;
}

export async function getCsrfToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(CSRF_COOKIE)?.value ?? null;
}

export function clearAuthCookies(response: NextResponse): NextResponse {
  response.cookies.set({ name: COOKIE_NAME, value: "", httpOnly: true, path: "/", maxAge: 0 });
  response.cookies.set({ name: OPERATOR_COOKIE, value: "", httpOnly: false, path: "/", maxAge: 0 });
  response.cookies.set({ name: REMEMBER_COOKIE, value: "", httpOnly: false, path: "/", maxAge: 0 });
  response.cookies.set({ name: CSRF_COOKIE, value: "", httpOnly: true, path: "/", maxAge: 0 });
  return response;
}
