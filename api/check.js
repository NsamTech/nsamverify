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
      }),
    });

    const data = await veryfiRes.json().catch(() => ({}));
    if (!veryfiRes.ok) {
      return res.status(veryfiRes.status).json({
        error: "Veryfi rejected the request.",
        details: data,
      });
    }

    // Flag only when Veryfi itself marks a page as AI-generated.
    const pages = Array.isArray(data.meta?.pages) ? data.meta.pages : [];
    const aiFlagged = pages.some((p) => p.ai_generated?.value === true);

    // The raw model score is returned for reference only.
    // Its exact meaning hasn't been confirmed, so it is not shown as a percentage.
    const rawScore = pages.length ? pages[0].ai_generated?.score ?? null : null;

    return res.status(200).json({
      verdict: aiFlagged ? "likely_ai_generated" : "no_ai_signal_found",
      raw_score: rawScore,
      fraud_decision: data.meta?.fraud?.decision ?? null,
      merchant: data.vendor?.name ?? null,
      total: data.total ?? null,
      date: data.date ?? null,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Unexpected error." });
  }
}
