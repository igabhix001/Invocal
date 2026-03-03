import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Plus, GitBranch, ArrowRight, Play, Settings } from "lucide-react";

const workflows = [
  { name: "New Lead Onboarding", steps: 5, status: true, runs: 1240, success: "96%", trigger: "Lead Created", desc: "Score → Assign → Queue → Call → Follow-up" },
  { name: "Post-Call Processing", steps: 4, status: true, runs: 890, success: "99%", trigger: "Call Completed", desc: "Transcribe → Analyze → Update Lead → Notify" },
  { name: "Re-engagement Flow", steps: 3, status: true, runs: 320, success: "88%", trigger: "30d Inactive", desc: "SMS → Wait 3d → Call" },
  { name: "Hot Lead Alert", steps: 2, status: false, runs: 145, success: "100%", trigger: "Score > 80", desc: "Slack Alert → Priority Queue" },
  { name: "Appointment Confirmation", steps: 3, status: true, runs: 560, success: "94%", trigger: "Meeting Booked", desc: "Email Confirm → SMS Reminder → Calendar Sync" },
];

const Workflows = () => (
  <DashboardLayout title="Workflows" subtitle="Automate multi-step processes" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Workflow</Button>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[{ l: "Workflows", v: "5" }, { l: "Active", v: "4" }, { l: "Total Runs", v: "3,155" }, { l: "Avg Success", v: "95%" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <div className="space-y-3">
        {workflows.map(w => (
          <Card key={w.name} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0"><GitBranch className="h-5 w-5 text-primary" /></div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2"><p className="font-medium text-sm">{w.name}</p><Badge variant="secondary" className="text-[10px]">{w.steps} steps</Badge></div>
                <p className="text-xs text-muted-foreground mt-0.5">{w.desc}</p>
                <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                  <span>Trigger: {w.trigger}</span><span>•</span><span>{w.runs} runs</span><span>•</span><span>{w.success} success</span>
                </div>
              </div>
              <Switch checked={w.status} />
              <Button variant="ghost" size="icon" className="h-8 w-8"><Settings className="h-4 w-4" /></Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  </DashboardLayout>
);

export default Workflows;
