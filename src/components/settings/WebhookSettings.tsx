import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Webhook, Plus, Trash2, Eye, EyeOff } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

const EVENTS = [
  "lead.created",
  "lead.updated",
  "call.completed",
  "call.started",
  "booking.created",
  "sms.received",
  "campaign.completed",
];

export const WebhookSettings = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

  const { data: webhooks } = useQuery({
    queryKey: ["webhook-configs"],
    queryFn: async () => {
      const { data } = await supabase.from("webhook_configs").select("*").order("created_at", { ascending: false });
      return (data as any[]) || [];
    },
  });

  const createWebhook = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not authenticated");
      const { error } = await supabase.from("webhook_configs").insert({
        user_id: user.id,
        name,
        url,
        events: selectedEvents,
      } as any);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Webhook created");
      setName("");
      setUrl("");
      setSelectedEvents([]);
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["webhook-configs"] });
    },
    onError: () => toast.error("Failed to create webhook"),
  });

  const toggleWebhook = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from("webhook_configs").update({ is_active } as any).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["webhook-configs"] }),
  });

  const deleteWebhook = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("webhook_configs").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Webhook deleted");
      queryClient.invalidateQueries({ queryKey: ["webhook-configs"] });
    },
  });

  const toggleEvent = (event: string) => {
    setSelectedEvents((prev) =>
      prev.includes(event) ? prev.filter((e) => e !== event) : [...prev, event]
    );
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Webhook className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Webhooks</CardTitle>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4 mr-1" />
                Add Webhook
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Webhook</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-2">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input placeholder="My Webhook" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Endpoint URL</Label>
                  <Input placeholder="https://example.com/webhook" value={url} onChange={(e) => setUrl(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label>Events</Label>
                  <div className="grid grid-cols-2 gap-2">
                    {EVENTS.map((event) => (
                      <label key={event} className="flex items-center gap-2 text-sm cursor-pointer">
                        <Checkbox
                          checked={selectedEvents.includes(event)}
                          onCheckedChange={() => toggleEvent(event)}
                        />
                        <span className="font-mono text-xs">{event}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <Button
                  className="w-full"
                  onClick={() => createWebhook.mutate()}
                  disabled={!name || !url || selectedEvents.length === 0 || createWebhook.isPending}
                >
                  {createWebhook.isPending ? "Creating..." : "Create Webhook"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
        <CardDescription>Send real-time event notifications to external services</CardDescription>
      </CardHeader>
      <CardContent>
        {(webhooks || []).length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>URL</TableHead>
                <TableHead>Events</TableHead>
                <TableHead>Secret</TableHead>
                <TableHead>Active</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(webhooks || []).map((wh: any) => (
                <TableRow key={wh.id}>
                  <TableCell className="font-medium">{wh.name}</TableCell>
                  <TableCell className="font-mono text-xs max-w-[200px] truncate">{wh.url}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {(wh.events || []).slice(0, 2).map((e: string) => (
                        <Badge key={e} variant="secondary" className="text-[10px]">
                          {e}
                        </Badge>
                      ))}
                      {(wh.events || []).length > 2 && (
                        <Badge variant="outline" className="text-[10px]">
                          +{wh.events.length - 2}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <button
                      className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                      onClick={() => setShowSecrets((s) => ({ ...s, [wh.id]: !s[wh.id] }))}
                    >
                      {showSecrets[wh.id] ? (
                        <>
                          <EyeOff className="h-3 w-3" />
                          <span className="font-mono">{wh.secret}</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3 w-3" />
                          <span>••••••••</span>
                        </>
                      )}
                    </button>
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={wh.is_active}
                      onCheckedChange={(checked) => toggleWebhook.mutate({ id: wh.id, is_active: checked })}
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive"
                      onClick={() => deleteWebhook.mutate(wh.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-6">
            No webhooks configured. Add one to receive real-time event notifications.
          </p>
        )}
      </CardContent>
    </Card>
  );
};
