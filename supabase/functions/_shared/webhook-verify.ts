/**
 * Webhook signature verification for Retell AI
 * 
 * Retell signs webhooks with HMAC-SHA256 using your API key as the secret.
 * The signature is in the `x-retell-signature` header.
 * 
 * See: https://docs.retellai.com/features/webhook#verify-webhook-signature
 */

/**
 * Verify a Retell webhook signature.
 * @param body - Raw request body as string
 * @param signature - Value of x-retell-signature header
 * @param apiKey - The Retell API key used as HMAC secret
 * @returns true if signature is valid
 */
export async function verifyRetellSignature(
  body: string,
  signature: string,
  apiKey: string
): Promise<boolean> {
  if (!signature || !apiKey || !body) {
    return false;
  }

  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(apiKey),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );

    const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(body));
    const computedHex = Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    // Constant-time comparison
    if (computedHex.length !== signature.length) return false;
    let mismatch = 0;
    for (let i = 0; i < computedHex.length; i++) {
      mismatch |= computedHex.charCodeAt(i) ^ signature.charCodeAt(i);
    }
    return mismatch === 0;
  } catch (e) {
    console.error("Retell signature verification error:", e);
    return false;
  }
}

/**
 * Verify a Twilio webhook signature.
 * Uses X-Twilio-Signature header with HMAC-SHA1.
 * @param url - The full webhook URL
 * @param params - The POST parameters
 * @param signature - Value of X-Twilio-Signature header
 * @param authToken - Twilio Auth Token
 * @returns true if signature is valid
 */
export async function verifyTwilioSignature(
  url: string,
  params: Record<string, string>,
  signature: string,
  authToken: string
): Promise<boolean> {
  if (!signature || !authToken) return false;

  try {
    // Sort params and concat: url + key1value1key2value2...
    const sortedKeys = Object.keys(params).sort();
    let data = url;
    for (const key of sortedKeys) {
      data += key + params[key];
    }

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(authToken),
      { name: "HMAC", hash: "SHA-1" },
      false,
      ["sign"]
    );

    const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
    const computedBase64 = btoa(String.fromCharCode(...new Uint8Array(sig)));

    // Constant-time comparison
    if (computedBase64.length !== signature.length) return false;
    let mismatch = 0;
    for (let i = 0; i < computedBase64.length; i++) {
      mismatch |= computedBase64.charCodeAt(i) ^ signature.charCodeAt(i);
    }
    return mismatch === 0;
  } catch (e) {
    console.error("Twilio signature verification error:", e);
    return false;
  }
}
