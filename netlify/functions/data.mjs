// Gift Book backend: stores all data as one JSON document in Netlify Blobs.
//
// Two logins:
//   GIFTS_PASSWORD   – owner: sees and edits everything.
//   PARTNER_PASSWORD – partner (optional): sees and edits everything EXCEPT people
//                      the owner has ticked "Hide from partner", and their gifts.
//                      Hidden data is filtered out here, so it never reaches the
//                      partner's browser.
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
const same = (a, b) => timingSafeEqual(hash(a), hash(b));

function roleFor(given) {
  const owner = process.env.GIFTS_PASSWORD;
  const partner = process.env.PARTNER_PASSWORD;
  if (given && same(given, owner)) return "owner";
  if (given && partner && same(given, partner)) return "partner";
  return null;
}

const hiddenIds = (data) => new Set((data?.people || []).filter((p) => p.hiddenFromPartner).map((p) => p.id));

// What the partner is allowed to see.
function partnerView(data) {
  const hidden = hiddenIds(data);
  return {
    people: data.people.filter((p) => !hidden.has(p.id)),
    gifts: data.gifts.filter((g) => !hidden.has(g.personId)),
    updatedAt: data.updatedAt,
  };
}

// Combine the partner's edits with the hidden people/gifts they can't see.
function mergePartner(current, body) {
  const hidden = hiddenIds(current);
  const people = body.people
    .filter((p) => p && !hidden.has(p.id))
    .map(({ hiddenFromPartner, ...p }) => p); // partner can't change who is hidden
  const gifts = body.gifts.filter((g) => g && !hidden.has(g.personId));
  return {
    people: [...people, ...current.people.filter((p) => hidden.has(p.id))],
    gifts: [...gifts, ...current.gifts.filter((g) => hidden.has(g.personId))],
  };
}

export default async (req) => {
  if (!process.env.GIFTS_PASSWORD) {
    return json({ error: "GIFTS_PASSWORD is not set in Netlify environment variables." }, 500);
  }

  const auth = req.headers.get("authorization") || "";
  const role = roleFor(auth.startsWith("Bearer ") ? auth.slice(7) : "");
  if (!role) return json({ error: "Wrong password" }, 401);

  const store = getStore({ name: "gift-book", consistency: "strong" });
  const empty = { people: [], gifts: [], updatedAt: null };

  if (req.method === "GET") {
    const data = (await store.get(KEY, { type: "json" })) ?? empty;
    return json({ ...(role === "partner" ? partnerView(data) : data), role });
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
    const stored = await store.get(KEY, { type: "json" });
    if (stored && stored.updatedAt !== body.baseUpdatedAt) {
      return json({ error: "conflict", data: { ...(role === "partner" ? partnerView(stored) : stored), role } }, 409);
    }

    const current = stored ?? empty;
    const merged = role === "partner" ? mergePartner(current, body) : { people: body.people, gifts: body.gifts };
    const updatedAt = new Date().toISOString();
    const next = { ...merged, updatedAt };
    await store.setJSON(KEY, next);
    // Keep one automatic backup per day.
    await store.setJSON(`backup-${updatedAt.slice(0, 10)}`, next);

    return json({ ok: true, updatedAt });
  }

  return json({ error: "Method not allowed" }, 405);
};

export const config = { path: "/api/data" };
