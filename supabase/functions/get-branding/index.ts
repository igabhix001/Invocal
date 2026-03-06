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
    const hostname = url.searchParams.get("hostname");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    let data: any = null;

    // Priority 1: lookup by account_id (UUID)
    if (accountId) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(accountId)) {
        return new Response(
          JSON.stringify({ error: "Valid account_id (UUID) is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const result = await supabase
        .from("sub_accounts")
        .select("settings, name")
        .eq("id", accountId)
        .single();
      if (!result.error) data = result.data;
    }
    // Priority 2: lookup by hostname (custom_domain in settings JSON)
    else if (hostname) {
      // Sanitize hostname: only allow valid domain characters
      const cleanHostname = hostname.toLowerCase().replace(/[^a-z0-9.\-]/g, "");
      if (cleanHostname && cleanHostname.length <= 253) {
        const result = await supabase
          .from("sub_accounts")
          .select("settings, name")
          .eq("status", "active");

        if (!result.error && result.data) {
          // Find the sub-account whose settings.custom_domain matches the hostname
          data = result.data.find((row: any) => {
            const s = row.settings as Record<string, any> | null;
            if (!s?.custom_domain) return false;
            return s.custom_domain.toLowerCase() === cleanHostname;
          }) || null;
        }
      }
    }

    if (!data) {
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
      login_bg_color: settings.login_bg_color && /^#[0-9a-fA-F]{6}$/.test(settings.login_bg_color)
        ? settings.login_bg_color
        : null,
      font_family: settings.font_family || null,
      terms_url: settings.terms_url || null,
      privacy_url: settings.privacy_url || null,
      docs_url: settings.docs_url || null,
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
