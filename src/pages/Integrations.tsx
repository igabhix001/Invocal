import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Puzzle, ExternalLink, Loader2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const integrationsList = [
  { id: "salesforce", name: "Salesforce", desc: "Sync leads and contacts with Salesforce CRM", category: "CRM", logo: "SF", requiresAuth: true },
  { id: "hubspot", name: "HubSpot", desc: "Connect your HubSpot account for lead management", category: "CRM", logo: "HS", requiresAuth: true },
  { id: "google_calendar", name: "Google Calendar", desc: "Sync appointments and scheduled calls", category: "Calendar", logo: "GC", requiresAuth: true },
  { id: "slack", name: "Slack", desc: "Get real-time notifications in Slack channels", category: "Communication", logo: "SL", requiresAuth: false },
  { id: "zapier", name: "Zapier", desc: "Connect with 5000+ apps via Zapier", category: "Automation", logo: "ZP", requiresAuth: true },
  { id: "twilio", name: "Twilio", desc: "SMS and voice infrastructure provider", category: "Telephony", logo: "TW", requiresAuth: false },
  { id: "stripe", name: "Stripe", desc: "Payment processing and billing management", category: "Payments", logo: "ST", requiresAuth: true },
  { id: "mailchimp", name: "Mailchimp", desc: "Email marketing automation", category: "Email", logo: "MC", requiresAuth: true },
];

const Integrations = () => {
  const queryClient = useQueryClient();
  const [pendingUpdate, setPendingUpdate] = useState<string | null>(null);

  const { data: settings, isLoading } = useQuery({
    queryKey: ['app-settings-integrations'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('app_settings')
        .select('*')
        .like('key', 'integration_%_enabled');
      
      if (error) throw error;
      return data || [];
    }
  });

  const mutation = useMutation({
    mutationFn: async ({ id, enabled }: { id: string, enabled: boolean }) => {
      const key = `integration_${id}_enabled`;
      const { error } = await supabase
        .from('app_settings')
        .upsert({ key, value: enabled.toString(), updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    onMutate: (variables) => {
      setPendingUpdate(variables.id);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['app-settings-integrations'] });
      toast.success(`${integrationsList.find(i => i.id === variables.id)?.name} ${variables.enabled ? 'enabled' : 'disabled'} successfully`);
    },
    onError: (error) => {
      toast.error("Failed to update integration setting");
      console.error(error);
    },
    onSettled: () => {
      setPendingUpdate(null);
    }
  });

  const handleConnect = (name: string) => {
    toast.info(`${name} OAuth flow coming soon!`);
  };

  const getStatus = (id: string) => {
    const setting = settings?.find(s => s.key === `integration_${id}_enabled`);
    return setting?.value === 'true';
  };

  const connectedCount = integrationsList.filter(i => getStatus(i.id)).length;

  return (
    <DashboardLayout title="Integrations" subtitle="Connect third-party services">
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { l: "Total Integrations", v: integrationsList.length.toString() }, 
            { l: "Connected", v: isLoading ? "-" : connectedCount.toString() }, 
            { l: "Available", v: isLoading ? "-" : (integrationsList.length - connectedCount).toString() }
          ].map(s => (
            <Card key={s.l}>
              <CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{s.l}</p>
                <p className="text-2xl font-bold font-display">{s.v}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {integrationsList.map(i => {
            const isEnabled = getStatus(i.id);
            const isPending = pendingUpdate === i.id;

            return (
              <Card key={i.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                    {i.logo}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{i.name}</p>
                      <Badge variant="secondary" className="text-[10px]">{i.category}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{i.desc}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    {i.requiresAuth ? (
                      <Button 
                        variant={isEnabled ? "secondary" : "default"} 
                        size="sm" 
                        onClick={() => handleConnect(i.name)}
                      >
                        {isEnabled ? "Connected" : "Connect"}
                      </Button>
                    ) : (
                      <div className="flex items-center justify-center min-w-[44px]">
                        {isPending ? (
                          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                        ) : (
                          <Switch 
                            checked={isEnabled} 
                            disabled={isLoading}
                            onCheckedChange={(checked) => mutation.mutate({ id: i.id, enabled: checked })} 
                          />
                        )}
                      </div>
                    )}
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Integrations;
