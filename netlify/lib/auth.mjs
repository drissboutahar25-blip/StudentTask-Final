
import {
  createHmac,
  createHash,
  randomBytes,
  timingSafeEqual
} from "node:crypto";

const COOKIE_NAME = "studenttask_session";
const SESSION_SECONDS = 8 * 60 * 60;

function sign(value) {
  return createHmac(
    "sha256",
    process.env.SESSION_SECRET
  ).update(value).digest("hex");
}

export function checkPassword(password) {
  const expected = process.env.APP_PASSWORD;

  if (!expected || typeof password !== "string") {
    return false;
  }

  const a = createHash("sha256")
    .update(password).digest();

  const b = createHash("sha256")
    .update(expected).digest();

  return timingSafeEqual(a, b);
}

export function createSessionCookie(request) {
  const expiry = Math.floor(Date.now() / 1000)
    + SESSION_SECONDS;

  const nonce = randomBytes(16).toString("hex");
  const payload = `${expiry}.${nonce}`;
  const token = `${payload}.${sign(payload)}`;

  const secure = new URL(request.url).protocol === "https:"
    ? "; Secure"
    : "";

  return `${COOKIE_NAME}=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${SESSION_SECONDS}${secure}`;
}

export function isLoggedIn(request) {
  const secret = process.env.SESSION_SECRET;

  if (!secret || secret.length < 32) {
    return false;
  }

  const cookies = request.headers.get("cookie") || "";
  const cookie = cookies.split(";").map(c => c.trim())
    .find(c => c.startsWith(`${COOKIE_NAME}=`));

  if (!cookie) return false;

  const token = cookie.substring(COOKIE_NAME.length + 1);
  const match = token.match(/^(\d+)\.([a-f0-9]{32})\.([a-f0-9]{64})$/);

  if (!match) return false;

  const [, expiry, nonce, signature] = match;

  if (Number(expiry) <= Math.floor(Date.now() / 1000)) {
    return false;
  }

  const expected = sign(`${expiry}.${nonce}`);

  return timingSafeEqual(
    Buffer.from(signature, "hex"),
    Buffer.from(expected, "hex")
  );
}
