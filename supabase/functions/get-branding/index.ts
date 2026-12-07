import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isRateLimited } from "../_shared/rate-limit.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const safeHex = (val: unknown): string | null =>
  typeof val === "string" && /^#[0-9a-fA-F]{6}$/.test(val) ? val : null;

const safeHttpUrl = (val: unknown): string | null =>
  typeof val === "string" && /^https?:\/\//i.test(val) ? val : null;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (await isRateLimited("get-branding", clientIp, 30, 60)) {
      return new Response(
        JSON.stringify({ error: "Too many requests. Please try again later." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const url = new URL(req.url);
    const accountId = url.searchParams.get("account_id");
    const agencyIdParam = url.searchParams.get("agency_id");
    const hostname = url.searchParams.get("hostname");
    const subdomainParam = url.searchParams.get("subdomain");

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    let agencyRow: Record<string, unknown> | null = null;
    let subRow: Record<string, unknown> | null = null;

    // 1. Lookup by sub-account UUID (and merge parent agency branding)
    if (accountId) {
      if (!uuidRegex.test(accountId)) {
        return new Response(
          JSON.stringify({ error: "Valid account_id (UUID) is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const { data: sa } = await supabase
        .from("sub_accounts")
        .select("id, agency_id, name, status, deleted_at, settings")
        .eq("id", accountId)
        .maybeSingle();

      if (sa && sa.status === "active" && !sa.deleted_at) {
        subRow = sa;
        if (sa.agency_id) {
          const { data: ag } = await supabase
            .from("agencies")
            .select("id, name, logo_url, favicon_url, primary_color, secondary_color, support_email, subdomain, custom_domain, status, deleted_at")
            .eq("id", sa.agency_id)
            .maybeSingle();
          if (ag && ag.status === "active" && !ag.deleted_at) {
            agencyRow = ag;
          } else {
            subRow = null;
          }
        }
      }
    }
    // 2. Lookup by explicit agency UUID
    else if (agencyIdParam) {
      if (!uuidRegex.test(agencyIdParam)) {
        return new Response(
          JSON.stringify({ error: "Valid agency_id (UUID) is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const { data: ag } = await supabase
        .from("agencies")
        .select("id, name, logo_url, favicon_url, primary_color, secondary_color, support_email, subdomain, custom_domain, status, deleted_at")
        .eq("id", agencyIdParam)
        .maybeSingle();
      if (ag && ag.status === "active" && !ag.deleted_at) {
        agencyRow = ag;
      }
    }
    // 3. Lookup by subdomain or hostname (agencies first, then sub_accounts custom_domain fallback)
    else if (subdomainParam || hostname) {
      const cleanSub = subdomainParam
        ? subdomainParam.toLowerCase().replace(/[^a-z0-9-]/g, "")
        : "";
      const cleanHostname = hostname
        ? hostname.toLowerCase().replace(/[^a-z0-9.-]/g, "")
        : "";

      if (cleanHostname && cleanHostname.length <= 253) {
        const { data: customAgency } = await supabase
          .from("agencies")
          .select("id, name, logo_url, favicon_url, primary_color, secondary_color, support_email, subdomain, custom_domain, status, deleted_at")
          .eq("custom_domain", cleanHostname)
          .maybeSingle();
        if (customAgency && customAgency.status === "active" && !customAgency.deleted_at) {
          agencyRow = customAgency;
        }
      }

      if (!agencyRow) {
        const inferredSub =
          cleanSub ||
          (cleanHostname.split(".").length >= 3 ? cleanHostname.split(".")[0] : "");
        if (inferredSub && inferredSub !== "www" && inferredSub !== "app") {
          const { data: subAgency } = await supabase
            .from("agencies")
            .select("id, name, logo_url, favicon_url, primary_color, secondary_color, support_email, subdomain, custom_domain, status, deleted_at")
            .eq("subdomain", inferredSub)
            .maybeSingle();
          if (subAgency && subAgency.status === "active" && !subAgency.deleted_at) {
            agencyRow = subAgency;
          }
        }
      }

      if (!agencyRow && cleanHostname && cleanHostname.length <= 253) {
        const { data: activeSubs } = await supabase
          .from("sub_accounts")
          .select("id, agency_id, name, settings, status, deleted_at")
          .eq("status", "active");
        if (activeSubs) {
          subRow =
            activeSubs.find((row) => {
              const s = row.settings as Record<string, unknown> | null;
              return typeof s?.custom_domain === "string" && s.custom_domain.toLowerCase() === cleanHostname && !row.deleted_at;
            }) || null;

          if (subRow?.agency_id) {
            const { data: ag } = await supabase
              .from("agencies")
              .select("id, name, logo_url, favicon_url, primary_color, secondary_color, support_email, subdomain, custom_domain, status, deleted_at")
              .eq("id", subRow.agency_id)
              .maybeSingle();
            if (ag && ag.status === "active" && !ag.deleted_at) {
              agencyRow = ag;
            } else {
              subRow = null;
            }
          }
        }
      }
    }

    if (!agencyRow && !subRow) {
      return new Response(
        JSON.stringify({ error: "Account not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const settings = (subRow?.settings as Record<string, unknown>) || {};

    const branding = {
      agency_id: (agencyRow?.id as string) || (subRow?.agency_id as string) || null,
      brand_name:
        (settings.brand_name as string) ||
        (agencyRow?.name as string) ||
        (subRow?.name as string) ||
        null,
      accent_color: safeHex(settings.accent_color) || safeHex(agencyRow?.primary_color) || null,
      secondary_color: safeHex(settings.secondary_color) || safeHex(agencyRow?.secondary_color) || null,
      logo_url: safeHttpUrl(settings.logo_url) || safeHttpUrl(agencyRow?.logo_url) || null,
      favicon_url: safeHttpUrl(settings.favicon_url) || safeHttpUrl(agencyRow?.favicon_url) || null,
      support_email: (settings.support_email as string) || (agencyRow?.support_email as string) || null,
      login_bg_color: safeHex(settings.login_bg_color) || null,
      font_family: (settings.font_family as string) || null,
      terms_url: safeHttpUrl(settings.terms_url) || null,
      privacy_url: safeHttpUrl(settings.privacy_url) || null,
      docs_url: safeHttpUrl(settings.docs_url) || null,
    };

    return new Response(JSON.stringify(branding), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=300, s-maxage=600",
      },
    });
  } catch {
    return new Response(
      JSON.stringify({ error: "Internal server error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
