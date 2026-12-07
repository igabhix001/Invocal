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

    const { event, data } = await req.json();
    console.log("Trigger engine received:", event, JSON.stringify(data).slice(0, 500));

    const results = [];

    // ─── 1. Process standard Triggers ───
    if (event !== "manual.workflow") {
      const { data: triggers, error: tErr } = await supabase
        .from("triggers")
        .select("*")
        .eq("event", event)
        .eq("is_active", true);

      if (tErr) throw tErr;

      if (triggers && triggers.length > 0) {
        for (const trigger of triggers) {
          try {
            let result = `Executed: ${trigger.action}`;
            let success = true;

            switch (trigger.action) {
              case "Send SMS": {
                if (data.phone) {
                  const smsRes = await supabase.functions.invoke("send-sms", {
                    body: { to: data.phone, body: `Automated: ${trigger.name} triggered for ${data.first_name || "contact"}` },
                  });
                  result = smsRes.error ? `SMS failed: ${smsRes.error.message}` : "SMS sent";
                  success = !smsRes.error;
                } else {
                  result = "No phone number available";
                  success = false;
                }
                break;
              }
              case "Send Email": {
                if (data.email) {
                  const emailRes = await supabase.functions.invoke("send-email", {
                    body: { to: data.email, subject: `${trigger.name}`, body: `Automated notification for ${data.first_name || "contact"}` },
                  });
                  result = emailRes.error ? `Email failed: ${emailRes.error.message}` : "Email sent";
                  success = !emailRes.error;
                } else {
                  result = "No email available";
                  success = false;
                }
                break;
              }
              case "Create Follow-up": {
                if (data.lead_id && data.user_id) {
                  const { error: rErr } = await supabase.from("reminders").insert({
                    title: `Follow up: ${trigger.name}`,
                    lead_id: data.lead_id,
                    user_id: data.user_id,
                    remind_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
                  });
                  result = rErr ? `Follow-up failed: ${rErr.message}` : "Follow-up created";
                  success = !rErr;
                }
                break;
              }
              case "Add Tag": {
                if (data.lead_id && data.user_id) {
                  // Use upsert to prevent duplicate tags under concurrent calls
                  const { data: upsertedTag, error: upsertErr } = await supabase
                    .from("tags")
                    .upsert(
                      { name: trigger.name, user_id: trigger.user_id, color: "yellow" },
                      { onConflict: "name,user_id", ignoreDuplicates: false }
                    )
                    .select("id")
                    .single();

                  if (!upsertErr && upsertedTag?.id) {
                    await supabase
                      .from("lead_tags")
                      .upsert({ lead_id: data.lead_id, tag_id: upsertedTag.id }, { onConflict: "lead_id,tag_id", ignoreDuplicates: true });
                    result = "Tag added";
                  } else {
                    result = `Tag upsert failed: ${upsertErr?.message}`;
                    success = false;
                  }
                }
                break;
              }
              case "Notify Team": {
                await supabase.from("audit_logs").insert({
                  action: `Trigger fired: ${trigger.name}`,
                  user_id: trigger.user_id,
                  target: data.lead_id || data.call_id || null,
                  level: "info",
                });
                result = "Team notified via audit log";
                break;
              }
              default:
                result = `Action '${trigger.action}' executed (no-op)`;
            }

            await supabase
              .from("triggers")
              .update({
                fires_count: (trigger.fires_count || 0) + 1,
                last_fired_at: new Date().toISOString(),
              })
              .eq("id", trigger.id);

            await supabase.from("trigger_logs").insert({
              trigger_id: trigger.id,
              event_data: data,
              result,
              success,
            });

            results.push({ trigger_id: trigger.id, name: trigger.name, result, success });
          } catch (err) {
            console.error(`Trigger ${trigger.id} failed:`, err);
            results.push({ trigger_id: trigger.id, name: trigger.name, result: String(err), success: false });
          }
        }
      }
    }

    // ─── 2. Process Workflows ───
    let workflowsQuery = supabase.from("workflows").select("*");
    if (event === "manual.workflow") {
      workflowsQuery = workflowsQuery.eq("id", data.workflow_id);
    } else {
      workflowsQuery = workflowsQuery.eq("trigger_event", event).eq("is_active", true);
    }

    const { data: workflows, error: wfErr } = await workflowsQuery;
    if (wfErr) throw wfErr;

    if (workflows && workflows.length > 0) {
      for (const workflow of workflows) {
        try {
          // Fetch all steps in step_order so we can track which comes after a delayed step
          const { data: steps, error: sErr } = await supabase
            .from("workflow_steps")
            .select("*")
            .eq("workflow_id", workflow.id)
            .order("step_order", { ascending: true });

          if (sErr) throw sErr;
          if (!steps || steps.length === 0) continue;

          // ── FIX: When a step has delay_minutes > 0, we STOP executing subsequent steps
          // immediately. Each delayed step stores all *remaining* steps in its payload so the
          // retry queue can resume the workflow chain correctly.
          let encounteredDelay = false;

          for (let idx = 0; idx < steps.length; idx++) {
            const step = steps[idx];

            if (encounteredDelay) {
              // A previous step had a delay — remaining steps will be resumed by the retry queue
              break;
            }

            try {
              const action_type = step.action_type;
              const config = step.config as any || {};
              const delay_minutes = Number(config.delay_minutes) || 0;

              if (delay_minutes > 0) {
                // Queue THIS step. The retry queue will execute it and then re-invoke
                // this function (or the process-retry-queue) with subsequent steps.
                // We store the full remaining step list so nothing is lost.
                const remainingSteps = steps.slice(idx); // include current + all after
                await supabase.from("retry_jobs" as any).insert({
                  job_type: 'workflow_step',
                  payload: {
                    workflow_id: workflow.id,
                    remaining_steps: remainingSteps, // all steps from idx onwards
                    event_data: data,
                  },
                  run_at: new Date(Date.now() + delay_minutes * 60 * 1000).toISOString(),
                  status: 'pending',
                });
                results.push({ workflow_id: workflow.id, step_id: step.id, result: `Queued with ${delay_minutes}m delay; ${remainingSteps.length - 1} subsequent steps preserved`, success: true });
                encounteredDelay = true;
                continue; // break will handle skipping the rest
              }

              // Execute immediately
              const result = `Executed: ${action_type}`;
              const success = true;

              switch (action_type) {
                case "send_sms":
                  if (data.phone) {
                    const smsRes = await supabase.functions.invoke("send-sms", {
                      body: { to: data.phone, body: config.message || `Automated message for ${data.first_name || "contact"}`, lead_id: data.lead_id },
                    });
                    if (smsRes.error) throw new Error(`SMS failed: ${smsRes.error.message}`);
                  } else {
                    throw new Error("No phone number available");
                  }
                  break;

                case "send_email":
                  if (data.email) {
                    const emailRes = await supabase.functions.invoke("send-email", {
                      body: {
                        to_email: data.email,
                        to_name: data.first_name || undefined,
                        subject: config.subject || "Automated Notification",
                        body: config.body || `Automated notification for ${data.first_name || "contact"}`,
                      },
                    });
                    if (emailRes.error) throw new Error(`Email failed: ${emailRes.error.message}`);
                  } else {
                    throw new Error("No email available");
                  }
                  break;

                case "create_reminder":
                  if (data.lead_id && data.user_id) {
                    const { error: rErr } = await supabase.from("reminders").insert({
                      title: config.title || "Follow up",
                      lead_id: data.lead_id,
                      user_id: data.user_id,
                      remind_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
                    });
                    if (rErr) throw new Error(`Follow-up failed: ${rErr.message}`);
                  } else {
                    throw new Error("No lead_id or user_id available");
                  }
                  break;

                case "add_tag":
                  if (data.lead_id && data.user_id && config.tag) {
                    // Use upsert to avoid duplicate-tag race conditions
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
                    action: `Workflow step fired: ${workflow.name}`,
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
                  } else {
                    console.log("ai_summarize skipped: no call_id or lead_id");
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
                      console.log(`Condition not met (${config.field} ${config.operator} ${config.value}). Halting workflow.`);
                      break; // Halts remaining steps for this workflow
                    }
                  }
                  break;
              }

              results.push({ workflow_id: workflow.id, step_id: step.id, result, success });
            } catch (err: any) {
              console.error(`Workflow ${workflow.id} Step ${step.id} failed:`, err);
              // Log failure but continue to next step (fault isolation)
              results.push({ workflow_id: workflow.id, step_id: step.id, result: String(err), success: false });
            }
          }

        } catch (err) {
          console.error(`Workflow ${workflow.id} failed:`, err);
          results.push({ workflow_id: workflow.id, name: workflow.name, result: String(err), success: false });
        }
      }
    }

    console.log(`Fired ${results.length} actions for event '${event}'`);

    return new Response(JSON.stringify({ fired: results.length, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("Trigger engine error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
