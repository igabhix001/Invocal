import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Send, MessageSquare, Plus } from "lucide-react";

const conversations = [
  { name: "John Smith", lastMsg: "Thanks, I'll review the proposal.", time: "2 min ago", unread: true },
  { name: "Sarah Connor", lastMsg: "Can you call me tomorrow at 2?", time: "15 min ago", unread: true },
  { name: "Mike Johnson", lastMsg: "Not interested at this time.", time: "1 hr ago", unread: false },
  { name: "Lisa Wang", lastMsg: "Sounds great! Let's proceed.", time: "2 hrs ago", unread: false },
  { name: "Tom Brown", lastMsg: "I need more information about pricing.", time: "3 hrs ago", unread: false },
];

const SmsTexting = () => (
  <DashboardLayout title="SMS / Texting" subtitle="Send and manage text messages" actions={<Button size="sm"><Plus className="h-4 w-4 mr-1" />New Message</Button>}>
    <div className="flex-1 overflow-hidden p-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-4">
        {[{ l: "Sent Today", v: "84" }, { l: "Received", v: "47" }, { l: "Response Rate", v: "56%" }, { l: "Templates", v: "12" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[calc(100%-6rem)]">
        <Card className="lg:col-span-1">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Conversations</CardTitle></CardHeader>
          <CardContent className="space-y-1 p-2">
            {conversations.map(c => (
              <div key={c.name} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted/50 cursor-pointer">
                <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium text-sm">{c.name.split(" ").map(n => n[0]).join("")}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between"><p className="text-sm font-medium">{c.name}</p><span className="text-[10px] text-muted-foreground">{c.time}</span></div>
                  <p className="text-xs text-muted-foreground truncate">{c.lastMsg}</p>
                </div>
                {c.unread && <div className="h-2 w-2 rounded-full bg-primary" />}
              </div>
            ))}
          </CardContent>
        </Card>
        <Card className="lg:col-span-2 flex flex-col">
          <CardHeader className="pb-2 border-b"><CardTitle className="text-sm">John Smith</CardTitle></CardHeader>
          <CardContent className="flex-1 p-4 space-y-4">
            <div className="flex justify-end"><div className="bg-primary text-primary-foreground rounded-lg px-3 py-2 text-sm max-w-xs">Hi John, following up on our call yesterday. Did you have a chance to review the proposal?</div></div>
            <div className="flex"><div className="bg-muted rounded-lg px-3 py-2 text-sm max-w-xs">Thanks, I'll review the proposal. Can we schedule a call for Thursday?</div></div>
          </CardContent>
          <div className="p-3 border-t flex gap-2">
            <Input placeholder="Type a message..." className="flex-1 h-9" />
            <Button size="sm"><Send className="h-4 w-4" /></Button>
          </div>
        </Card>
      </div>
    </div>
  </DashboardLayout>
);

export default SmsTexting;
