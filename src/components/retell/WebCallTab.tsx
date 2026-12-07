import { useState, useRef, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Phone, PhoneOff, Loader2, Mic, MicOff } from "lucide-react";
import { useSubAccount } from "@/hooks/useSubAccount";
import { invokeRetellFunction } from "@/lib/retellClient";
import { toast } from "sonner";
import { RetellWebClient } from "retell-client-js-sdk";

const WebCallTab = () => {
  const { agency, activeSubAccountId } = useSubAccount();
  const [status, setStatus] = useState<"idle" | "connecting" | "connected" | "ended">("idle");
  const [transcript, setTranscript] = useState<Array<{ role: string; content: string }>>([]);
  const [muted, setMuted] = useState(false);
  const clientRef = useRef<RetellWebClient | null>(null);

  const startCall = useCallback(async () => {
    setStatus("connecting");
    setTranscript([]);

    try {
      const data = await invokeRetellFunction<{ access_token?: string }>(
        "retell-web-call",
        { metadata: { source: "web-dashboard" } },
        { agencyId: agency?.id, subAccountId: activeSubAccountId },
      );

      if (!data?.access_token) {
        throw new Error("Failed to create web call");
      }

      const client = new RetellWebClient();
      clientRef.current = client;

      client.on("call_started", () => setStatus("connected"));
      client.on("call_ended", () => {
        setStatus("ended");
        clientRef.current = null;
      });
      client.on("error", (err) => {
        console.error("Retell error:", err);
        toast.error("Call error occurred");
        setStatus("ended");
        clientRef.current = null;
      });
      client.on("update", (update: any) => {
        if (update.transcript) {
          setTranscript(update.transcript.map((t: any) => ({
            role: t.role === "agent" ? "AI Agent" : "You",
            content: t.content,
          })));
        }
      });

      await client.startCall({ accessToken: data.access_token });
    } catch (e: any) {
      toast.error(e.message);
      setStatus("idle");
    }
  }, [agency?.id, activeSubAccountId]);

  const endCall = useCallback(() => {
    clientRef.current?.stopCall();
    setStatus("ended");
    clientRef.current = null;
  }, []);

  const toggleMute = useCallback(() => {
    if (!clientRef.current) return;
    const next = !muted;
    if (next) {
      (clientRef.current as any).mute?.();
    } else {
      (clientRef.current as any).unmute?.();
    }
    setMuted(next);
  }, [muted]);

  return (
    <div className="space-y-6 max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Phone className="h-4 w-4" /> Browser Web Call
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Talk to the AI agent directly from your browser. Uses your microphone and speakers.
          </p>

          <div className="flex items-center gap-3">
            {status === "idle" || status === "ended" ? (
              <Button onClick={startCall}>
                <Phone className="h-4 w-4 mr-2" /> Start Web Call
              </Button>
            ) : status === "connecting" ? (
              <Button disabled>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Connecting...
              </Button>
            ) : (
              <>
                <Button variant="destructive" onClick={endCall}>
                  <PhoneOff className="h-4 w-4 mr-2" /> End Call
                </Button>
                <Button variant="outline" size="icon" onClick={toggleMute}>
                  {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </Button>
              </>
            )}
            <Badge variant={status === "connected" ? "default" : "secondary"} className="capitalize">
              {status}
            </Badge>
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
                  <div key={i} className={`flex gap-3 ${t.role === "You" ? "justify-end" : ""}`}>
                    <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
                      t.role === "You"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted"
                    }`}>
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

export default WebCallTab;
