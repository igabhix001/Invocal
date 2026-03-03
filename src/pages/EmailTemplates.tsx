import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Mail, Copy, Trash2, MoreVertical } from "lucide-react";

const templates = [
  { name: "Initial Outreach", subject: "Quick question about {{company}}", category: "Prospecting", uses: 845, openRate: "42%", status: "Active" },
  { name: "Follow-Up #1", subject: "Following up on our conversation", category: "Follow-up", uses: 620, openRate: "38%", status: "Active" },
  { name: "Meeting Request", subject: "Let's schedule a quick call", category: "Scheduling", uses: 312, openRate: "51%", status: "Active" },
  { name: "Proposal Sent", subject: "Your personalized proposal", category: "Sales", uses: 180, openRate: "67%", status: "Active" },
  { name: "Re-engagement", subject: "We haven't heard from you", category: "Re-engagement", uses: 450, openRate: "22%", status: "Active" },
  { name: "Thank You", subject: "Thank you for your time", category: "Post-call", uses: 290, openRate: "55%", status: "Draft" },
];

const EmailTemplates = () => (
  <DashboardLayout title="Email Templates" subtitle="Manage email templates" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Template</Button>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[{ l: "Templates", v: "6" }, { l: "Emails Sent", v: "2,697" }, { l: "Avg Open Rate", v: "46%" }, { l: "Avg Click Rate", v: "12%" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {templates.map(t => (
          <Card key={t.name} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-primary" /><p className="font-medium text-sm">{t.name}</p></div>
                <Button variant="ghost" size="icon" className="h-7 w-7"><MoreVertical className="h-4 w-4" /></Button>
              </div>
              <p className="text-xs text-muted-foreground">{t.subject}</p>
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="text-xs">{t.category}</Badge>
                <Badge variant="secondary" className={t.status === "Active" ? "bg-green-500/10 text-green-600 text-xs" : "text-xs"}>{t.status}</Badge>
              </div>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{t.uses} sends</span><span>{t.openRate} open rate</span>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="flex-1 text-xs">Edit</Button>
                <Button size="sm" variant="ghost" className="text-xs"><Copy className="h-3.5 w-3.5" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  </DashboardLayout>
);

export default EmailTemplates;
