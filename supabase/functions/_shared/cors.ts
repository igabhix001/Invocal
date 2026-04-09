/**
 * CORS headers for Edge Functions
 * Configurable via environment variable
 */

// Get allowed origins from environment or use default
const ALLOWED_ORIGINS = Deno.env.get("ALLOWED_ORIGINS")?.split(",") || ["*"];

/**
 * Get CORS headers based on request origin
 */
export function getCorsHeaders(req?: Request): Record<string, string> {
  const origin = req?.headers.get("Origin") || "";
  
  // Check if origin is allowed
  let allowedOrigin = "*";
  if (ALLOWED_ORIGINS[0] !== "*") {
    if (ALLOWED_ORIGINS.includes(origin)) {
      allowedOrigin = origin;
    } else {
      // In production, don't allow unknown origins
      allowedOrigin = ALLOWED_ORIGINS[0];
    }
  }
  
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Max-Age": "86400",
  };
}

/**
 * Handle OPTIONS preflight request
 */
export function handleCors(req: Request): Response | null {
  if (req.method === "OPTIONS") {
    return new Response(null, { 
      status: 204,
      headers: getCorsHeaders(req) 
    });
  }
  return null;
}

/**
 * Create JSON response with CORS headers
 */
export function jsonResponse(
  data: any,
  status: number = 200,
  req?: Request
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...getCorsHeaders(req),
      "Content-Type": "application/json",
    },
  });
}

/**
 * Create error response with CORS headers
 */
export function errorResponse(
  message: string,
  status: number = 400,
  req?: Request
): Response {
  return jsonResponse({ error: message }, status, req);
}
