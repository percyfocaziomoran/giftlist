// Gift Book backend: stores all data as one JSON document in Netlify Blobs.
// Protected by a shared password set in the GIFTS_PASSWORD environment variable.
import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual } from "node:crypto";

const KEY = "data";
const MAX_BYTES = 4_000_000;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

const hash = (s) => createHash("sha256").update(String(s)).digest();

export default async (req) => {
  const password = process.env.GIFTS_PASSWORD;
  if (!password) {
    return json({ error: "GIFTS_PASSWORD is not set in Netlify environment variables." }, 500);
  }

  const auth = req.headers.get("authorization") || "";
  const given = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!timingSafeEqual(hash(given), hash(password))) {
    return json({ error: "Wrong password" }, 401);
  }

  const store = getStore({ name: "gift-book", consistency: "strong" });

  if (req.method === "GET") {
    const data = await store.get(KEY, { type: "json" });
    return json(data ?? { people: [], gifts: [], updatedAt: null });
  }

  if (req.method === "PUT") {
    const text = await req.text();
    if (text.length > MAX_BYTES) return json({ error: "Data too large" }, 413);

    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return json({ error: "Invalid JSON" }, 400);
    }
    if (!Array.isArray(body.people) || !Array.isArray(body.gifts)) {
      return json({ error: "Expected { people: [], gifts: [] }" }, 400);
    }

    // Stop two devices from silently overwriting each other.
    const current = await store.get(KEY, { type: "json" });
    if (current && current.updatedAt !== body.baseUpdatedAt) {
      return json({ error: "conflict", data: current }, 409);
    }

    const updatedAt = new Date().toISOString();
    const next = { people: body.people, gifts: body.gifts, updatedAt };
    await store.setJSON(KEY, next);
    // Keep one automatic backup per day.
    await store.setJSON(`backup-${updatedAt.slice(0, 10)}`, next);

    return json({ ok: true, updatedAt });
  }

  return json({ error: "Method not allowed" }, 405);
};

export const config = { path: "/api/data" };
