import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Plus, Tag as TagIcon, X } from "lucide-react";

const tags = [
  { name: "VIP", color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/20", count: 45 },
  { name: "Hot Lead", color: "bg-red-500/10 text-red-600 border-red-500/20", count: 128 },
  { name: "Enterprise", color: "bg-purple-500/10 text-purple-600 border-purple-500/20", count: 89 },
  { name: "SMB", color: "bg-blue-500/10 text-blue-600 border-blue-500/20", count: 312 },
  { name: "Decision Maker", color: "bg-green-500/10 text-green-600 border-green-500/20", count: 67 },
  { name: "Technical", color: "bg-cyan-500/10 text-cyan-600 border-cyan-500/20", count: 94 },
  { name: "Callback Requested", color: "bg-orange-500/10 text-orange-600 border-orange-500/20", count: 38 },
  { name: "Referral", color: "bg-pink-500/10 text-pink-600 border-pink-500/20", count: 56 },
  { name: "Do Not Email", color: "bg-red-500/10 text-red-600 border-red-500/20", count: 22 },
  { name: "Newsletter", color: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20", count: 410 },
  { name: "Trial User", color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20", count: 185 },
  { name: "Churned", color: "bg-gray-500/10 text-gray-600 border-gray-500/20", count: 73 },
];

const Tags = () => (
  <DashboardLayout title="Tags" subtitle="Categorize leads and contacts" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Tag</Button>}>
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[{ l: "Total Tags", v: "12" }, { l: "Tagged Contacts", v: "1,519" }, { l: "Avg Tags/Contact", v: "2.3" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">All Tags</CardTitle></CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            {tags.map(t => (
              <div key={t.name} className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${t.color}`}>
                <TagIcon className="h-3.5 w-3.5" />
                <span className="text-sm font-medium">{t.name}</span>
                <Badge variant="secondary" className="text-xs h-5 px-1.5">{t.count}</Badge>
                <button className="ml-1 opacity-50 hover:opacity-100"><X className="h-3 w-3" /></button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default Tags;
