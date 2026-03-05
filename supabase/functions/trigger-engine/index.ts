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

    // Find active triggers matching this event
    const { data: triggers, error: tErr } = await supabase
      .from("triggers")
      .select("*")
      .eq("event", event)
      .eq("is_active", true);

    if (tErr) throw tErr;
    if (!triggers || triggers.length === 0) {
      return new Response(JSON.stringify({ fired: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results = [];

    for (const trigger of triggers) {
      try {
        let result = `Executed: ${trigger.action}`;
        let success = true;

        // Execute action based on type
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
              // Find or create a tag named after the trigger
              let tagId: string | null = null;
              const { data: existingTag } = await supabase
                .from("tags")
                .select("id")
                .eq("name", trigger.name)
                .eq("user_id", trigger.user_id)
                .maybeSingle();

              if (existingTag) {
                tagId = existingTag.id;
              } else {
                const { data: newTag } = await supabase
                  .from("tags")
                  .insert({ name: trigger.name, user_id: trigger.user_id, color: "yellow" })
                  .select("id")
                  .single();
                tagId = newTag?.id || null;
              }

              if (tagId) {
                await supabase.from("lead_tags").insert({ lead_id: data.lead_id, tag_id: tagId });
                result = "Tag added";
              }
            }
            break;
          }
          case "Notify Team": {
            // Insert audit log as notification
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

        // Update trigger stats
        await supabase
          .from("triggers")
          .update({
            fires_count: (trigger.fires_count || 0) + 1,
            last_fired_at: new Date().toISOString(),
          })
          .eq("id", trigger.id);

        // Log execution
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

    console.log(`Fired ${results.length} triggers for event '${event}'`);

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
