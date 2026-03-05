import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Bell, Mail, MessageSquare, Smartphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

interface Prefs {
  email_new_lead: boolean;
  email_call_summary: boolean;
  email_weekly_report: boolean;
  sms_missed_call: boolean;
  sms_new_booking: boolean;
  push_inbound_call: boolean;
  push_task_reminder: boolean;
}

const defaults: Prefs = {
  email_new_lead: true,
  email_call_summary: true,
  email_weekly_report: true,
  sms_missed_call: false,
  sms_new_booking: true,
  push_inbound_call: true,
  push_task_reminder: true,
};

export const NotificationSettings = () => {
  const { user } = useAuth();
  const [prefs, setPrefs] = useState<Prefs>(defaults);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const { data } = await supabase
        .from("notification_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (data) {
        const d = data as any;
        setPrefs({
          email_new_lead: d.email_new_lead,
          email_call_summary: d.email_call_summary,
          email_weekly_report: d.email_weekly_report,
          sms_missed_call: d.sms_missed_call,
          sms_new_booking: d.sms_new_booking,
          push_inbound_call: d.push_inbound_call,
          push_task_reminder: d.push_task_reminder,
        });
      }
      setLoaded(true);
    };
    load();
  }, [user]);

  const update = async (key: keyof Prefs, value: boolean) => {
    if (!user) return;
    const updated = { ...prefs, [key]: value };
    setPrefs(updated);

    const { error } = await supabase
      .from("notification_preferences")
      .upsert({ user_id: user.id, ...updated } as any, { onConflict: "user_id" });

    if (error) {
      toast.error("Failed to save preference");
      setPrefs(prefs);
    }
  };

  const Toggle = ({ label, prefKey, icon: Icon }: { label: string; prefKey: keyof Prefs; icon: React.ElementType }) => (
    <div className="flex items-center justify-between py-2">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-muted-foreground" />
        <Label className="font-normal cursor-pointer">{label}</Label>
      </div>
      <Switch checked={prefs[prefKey]} onCheckedChange={(v) => update(prefKey, v)} />
    </div>
  );

  if (!loaded) return null;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg">Notifications</CardTitle>
        </div>
        <CardDescription>Choose how and when you'd like to be notified</CardDescription>
      </CardHeader>
      <CardContent className="space-y-1">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Email</p>
        <Toggle label="New lead assigned" prefKey="email_new_lead" icon={Mail} />
        <Toggle label="Call summary after each call" prefKey="email_call_summary" icon={Mail} />
        <Toggle label="Weekly performance report" prefKey="email_weekly_report" icon={Mail} />

        <Separator className="my-3" />

        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">SMS</p>
        <Toggle label="Missed call alert" prefKey="sms_missed_call" icon={MessageSquare} />
        <Toggle label="New booking confirmation" prefKey="sms_new_booking" icon={MessageSquare} />

        <Separator className="my-3" />

        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Push</p>
        <Toggle label="Inbound call alert" prefKey="push_inbound_call" icon={Smartphone} />
        <Toggle label="Task & follow-up reminders" prefKey="push_task_reminder" icon={Smartphone} />
      </CardContent>
    </Card>
  );
};
