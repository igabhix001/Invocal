import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Play, Trash2, Voicemail } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const VoicemailDrops = () => {
  const { data: drops } = useQuery({
    queryKey: ["voicemail-templates"],
    queryFn: async () => {
      const { data, error } = await supabase.from("voicemail_templates").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const templates = drops || [];
  const totalUses = templates.reduce((s, t) => s + (t.uses_count || 0), 0);

  return (
    <DashboardLayout title="Voicemail Drops" subtitle="Pre-recorded voicemail messages" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />Record New</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[{ l: "Total Templates", v: String(templates.length) }, { l: "Times Used", v: String(totalUses) }, { l: "Active", v: String(templates.filter(t => t.is_active).length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Voicemail Templates</CardTitle></CardHeader>
          <CardContent>
            {templates.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Duration</TableHead><TableHead>Uses</TableHead><TableHead>Status</TableHead><TableHead></TableHead></TableRow></TableHeader>
                <TableBody>
                  {templates.map(d => (
                    <TableRow key={d.id}>
                      <TableCell className="font-medium flex items-center gap-2"><Voicemail className="h-4 w-4 text-muted-foreground" />{d.name}</TableCell>
                      <TableCell>{Math.floor((d.duration_seconds || 0) / 60)}:{String((d.duration_seconds || 0) % 60).padStart(2, "0")}</TableCell>
                      <TableCell>{d.uses_count}</TableCell>
                      <TableCell><Badge variant="secondary" className={d.is_active ? "bg-green-500/10 text-green-600" : "bg-muted text-muted-foreground"}>{d.is_active ? "Active" : "Inactive"}</Badge></TableCell>
                      <TableCell className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7"><Play className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive"><Trash2 className="h-3.5 w-3.5" /></Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No voicemail templates yet</p>}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default VoicemailDrops;
