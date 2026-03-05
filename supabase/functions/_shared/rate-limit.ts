import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/**
 * Simple rate limiter using rate_limit_log table.
 * Returns true if the request should be BLOCKED.
 */
export async function isRateLimited(
  functionName: string,
  identifier: string, // user_id or IP
  maxRequests: number = 10,
  windowSeconds: number = 60,
): Promise<boolean> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const sb = createClient(supabaseUrl, serviceKey);

  const windowStart = new Date(Date.now() - windowSeconds * 1000).toISOString();

  // Count recent requests
  const { count } = await sb
    .from("rate_limit_log")
    .select("id", { count: "exact", head: true })
    .eq("function_name", functionName)
    .or(`user_id.eq.${identifier},ip_address.eq.${identifier}`)
    .gte("created_at", windowStart);

  if ((count ?? 0) >= maxRequests) {
    return true; // blocked
  }

  // Log this request
  await sb.from("rate_limit_log").insert({
    function_name: functionName,
    user_id: identifier.includes("-") ? identifier : null,
    ip_address: identifier.includes("-") ? null : identifier,
  });

  // Cleanup old entries (fire and forget)
  sb.from("rate_limit_log")
    .delete()
    .lt("created_at", new Date(Date.now() - 3600_000).toISOString())
    .then(() => {});

  return false;
}
