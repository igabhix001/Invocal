import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Users, MoreVertical } from "lucide-react";

const lists = [
  { name: "Hot Leads Q1", count: 245, created: "Jan 15", updated: "Today", status: "Active" },
  { name: "Enterprise Prospects", count: 89, created: "Feb 1", updated: "Yesterday", status: "Active" },
  { name: "Webinar Signups", count: 412, created: "Feb 10", updated: "Mar 1", status: "Active" },
  { name: "Cold Outreach", count: 1250, created: "Dec 5", updated: "Feb 28", status: "Active" },
  { name: "Past Customers", count: 567, created: "Nov 20", updated: "Feb 25", status: "Archived" },
  { name: "Trade Show Leads", count: 180, created: "Jan 28", updated: "Feb 20", status: "Active" },
  { name: "Referral Program", count: 95, created: "Feb 15", updated: "Mar 2", status: "Active" },
  { name: "Inactive 90d+", count: 340, created: "Mar 1", updated: "Mar 1", status: "Auto-generated" },
];

const Lists = () => (
  <DashboardLayout title="Lists" subtitle="Organize contacts into lists" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New List</Button>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[{ l: "Total Lists", v: "8" }, { l: "Total Contacts", v: "3,178" }, { l: "Active Lists", v: "7" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {lists.map(l => (
          <Card key={l.name} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div><p className="font-medium text-sm">{l.name}</p><p className="text-xs text-muted-foreground">Created {l.created}</p></div>
                <Button variant="ghost" size="icon" className="h-7 w-7"><MoreVertical className="h-4 w-4" /></Button>
              </div>
              <div className="flex items-center gap-2"><Users className="h-4 w-4 text-muted-foreground" /><span className="text-sm font-medium">{l.count} contacts</span></div>
              <div className="flex items-center justify-between">
                <Badge variant="secondary" className={l.status === "Active" ? "bg-green-500/10 text-green-600" : l.status === "Archived" ? "bg-muted text-muted-foreground" : "bg-primary/10 text-primary"}>{l.status}</Badge>
                <span className="text-xs text-muted-foreground">Updated {l.updated}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  </DashboardLayout>
);

export default Lists;
