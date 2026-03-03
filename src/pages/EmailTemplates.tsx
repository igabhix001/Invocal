import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Mail, Copy, MoreVertical } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const EmailTemplates = () => {
  const { data: templates } = useQuery({
    queryKey: ["email-templates"],
    queryFn: async () => {
      const { data, error } = await supabase.from("email_templates").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const allTemplates = templates || [];
  const totalSends = allTemplates.reduce((s, t) => s + (t.sends_count || 0), 0);
  const avgOpen = allTemplates.length ? (allTemplates.reduce((s, t) => s + Number(t.open_rate || 0), 0) / allTemplates.length).toFixed(0) : "0";

  return (
    <DashboardLayout title="Email Templates" subtitle="Manage email templates" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Template</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Templates", v: String(allTemplates.length) }, { l: "Emails Sent", v: String(totalSends) }, { l: "Avg Open Rate", v: `${avgOpen}%` }, { l: "Active", v: String(allTemplates.filter(t => t.is_active).length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        {allTemplates.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allTemplates.map(t => (
              <Card key={t.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-primary" /><p className="font-medium text-sm">{t.name}</p></div>
                    <Button variant="ghost" size="icon" className="h-7 w-7"><MoreVertical className="h-4 w-4" /></Button>
                  </div>
                  <p className="text-xs text-muted-foreground">{t.subject}</p>
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-xs">{t.category}</Badge>
                    <Badge variant="secondary" className={t.is_active ? "bg-green-500/10 text-green-600 text-xs" : "text-xs"}>{t.is_active ? "Active" : "Draft"}</Badge>
                  </div>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{t.sends_count} sends</span><span>{Number(t.open_rate || 0).toFixed(0)}% open rate</span>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="flex-1 text-xs">Edit</Button>
                    <Button size="sm" variant="ghost" className="text-xs"><Copy className="h-3.5 w-3.5" /></Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No email templates yet</CardContent></Card>}
      </div>
    </DashboardLayout>
  );
};

export default EmailTemplates;
