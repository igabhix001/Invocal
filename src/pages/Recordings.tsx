import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Play, Download, Search, Clock, Mic } from "lucide-react";

const recordings = [
  { lead: "John Smith", date: "Today, 2:15 PM", duration: "4:32", size: "2.1 MB", quality: "HD" },
  { lead: "Mike Johnson", date: "Today, 11:30 AM", duration: "6:05", size: "3.0 MB", quality: "HD" },
  { lead: "Tom Brown", date: "Yesterday, 4:50 PM", duration: "5:12", size: "2.5 MB", quality: "HD" },
  { lead: "Chris Lee", date: "Yesterday, 2:10 PM", duration: "7:20", size: "3.6 MB", quality: "HD" },
  { lead: "Diana Martinez", date: "Yesterday, 1:00 PM", duration: "4:15", size: "2.0 MB", quality: "SD" },
  { lead: "Lisa Wang", date: "Mar 1, 10:20 AM", duration: "3:47", size: "1.8 MB", quality: "HD" },
];

const Recordings = () => (
  <DashboardLayout title="Recordings" subtitle="Listen to call recordings">
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[{ l: "Total Recordings", v: "1,245", i: Mic }, { l: "Total Duration", v: "82h 15m", i: Clock }, { l: "Storage Used", v: "4.2 GB", i: Download }].map(s => (
          <Card key={s.l}><CardContent className="p-4 flex items-center gap-3"><div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center"><s.i className="h-5 w-5 text-primary" /></div><div><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-xl font-bold font-display">{s.v}</p></div></CardContent></Card>
        ))}
      </div>
      <div className="relative w-full max-w-sm"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" /><Input placeholder="Search recordings..." className="pl-8 h-9" /></div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {recordings.map((r, i) => (
          <Card key={i} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-medium text-sm">{r.lead}</p>
                <Badge variant="secondary" className="text-xs">{r.quality}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">{r.date}</p>
              <div className="h-10 bg-muted rounded-md flex items-center px-3"><div className="w-full h-1 bg-primary/20 rounded-full"><div className="w-0 h-1 bg-primary rounded-full" /></div></div>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{r.duration}</span><span>{r.size}</span>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="flex-1"><Play className="h-3.5 w-3.5 mr-1" />Play</Button>
                <Button size="sm" variant="ghost"><Download className="h-3.5 w-3.5" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  </DashboardLayout>
);

export default Recordings;
