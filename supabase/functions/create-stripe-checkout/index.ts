import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { authenticateCaller } from "../_shared/retell.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const PLAN_PRICING: Record<string, { name: string; amountCents: number; description: string }> = {
  agency_starter: {
    name: "Invocal Agency Starter Platform",
    amountCents: 49900,
    description: "Platform access & maintenance for up to 5 client sub-accounts (Retell usage billed directly by Retell AI).",
  },
  agency_growth: {
    name: "Invocal Agency Growth Platform",
    amountCents: 129900,
    description: "Platform access & maintenance for up to 25 client sub-accounts (Retell usage billed directly by Retell AI).",
  },
  agency_enterprise: {
    name: "Invocal Enterprise Agency Platform",
    amountCents: 299900,
    description: "Platform access & maintenance for unlimited client sub-accounts (Retell usage billed directly by Retell AI).",
  },
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const auth = await authenticateCaller(req, supabase);
    if (!auth || !auth.userId) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { plan_id, agency_id, action = "checkout", return_url } = await req.json();

    if (!agency_id) {
      return new Response(
        JSON.stringify({ error: "agency_id is required for agency-level billing" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { data: agency } = await supabase
      .from("agencies")
      .select("id, name, owner_user_id, stripe_customer_id, support_email")
      .eq("id", agency_id)
      .maybeSingle();

    if (!agency) {
      return new Response(
        JSON.stringify({ error: "Agency not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Only agency owner or super_admin may manage agency billing
    const { data: roles } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", auth.userId);
    const isSuperAdmin = (roles || []).some((r) => r.role === "admin" || r.role === "super_admin");
    if (!isSuperAdmin && agency.owner_user_id !== auth.userId) {
      return new Response(
        JSON.stringify({ error: "Forbidden: only the agency owner or platform admin can manage billing" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const stripeSecretKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeSecretKey) {
      return new Response(
        JSON.stringify({
          error: "Stripe billing is not yet configured. Set STRIPE_SECRET_KEY in Supabase Edge Function secrets to enable live checkout.",
          code: "STRIPE_NOT_CONFIGURED",
        }),
        { status: 501, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const origin = return_url || req.headers.get("origin") || "http://localhost:8080";

    if (action === "portal") {
      if (!agency.stripe_customer_id) {
        return new Response(
          JSON.stringify({ error: "No active Stripe customer found for this agency yet. Choose a plan first." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      const portalParams = new URLSearchParams({
        customer: agency.stripe_customer_id,
        return_url: `${origin}/admin/billing`,
      });
      const portalRes = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeSecretKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: portalParams.toString(),
      });
      const portalData = await portalRes.json();
      if (!portalRes.ok) {
        return new Response(
          JSON.stringify({ error: portalData?.error?.message || "Failed to open Stripe billing portal" }),
          { status: portalRes.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({ url: portalData.url }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const plan = PLAN_PRICING[plan_id];
    if (!plan) {
      return new Response(
        JSON.stringify({ error: `Unknown platform plan: ${plan_id}` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const params = new URLSearchParams({
      mode: "subscription",
      success_url: `${origin}/admin/billing?checkout=success&plan=${encodeURIComponent(plan_id)}`,
      cancel_url: `${origin}/admin/billing?checkout=cancelled`,
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": "usd",
      "line_items[0][price_data][unit_amount]": String(plan.amountCents),
      "line_items[0][price_data][recurring][interval]": "month",
      "line_items[0][price_data][product_data][name]": plan.name,
      "line_items[0][price_data][product_data][description]": plan.description,
      "metadata[agency_id]": agency.id,
      "metadata[plan_id]": plan_id,
    });

    if (agency.stripe_customer_id) {
      params.set("customer", agency.stripe_customer_id);
    }

    const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeSecretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    const stripeData = await stripeRes.json();
    if (!stripeRes.ok) {
      return new Response(
        JSON.stringify({ error: stripeData?.error?.message || "Stripe checkout session failed" }),
        { status: stripeRes.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ url: stripeData.url, session_id: stripeData.id }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
