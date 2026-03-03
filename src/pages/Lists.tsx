import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Users, MoreVertical } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

const Lists = () => {
  const { data: lists } = useQuery({
    queryKey: ["contact-lists"],
    queryFn: async () => {
      const { data, error } = await supabase.from("contact_lists").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: members } = useQuery({
    queryKey: ["list-members"],
    queryFn: async () => {
      const { data, error } = await supabase.from("list_members").select("*");
      if (error) throw error;
      return data;
    },
  });

  const enriched = (lists || []).map(l => ({
    ...l,
    count: (members || []).filter(m => m.list_id === l.id).length,
  }));

  const totalContacts = enriched.reduce((s, l) => s + l.count, 0);

  return (
    <DashboardLayout title="Lists" subtitle="Organize contacts into lists" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New List</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[{ l: "Total Lists", v: String(enriched.length) }, { l: "Total Contacts", v: String(totalContacts) }, { l: "Active Lists", v: String(enriched.filter(l => l.status === "Active").length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        {enriched.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {enriched.map(l => (
              <Card key={l.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div><p className="font-medium text-sm">{l.name}</p><p className="text-xs text-muted-foreground">Created {format(new Date(l.created_at), "MMM d")}</p></div>
                    <Button variant="ghost" size="icon" className="h-7 w-7"><MoreVertical className="h-4 w-4" /></Button>
                  </div>
                  <div className="flex items-center gap-2"><Users className="h-4 w-4 text-muted-foreground" /><span className="text-sm font-medium">{l.count} contacts</span></div>
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary" className={l.status === "Active" ? "bg-green-500/10 text-green-600" : "bg-muted text-muted-foreground"}>{l.status}</Badge>
                    <span className="text-xs text-muted-foreground">Updated {format(new Date(l.updated_at), "MMM d")}</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">No lists yet. Create one to organize your contacts.</CardContent></Card>}
      </div>
    </DashboardLayout>
  );
};

export default Lists;
