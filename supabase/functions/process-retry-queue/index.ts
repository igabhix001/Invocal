import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // ─── Step 1: Atomically claim pending jobs ───
    // We do a two-step atomic claim: first UPDATE status to 'processing' WHERE status='pending'
    // and run_at <= now(), then fetch only the rows we just claimed (by status='processing').
    // This prevents concurrent cron runs from double-processing the same jobs.
    const claimTime = new Date().toISOString();
    const { data: claimedJobs, error: claimErr } = await supabase
      .from("retry_jobs" as any)
      .update({ status: "processing", updated_at: claimTime })
      .eq("status", "pending")
      .lte("run_at", claimTime)
      .select("*")
      .limit(50);

    if (claimErr) throw claimErr;

    if (!claimedJobs || claimedJobs.length === 0) {
      return new Response(JSON.stringify({ processed: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    console.log(`Claimed ${claimedJobs.length} jobs for processing`);

    let processedCount = 0;
    const completedIds: string[] = [];
    const failedJobs: { id: string; error: string }[] = [];

    for (const job of claimedJobs) {
      try {
        if (job.job_type === "workflow_step") {
          const payload = job.payload;
          const eventData = payload.event_data || {};

          // ── FIX: New payload format stores `remaining_steps` — an ordered list of
          // all steps from the delayed step onwards. Execute the first step now,
          // then queue the next step in the chain (if any) so the full workflow resumes.
          if (payload.remaining_steps && Array.isArray(payload.remaining_steps)) {
            const [currentStep, ...nextSteps] = payload.remaining_steps;

            if (currentStep) {
              const action_type = currentStep.action_type;
              const config = currentStep.config as any || {};

              await executeStepAction(supabase, action_type, config, eventData);

              // If there are more steps in the chain, queue the next one
              if (nextSteps.length > 0) {
                const nextStep = nextSteps[0];
                const nextConfig = nextStep.config as any || {};
                const nextDelayMinutes = Number(nextConfig.delay_minutes) || 0;

                await supabase.from("retry_jobs" as any).insert({
                  job_type: "workflow_step",
                  payload: {
                    workflow_id: payload.workflow_id,
                    remaining_steps: nextSteps, // carry forward the remaining chain
                    event_data: eventData,
                  },
                  run_at: new Date(Date.now() + nextDelayMinutes * 60 * 1000).toISOString(),
                  status: "pending",
                });
                console.log(`Queued next workflow step (${nextSteps.length - 1} more after that)`);
              }
            }
          } else {
            // Legacy payload format (backward compat): single step with action_type/config
            const action_type = payload.action_type;
            const config = payload.config || {};
            await executeStepAction(supabase, action_type, config, eventData);
          }
        }

        completedIds.push(job.id);
        processedCount++;
      } catch (err: any) {
        console.error(`Job ${job.id} failed:`, err);
        failedJobs.push({ id: job.id, error: err.message || String(err) });
      }
    }

    // ─── Step 2: Bulk update statuses (avoids N+1 queries) ───
    if (completedIds.length > 0) {
      await supabase
        .from("retry_jobs" as any)
        .update({ status: "completed", updated_at: new Date().toISOString() })
        .in("id", completedIds);
    }

    for (const { id, error } of failedJobs) {
      await supabase
        .from("retry_jobs" as any)
        .update({ status: "failed", error, updated_at: new Date().toISOString() })
        .eq("id", id);
    }

    return new Response(JSON.stringify({ processed: processedCount, failed: failedJobs.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (e) {
    console.error("Retry queue error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

// ─── Shared step action executor ───
async function executeStepAction(supabase: any, action_type: string, config: any, data: any) {
  switch (action_type) {
    case "send_sms":
      if (!data.phone) throw new Error("No phone number available");
      {
        const smsRes = await supabase.functions.invoke("send-sms", {
          body: { to: data.phone, body: config.message || `Automated message for ${data.first_name || "contact"}` },
        });
        if (smsRes.error) throw new Error(`SMS failed: ${smsRes.error.message}`);
      }
      break;

    case "send_email":
      if (!data.email) throw new Error("No email available");
      {
        const emailRes = await supabase.functions.invoke("send-email", {
          body: {
            to: data.email,
            subject: config.subject || "Automated Notification",
            body: config.body || `Automated notification for ${data.first_name || "contact"}`,
          },
        });
        if (emailRes.error) throw new Error(`Email failed: ${emailRes.error.message}`);
      }
      break;

    case "create_reminder":
      if (!data.lead_id || !data.user_id) throw new Error("No lead_id or user_id available");
      {
        const { error: rErr } = await supabase.from("reminders").insert({
          title: config.title || "Follow up",
          lead_id: data.lead_id,
          user_id: data.user_id,
          remind_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        });
        if (rErr) throw new Error(`Follow-up failed: ${rErr.message}`);
      }
      break;

    case "add_tag":
      if (data.lead_id && data.user_id && config.tag) {
        // Use upsert to avoid duplicate-tag race conditions (TOCTOU fix)
        const { data: upsertedTag, error: upsertErr } = await supabase
          .from("tags")
          .upsert(
            { name: config.tag, user_id: data.user_id, color: "yellow" },
            { onConflict: "name,user_id", ignoreDuplicates: false }
          )
          .select("id")
          .single();
        if (upsertErr || !upsertedTag) throw new Error(`Tag upsert failed: ${upsertErr?.message}`);
        await supabase
          .from("lead_tags")
          .upsert({ lead_id: data.lead_id, tag_id: upsertedTag.id }, { onConflict: "lead_id,tag_id", ignoreDuplicates: true });
      }
      break;

    case "update_lead":
      if (data.lead_id && config.status) {
        const { error: updErr } = await supabase
          .from("leads")
          .update({ status: config.status })
          .eq("id", data.lead_id);
        if (updErr) throw new Error(`Update lead failed: ${updErr.message}`);
      }
      break;

    case "notify_team":
      await supabase.from("audit_logs").insert({
        action: `Workflow step fired (delayed)`,
        user_id: data.user_id,
        target: data.lead_id || data.call_id || null,
        level: "info",
      });
      break;

    case "ai_summarize":
      if (data.call_id) {
        const aiRes = await supabase.functions.invoke("ai-call-summary", {
          body: { call_id: data.call_id },
        });
        if (aiRes.error) throw new Error(`AI summarize call failed: ${aiRes.error.message}`);
      } else if (data.lead_id) {
        const aiRes = await supabase.functions.invoke("ai-lead-score", {
          body: { lead_id: data.lead_id },
        });
        if (aiRes.error) throw new Error(`AI lead score failed: ${aiRes.error.message}`);
      }
      break;

    case "condition":
      if (config.field && config.operator && config.value !== undefined) {
        const actualValue = String(data[config.field] || data.metadata?.[config.field] || "").toLowerCase();
        const targetValue = String(config.value).toLowerCase();
        let passed = false;
        if (config.operator === "eq" || config.operator === "equals") passed = actualValue === targetValue;
        else if (config.operator === "neq" || config.operator === "not_equals") passed = actualValue !== targetValue;
        else if (config.operator === "contains") passed = actualValue.includes(targetValue);
        
        if (!passed) {
          throw new Error(`ConditionNotMet: ${config.field} ${config.operator} ${config.value}`);
        }
      }
      break;

    default:
      console.warn(`Unknown action_type: ${action_type} — skipping`);
  }
}
