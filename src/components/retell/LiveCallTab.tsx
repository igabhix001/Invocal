import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Phone, PhoneCall, Loader2, ExternalLink } from "lucide-react";
import { useSubAccount } from "@/hooks/useSubAccount";
import { invokeRetellFunction } from "@/lib/retellClient";
import { toast } from "sonner";

const LiveCallTab = () => {
  const { agency, activeSubAccountId } = useSubAccount();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [calling, setCalling] = useState(false);
  const [callResult, setCallResult] = useState<any>(null);

  const makeCall = async () => {
    if (!phoneNumber.trim()) {
      toast.error("Enter a phone number");
      return;
    }
    setCalling(true);
    setCallResult(null);
    try {
      const data = await invokeRetellFunction<{ call?: any }>(
        "retell-call",
        { phone_number: phoneNumber },
        { agencyId: agency?.id, subAccountId: activeSubAccountId },
      );
      setCallResult(data.call || data);
      toast.success("Call initiated");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setCalling(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <PhoneCall className="h-4 w-4" /> Make Outbound Call (PSTN)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Phone Number</Label>
            <Input
              placeholder="+1 (555) 123-4567"
              value={phoneNumber}
              onChange={e => setPhoneNumber(e.target.value)}
              disabled={calling}
            />
            <p className="text-xs text-muted-foreground">Dials via Retell AI agent over the phone network</p>
          </div>
          <Button onClick={makeCall} disabled={calling || !phoneNumber.trim()}>
            {calling ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Calling...</>
            ) : (
              <><Phone className="h-4 w-4 mr-2" /> Start Call</>
            )}
          </Button>
        </CardContent>
      </Card>

      {callResult && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Call Result</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-muted-foreground text-xs">Status</p>
                <Badge>{callResult.call_status || callResult.status || "unknown"}</Badge>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Duration</p>
                <p>{callResult.duration_seconds || 0}s</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Call ID</p>
                <p className="font-mono text-xs break-all">{callResult.call_id}</p>
              </div>
              {callResult.recording_url && (
                <div>
                  <p className="text-muted-foreground text-xs">Recording</p>
                  <a href={callResult.recording_url} target="_blank" rel="noreferrer" className="text-primary underline flex items-center gap-1">
                    Listen <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
            {callResult.transcript && (
              <div>
                <p className="text-muted-foreground text-xs mb-1">Transcript</p>
                <ScrollArea className="max-h-48 border rounded-md p-3 bg-muted/30">
                  <p className="text-xs whitespace-pre-wrap">{callResult.transcript}</p>
                </ScrollArea>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default LiveCallTab;
