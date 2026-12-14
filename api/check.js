// Vercel serverless function: POST /api/check
// Body: { "file_data": "<base64 string>", "file_name": "receipt.jpg" }
// Credentials come from environment variables, never from the browser.

const VERYFI_URL = "https://api.veryfi.com/api/v8/partner/documents/";

function authHeaders() {
  const clientId = process.env.VERYFI_CLIENT_ID;
  const username = process.env.VERYFI_USERNAME;
  const apiKey = process.env.VERYFI_API_KEY;

  if (!clientId || !apiKey) {
    throw new Error("Server is missing VERYFI_CLIENT_ID or VERYFI_API_KEY.");
  }

  const headers = {
    "CLIENT-ID": clientId,
    "Content-Type": "application/json",
  };

  // Bearer keys start with "vrfk_"; legacy keys need username:apikey.
  if (apiKey.startsWith("vrfk_")) {
    headers["AUTHORIZATION"] = `Bearer ${apiKey}`;
  } else {
    if (!username) throw new Error("Server is missing VERYFI_USERNAME.");
    headers["AUTHORIZATION"] = `apikey ${username}:${apiKey}`;
  }
  return headers;
}

// Search the Veryfi response for any AI-generation signal.
// The exact response layout can vary, so we look through it recursively
// instead of relying on one fixed path.
function findAiSignals(obj, found = []) {
  if (obj && typeof obj === "object") {
    for (const [key, value] of Object.entries(obj)) {
      const k = key.toLowerCase();
      if (k === "ai_generated" && typeof value === "object" && value !== null) {
        found.push({ field: "ai_generated", detail: value });
      }
      if (
        (k === "blueprint_name" || k === "name" || k === "type") &&
        typeof value === "string" &&
        value.toLowerCase().includes("ai generated")
      ) {
        found.push({ field: key, detail: value });
      }
      if (typeof value === "object") findAiSignals(value, found);
    }
  }
  return found;
}

function findAiScore(obj) {
  let best = null;
  (function walk(o) {
    if (o && typeof o === "object") {
      for (const [key, value] of Object.entries(o)) {
        if (key.toLowerCase() === "ai_generated" && value && typeof value === "object" && typeof value.score === "number") {
          best = best === null ? value.score : Math.max(best, value.score);
        }
        walk(value);
      }
    }
  })(obj);
  return best;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST." });
  }

  const { file_data, file_name } = req.body || {};
  if (!file_data || typeof file_data !== "string") {
    return res.status(400).json({ error: "No file received." });
  }

  try {
    const veryfiRes = await fetch(VERYFI_URL, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        file_name: file_name || "upload.jpg",
        file_data,
        auto_delete: true,
      }),
    });

    const data = await veryfiRes.json().catch(() => ({}));
    if (!veryfiRes.ok) {
      return res.status(veryfiRes.status).json({
        error: "Veryfi rejected the request.",
        details: data,
      });
    }

    const score = findAiScore(data);
    const signals = findAiSignals(data);
    const flagged = signals.length > 0 || (score !== null && score >= 0.5);

    return res.status(200).json({
      verdict: flagged ? "likely_ai_generated" : "no_ai_signal_found",
      ai_score: score,
      signals,
      merchant: data.vendor?.name ?? null,
      total: data.total ?? null,
      date: data.date ?? null,
      raw: data,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Unexpected error." });
  }
}
