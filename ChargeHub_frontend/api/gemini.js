// Gemini relay (Vercel serverless function, pinned to the Mumbai region in vercel.json).
// The Gemini API refuses requests from the backend's hosting region ("User location is not supported"), so the
// backend sends its Gemini calls here instead. This function checks the shared secret, adds the API key and forwards
// the request unchanged. GEMINI_API_KEY and GEMINI_RELAY_SECRET are server-side settings: never prefix them with VITE_.
import { timingSafeEqual } from "node:crypto";

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const MODEL_NAME = /^[a-z0-9][a-z0-9.-]*$/;
const TIMEOUT_MS = 55000; // just under the function's 60 s limit

const sameSecret = (received, expected) => {
  const a = Buffer.from(String(received ?? ""));
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
};

const fail = (res, status, message) => res.status(status).json({ error: { code: status, message } });

export default async function handler(req, res) {
  if (req.method !== "POST") return fail(res, 405, "Method not allowed");
  const { GEMINI_API_KEY, GEMINI_RELAY_SECRET } = process.env;
  if (!GEMINI_API_KEY || !GEMINI_RELAY_SECRET) return fail(res, 503, "Relay is not configured");
  if (!sameSecret(req.headers["x-relay-secret"], GEMINI_RELAY_SECRET)) return fail(res, 401, "Unauthorized");

  const model = String(req.query.model ?? "");
  if (!MODEL_NAME.test(model)) return fail(res, 400, "Invalid model name");

  try {
    const response = await fetch(`${GEMINI_URL}/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_API_KEY },
      body: JSON.stringify(req.body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    res.status(response.status).setHeader("Content-Type", "application/json").send(await response.text());
  } catch (err) {
    return fail(res, err.name === "TimeoutError" ? 504 : 502, "Gemini could not be reached");
  }
}
