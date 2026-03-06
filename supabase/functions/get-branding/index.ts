import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isRateLimited } from "../_shared/rate-limit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Rate limit: 30 req / 60 sec per IP
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (await isRateLimited("get-branding", clientIp, 30, 60)) {
      return new Response(
        JSON.stringify({ error: "Too many requests. Please try again later." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const url = new URL(req.url);
    const accountId = url.searchParams.get("account_id");

    // Validate account_id is a UUID to prevent injection
    if (!accountId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(accountId)) {
      return new Response(
        JSON.stringify({ error: "Valid account_id (UUID) is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data, error } = await supabase
      .from("sub_accounts")
      .select("settings, name")
      .eq("id", accountId)
      .single();

    if (error || !data) {
      return new Response(
        JSON.stringify({ error: "Account not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const settings = (data.settings as Record<string, any>) || {};

    // Sanitize logo_url: only allow http(s) URLs
    let logoUrl = settings.logo_url || null;
    if (logoUrl && !/^https?:\/\//i.test(logoUrl)) {
      logoUrl = null;
    }

    // Only return branding-safe fields, never sensitive data
    const branding = {
      brand_name: settings.brand_name || data.name || null,
      accent_color: settings.accent_color && /^#[0-9a-fA-F]{6}$/.test(settings.accent_color)
        ? settings.accent_color
        : null,
      logo_url: logoUrl,
      support_email: settings.support_email || null,
    };

    return new Response(JSON.stringify(branding), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=300, s-maxage=600",
      },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
