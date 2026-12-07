import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { authenticateCaller, resolveRetellContext } from "../_shared/retell.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function normalizePhone(raw: string | null | undefined, defaultCountry = "91"): string {
  if (!raw) return "";
  const str = String(raw).trim();
  const digits = str.replace(/\D/g, "");
  if (str.startsWith("+")) return "+" + digits;
  if (str.startsWith("00") && digits.length > 2) return "+" + digits.substring(2);
  if (str.startsWith("0") && !str.startsWith("00") && digits.length === 11) {
    return `+${defaultCountry}${digits.substring(1)}`;
  }
  if (digits.length === 10) return `+${defaultCountry}${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return "+" + digits;
  return str;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    const caller = await authenticateCaller(req, supabaseAdmin);
    if (!caller) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }

    const { campaign_id, sub_account_id, agency_id } = await req.json();
    if (!campaign_id) {
      return new Response(JSON.stringify({ error: "Missing campaign_id" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 400,
      });
    }

    const { data: campaign, error: campaignError } = await supabaseAdmin
      .from("campaigns")
      .select("*")
      .eq("id", campaign_id)
      .single();

    if (campaignError || !campaign) {
      return new Response(JSON.stringify({ error: "Campaign not found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 404,
      });
    }

    // Verify caller authorization and tenant active status + encrypted key availability
    const retellCtx = await resolveRetellContext(supabaseAdmin, {
      userId: caller.userId,
      isServiceRole: caller.isServiceRole,
      agencyId: agency_id || campaign.agency_id || null,
      subAccountId: sub_account_id || campaign.sub_account_id || null,
      campaignId: campaign.id,
    });

    if (!retellCtx.ok) {
      return new Response(JSON.stringify({ error: retellCtx.error, code: retellCtx.code }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: retellCtx.status,
      });
    }

    const now = new Date();

    const scheduleDays: string[] = campaign.schedule_days || [];
    if (scheduleDays.length > 0) {
      const fullDayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const shortDayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const currentDayName = fullDayNames[now.getUTCDay()];
      const currentShortDay = shortDayNames[now.getUTCDay()];
      const isScheduledDay = scheduleDays.some((d) => d === currentDayName || d === currentShortDay);

      if (!isScheduledDay) {
        return new Response(
          JSON.stringify({
            error: `Campaign not scheduled for ${currentDayName}. Allowed: ${scheduleDays.join(", ")}`,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
        );
      }
    }

    const startTime = campaign.schedule_start_time;
    const endTime = campaign.schedule_end_time;
    if (startTime && endTime) {
      const currentTime = `${String(now.getUTCHours()).padStart(2, "0")}:${String(now.getUTCMinutes()).padStart(2, "0")}`;
      if (currentTime < startTime || currentTime > endTime) {
        return new Response(JSON.stringify({ error: "Outside schedule window" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 400,
        });
      }
    }

    // Scope DNC lookup to tenant
    let dncQuery = supabaseAdmin.from("dnc_numbers").select("phone");
    if (retellCtx.subAccountId) {
      dncQuery = dncQuery.or(`sub_account_id.eq.${retellCtx.subAccountId},sub_account_id.is.null`);
    } else if (retellCtx.agencyId) {
      dncQuery = dncQuery.or(`agency_id.eq.${retellCtx.agencyId},agency_id.is.null`);
    }
    const { data: dncData } = await dncQuery;

    const dncSet = new Set<string>();
    for (const d of dncData || []) {
      const normalized = normalizePhone(d.phone);
      const digitsOnly = d.phone?.replace(/\D/g, "") || "";
      if (normalized) dncSet.add(normalized);
      if (digitsOnly) dncSet.add(digitsOnly);
      if (d.phone) dncSet.add(d.phone);
    }

    const { data: campaignLeadsData } = await supabaseAdmin
      .from("campaign_leads")
      .select("lead_id, leads(*)")
      .eq("campaign_id", campaign_id)
      .eq("called", false);

    if (!campaignLeadsData || campaignLeadsData.length === 0) {
      return new Response(JSON.stringify({ message: "No more leads to call", total_leads: 0, called_count: 0, failed_count: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    let leads = campaignLeadsData.map((cl) => cl.leads).filter((l) => !!l);

    const initialLeadCount = leads.length;
    leads = leads.filter((l) => {
      const normalized = normalizePhone(l.phone);
      const digitsOnly = (l.phone || "").replace(/\D/g, "");
      return !dncSet.has(normalized) && !dncSet.has(digitsOnly) && !dncSet.has(l.phone);
    });
    const skipped_dnc = initialLeadCount - leads.length;

    const dailyLimit = campaign.daily_call_limit || 50;
    const startOfDay = new Date(now);
    startOfDay.setUTCHours(0, 0, 0, 0);

    const { count: callsToday } = await supabaseAdmin
      .from("calls")
      .select("*", { count: "exact", head: true })
      .eq("campaign_id", campaign_id)
      .gte("created_at", startOfDay.toISOString());

    if (callsToday !== null && callsToday >= dailyLimit) {
      return new Response(
        JSON.stringify({ error: "Daily call limit reached", calls_today: callsToday, limit: dailyLimit }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 },
      );
    }

    const availableLimit = dailyLimit - (callsToday || 0);
    leads = leads.slice(0, availableLimit);

    const interval_ms = 1500;
    let called_count = 0;
    let failed_count = 0;

    for (const lead of leads) {
      const { data: claimData, error: claimError } = await supabaseAdmin
        .from("campaign_leads")
        .update({ called: true })
        .eq("campaign_id", campaign_id)
        .eq("lead_id", lead.id)
        .eq("called", false)
        .select();

      if (claimError || !claimData || claimData.length === 0) {
        continue;
      }

      let retellSuccess = false;
      let dncBlocked = false;
      let balanceError = false;
      try {
        const res = await fetch(supabaseUrl + "/functions/v1/retell-call", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + supabaseServiceKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            phone_number: lead.phone,
            agent_id: campaign.agent_id || undefined,
            agency_id: retellCtx.agencyId,
            sub_account_id: retellCtx.subAccountId,
            metadata: {
              lead_id: lead.id,
              campaign_id,
              agency_id: retellCtx.agencyId,
              sub_account_id: retellCtx.subAccountId,
            },
          }),
        });

        if (res.status === 402) {
          balanceError = true;
        } else if (res.status === 403) {
          dncBlocked = true;
        } else if (res.ok) {
          retellSuccess = true;
        } else {
          const errBody = await res.text().catch(() => "");
          console.error(`retell-call returned ${res.status} for lead ${lead.id}:`, errBody);
        }
      } catch (err) {
        console.error("Call failed for lead", lead.id, err);
      }

      if (balanceError) {
        await supabaseAdmin
          .from("campaign_leads")
          .update({ called: false })
          .eq("campaign_id", campaign_id)
          .eq("lead_id", lead.id);
        return new Response(
          JSON.stringify({
            error: "Agency Retell account has insufficient balance. Please top up Retell AI balance to continue campaign dialing.",
            code: "RETELL_INSUFFICIENT_BALANCE",
            called_count,
            failed_count,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 402 },
        );
      }

      if (dncBlocked) {
        await supabaseAdmin.from("leads").update({ status: "DNC" }).eq("id", lead.id);
        await supabaseAdmin
          .from("campaign_leads")
          .update({ called: false })
          .eq("campaign_id", campaign_id)
          .eq("lead_id", lead.id);
        failed_count++;
      } else if (!retellSuccess) {
        await supabaseAdmin.from("leads").update({ status: "Failed" }).eq("id", lead.id);
        await supabaseAdmin
          .from("campaign_leads")
          .update({ called: false })
          .eq("campaign_id", campaign_id)
          .eq("lead_id", lead.id);
        failed_count++;
      } else {
        await supabaseAdmin.from("leads").update({ status: "Called" }).eq("id", lead.id);
        called_count++;
      }

      await new Promise((resolve) => setTimeout(resolve, interval_ms));
    }

    return new Response(
      JSON.stringify({
        total_leads: campaignLeadsData.length,
        called_count,
        skipped_dnc,
        failed_count,
        stopped_reason: leads.length === 0 ? "Limit reached or no leads" : "Completed batch",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("run-campaign error:", error);
    return new Response(JSON.stringify({ error: message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
