# Receipt & Document Checker

A small site that uploads a receipt or document to Veryfi and reports whether it looks AI-generated. Your API credentials stay on the server in `api/check.js`; the browser never sees them.

## Files

- `index.html`: upload page
- `api/check.js`: serverless function that calls Veryfi

## Setup

1. **Get your Veryfi keys** from app.veryfi.com (Keys / Settings section):
   - `CLIENT-ID`
   - `USERNAME` and `API KEY` (legacy), or a Bearer key starting with `vrfk_`
2. **Deploy on Vercel** (free tier works):
   - Push this folder to a GitHub repository.
   - Import it at vercel.com/new.
3. **Add environment variables** in Vercel (Project Settings > Environment Variables):
   - `VERYFI_CLIENT_ID`
   - `VERYFI_USERNAME` (not needed if you use a `vrfk_` Bearer key)
   - `VERYFI_API_KEY`
4. **Redeploy**, then open the site and test with a receipt.

## Testing locally

Install the Vercel CLI (`npm i -g vercel`), run `vercel dev` in this folder, and set the same variables in a `.env.local` file. Keep that file out of Git.

## Things to check before going live

- **Response fields.** `api/check.js` searches the Veryfi response for `ai_generated` and related fields. Test with a real receipt, then look at the "Full Veryfi response" section and adjust the field names if needed.
- **Which endpoint.** This uses `/documents/` for receipts and invoices. For other document types, Veryfi offers `/any-documents/`.
- **Pricing and free-trial limits.** Confirm these on Veryfi's site. Each check uses your Veryfi quota.
- **File size.** The page limits uploads to 4 MB, which fits Vercel's request limit.
- **Privacy.** Uploaded documents are sent to Veryfi. The function sets `auto_delete: true`, but confirm this option and your data-retention terms in Veryfi's documentation, and tell your users what happens to their files.
- **Results are a screening signal.** Don't treat a result as proof of fraud on its own.
