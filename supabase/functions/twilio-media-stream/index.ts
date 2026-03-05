import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/**
 * Twilio <-> ElevenLabs Media Stream Bridge
 * 
 * This edge function handles the WebSocket connection from Twilio's <Stream>,
 * bridges it to ElevenLabs Conversational AI via a second WebSocket,
 * and pipes audio bidirectionally:
 * 
 *   Caller (phone) <-> Twilio <-> [this function] <-> ElevenLabs AI Agent
 */

serve(async (req) => {
  // Handle WebSocket upgrade from Twilio
  const upgrade = req.headers.get("upgrade") || "";
  if (upgrade.toLowerCase() !== "websocket") {
    return new Response("Expected WebSocket upgrade", { status: 426 });
  }

  const { socket: twilioWs, response } = Deno.upgradeWebSocket(req);

  let elevenLabsWs: WebSocket | null = null;
  let streamSid: string | null = null;
  let callSid: string | null = null;

  // Get ElevenLabs signed URL for WebSocket connection
  async function getSignedUrl(): Promise<string> {
    const ELEVENLABS_API_KEY = Deno.env.get("ELEVENLABS_API_KEY");
    if (!ELEVENLABS_API_KEY) throw new Error("ELEVENLABS_API_KEY not configured");

    // Get agent ID from app_settings
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { data } = await supabase
      .from("app_settings")
      .select("value")
      .eq("key", "elevenlabs_agent_id")
      .maybeSingle();

    const agentId = data?.value;
    if (!agentId) throw new Error("ElevenLabs Agent ID not configured in settings");

    const resp = await fetch(
      `https://api.elevenlabs.io/v1/convai/conversation/get_signed_url?agent_id=${agentId}`,
      {
        method: "GET",
        headers: { "xi-api-key": ELEVENLABS_API_KEY },
      }
    );

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Failed to get ElevenLabs signed URL: ${resp.status} ${errText}`);
    }

    const { signed_url } = await resp.json();
    return signed_url;
  }

  // Set up ElevenLabs WebSocket connection
  async function setupElevenLabs() {
    try {
      const signedUrl = await getSignedUrl();
      elevenLabsWs = new WebSocket(signedUrl);

      elevenLabsWs.onopen = () => {
        console.log("[ElevenLabs] Connected to Conversational AI");
      };

      elevenLabsWs.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data as string);

          switch (message.type) {
            case "conversation_initiation_metadata":
              console.log("[ElevenLabs] Conversation initiated");
              break;

            case "audio":
              // Forward AI audio back to Twilio (and thus to the phone caller)
              if (streamSid && twilioWs.readyState === WebSocket.OPEN) {
                const payload = message.audio?.chunk || message.audio_event?.audio_base_64;
                if (payload) {
                  twilioWs.send(JSON.stringify({
                    event: "media",
                    streamSid,
                    media: { payload },
                  }));
                }
              }
              break;

            case "interruption":
              // User interrupted the agent — clear Twilio's audio buffer
              if (streamSid && twilioWs.readyState === WebSocket.OPEN) {
                twilioWs.send(JSON.stringify({ event: "clear", streamSid }));
              }
              break;

            case "ping":
              // Respond to ElevenLabs keepalive pings
              if (message.ping_event?.event_id && elevenLabsWs?.readyState === WebSocket.OPEN) {
                elevenLabsWs.send(JSON.stringify({
                  type: "pong",
                  event_id: message.ping_event.event_id,
                }));
              }
              break;

            case "agent_response":
              console.log(`[ElevenLabs] Agent: ${message.agent_response_event?.agent_response}`);
              break;

            case "user_transcript":
              console.log(`[ElevenLabs] User: ${message.user_transcription_event?.user_transcript}`);
              break;

            default:
              // Ignore other event types
              break;
          }
        } catch (error) {
          console.error("[ElevenLabs] Error processing message:", error);
        }
      };

      elevenLabsWs.onerror = (error) => {
        console.error("[ElevenLabs] WebSocket error:", error);
      };

      elevenLabsWs.onclose = () => {
        console.log("[ElevenLabs] Disconnected");
      };
    } catch (error) {
      console.error("[ElevenLabs] Setup error:", error);
    }
  }

  // Start ElevenLabs connection immediately
  setupElevenLabs();

  // Handle messages from Twilio
  twilioWs.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data as string);

      switch (msg.event) {
        case "start":
          streamSid = msg.start.streamSid;
          callSid = msg.start.callSid;
          console.log(`[Twilio] Stream started - StreamSid: ${streamSid}, CallSid: ${callSid}`);
          break;

        case "media":
          // Forward caller audio to ElevenLabs
          if (elevenLabsWs?.readyState === WebSocket.OPEN) {
            // Twilio sends μ-law 8kHz audio as base64
            // ElevenLabs expects the same format via user_audio_chunk
            elevenLabsWs.send(JSON.stringify({
              user_audio_chunk: msg.media.payload,
            }));
          }
          break;

        case "stop":
          console.log(`[Twilio] Stream ${streamSid} ended`);
          if (elevenLabsWs?.readyState === WebSocket.OPEN) {
            elevenLabsWs.close();
          }
          break;

        default:
          break;
      }
    } catch (error) {
      console.error("[Twilio] Error processing message:", error);
    }
  };

  twilioWs.onclose = () => {
    console.log("[Twilio] Client disconnected");
    if (elevenLabsWs?.readyState === WebSocket.OPEN) {
      elevenLabsWs.close();
    }
  };

  twilioWs.onerror = (error) => {
    console.error("[Twilio] WebSocket error:", error);
  };

  return response;
});
