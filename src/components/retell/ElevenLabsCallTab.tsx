import { useState, useCallback } from "react";
import { useConversation } from "@elevenlabs/react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Phone, PhoneOff, Loader2, Mic, MicOff, Volume2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface TranscriptEntry {
  role: string;
  content: string;
}

const ElevenLabsCallTab = () => {
  const [isConnecting, setIsConnecting] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);

  const conversation = useConversation({
    onConnect: () => {
      toast.success("Connected to AI agent");
    },
    onDisconnect: () => {
      toast.info("Call ended");
    },
    onMessage: (message: any) => {
      if (message.type === "user_transcript") {
        setTranscript((prev) => [
          ...prev,
          { role: "You", content: message.user_transcription_event?.user_transcript || "" },
        ]);
      } else if (message.type === "agent_response") {
        setTranscript((prev) => [
          ...prev,
          { role: "AI Agent", content: message.agent_response_event?.agent_response || "" },
        ]);
      } else if (message.type === "agent_response_correction") {
        // Replace last agent message with corrected version
        setTranscript((prev) => {
          const updated = [...prev];
          for (let i = updated.length - 1; i >= 0; i--) {
            if (updated[i].role === "AI Agent") {
              updated[i].content = message.agent_response_correction_event?.corrected_agent_response || updated[i].content;
              break;
            }
          }
          return updated;
        });
      }
    },
    onError: (error: any) => {
      console.error("ElevenLabs error:", error);
      toast.error("Voice agent error occurred");
    },
  });

  const startCall = useCallback(async () => {
    setIsConnecting(true);
    setTranscript([]);

    try {
      // Request microphone permission
      await navigator.mediaDevices.getUserMedia({ audio: true });

      // Get token from edge function
      const { data, error } = await supabase.functions.invoke("elevenlabs-conversation-token");

      if (error || !data?.token) {
        throw new Error(data?.error || error?.message || "Failed to get conversation token");
      }

      // Start the conversation with WebRTC
      await conversation.startSession({
        conversationToken: data.token,
        connectionType: "webrtc",
      });
    } catch (e: any) {
      console.error("Failed to start call:", e);
      toast.error(e.message || "Failed to start call");
    } finally {
      setIsConnecting(false);
    }
  }, [conversation]);

  const endCall = useCallback(async () => {
    await conversation.endSession();
  }, [conversation]);

  const isConnected = conversation.status === "connected";
  const isSpeaking = conversation.isSpeaking;

  return (
    <div className="space-y-6 max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Phone className="h-4 w-4" /> ElevenLabs Voice Agent
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Talk to the AI agent directly from your browser using ElevenLabs Conversational AI. No Retell fees — uses your ElevenLabs account.
          </p>

          <div className="flex items-center gap-3">
            {!isConnected ? (
              <Button onClick={startCall} disabled={isConnecting}>
                {isConnecting ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Phone className="h-4 w-4 mr-2" />
                )}
                {isConnecting ? "Connecting..." : "Start Voice Call"}
              </Button>
            ) : (
              <>
                <Button variant="destructive" onClick={endCall}>
                  <PhoneOff className="h-4 w-4 mr-2" /> End Call
                </Button>
              </>
            )}
            <Badge
              variant={isConnected ? "default" : "secondary"}
              className="capitalize"
            >
              {conversation.status}
            </Badge>
            {isConnected && (
              <Badge variant="outline" className="gap-1">
                {isSpeaking ? (
                  <>
                    <Volume2 className="h-3 w-3 animate-pulse" /> Agent Speaking
                  </>
                ) : (
                  <>
                    <Mic className="h-3 w-3" /> Listening
                  </>
                )}
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Live Transcript */}
      {transcript.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Live Transcript</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="max-h-[400px]">
              <div className="space-y-3">
                {transcript.map((t, i) => (
                  <div
                    key={i}
                    className={`flex gap-3 ${t.role === "You" ? "justify-end" : ""}`}
                  >
                    <div
                      className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                        t.role === "You"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      }`}
                    >
                      <p className="text-xs font-medium mb-0.5 opacity-70">{t.role}</p>
                      <p>{t.content}</p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ElevenLabsCallTab;
