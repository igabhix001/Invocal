import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, Plus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";

const Contacts = () => {
  const { data: leads } = useQuery({
    queryKey: ["contacts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("leads").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const contacts = leads || [];

  return (
    <DashboardLayout title="Contacts" subtitle="Manage your contact database" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />Add Contact</Button>}>
      <div className="flex-1 overflow-auto p-4 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          {[{ l: "Total Contacts", v: String(contacts.length) }, { l: "With Consent", v: String(contacts.filter(c => c.consent).length) }, { l: "Interested", v: String(contacts.filter(c => c.interested === "Yes").length) }, { l: "With Notes", v: String(contacts.filter(c => c.note).length) }].map(s => (
            <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
          ))}
        </div>
        <div className="relative w-full max-w-sm"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="Search contacts..." className="pl-8 h-9" /></div>
        <Card>
          <CardContent className="p-0">
            {contacts.length > 0 ? (
              <Table>
                <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Phone</TableHead><TableHead>Status</TableHead><TableHead>Interested</TableHead><TableHead>Score</TableHead><TableHead>Added</TableHead></TableRow></TableHeader>
                <TableBody>
                  {contacts.map(c => (
                    <TableRow key={c.id}>
                      <TableCell className="font-medium">{c.first_name} {c.last_name}</TableCell>
                      <TableCell className="text-muted-foreground">{c.phone}</TableCell>
                      <TableCell>{c.status}</TableCell>
                      <TableCell>{c.interested || "—"}</TableCell>
                      <TableCell>{c.ai_score != null ? c.ai_score : "—"}</TableCell>
                      <TableCell className="text-muted-foreground text-xs">{format(new Date(c.created_at), "MMM d, yyyy")}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : <p className="text-sm text-muted-foreground text-center py-8">No contacts yet</p>}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default Contacts;
