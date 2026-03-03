import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Puzzle, ExternalLink } from "lucide-react";

const integrations = [
  { name: "Salesforce", desc: "Sync leads and contacts with Salesforce CRM", status: true, category: "CRM", logo: "SF" },
  { name: "HubSpot", desc: "Connect your HubSpot account for lead management", status: false, category: "CRM", logo: "HS" },
  { name: "Google Calendar", desc: "Sync appointments and scheduled calls", status: true, category: "Calendar", logo: "GC" },
  { name: "Slack", desc: "Get real-time notifications in Slack channels", status: true, category: "Communication", logo: "SL" },
  { name: "Zapier", desc: "Connect with 5000+ apps via Zapier", status: false, category: "Automation", logo: "ZP" },
  { name: "Twilio", desc: "SMS and voice infrastructure provider", status: true, category: "Telephony", logo: "TW" },
  { name: "Stripe", desc: "Payment processing and billing management", status: false, category: "Payments", logo: "ST" },
  { name: "Mailchimp", desc: "Email marketing automation", status: false, category: "Email", logo: "MC" },
];

const Integrations = () => (
  <DashboardLayout title="Integrations" subtitle="Connect third-party services">
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[{ l: "Total Integrations", v: "8" }, { l: "Connected", v: "4" }, { l: "Available", v: "4" }].map(s => (
          <Card key={s.l}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{s.l}</p><p className="text-2xl font-bold font-display">{s.v}</p></CardContent></Card>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {integrations.map(i => (
          <Card key={i.name} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4 flex items-center gap-4">
              <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">{i.logo}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2"><p className="font-medium">{i.name}</p><Badge variant="secondary" className="text-[10px]">{i.category}</Badge></div>
                <p className="text-xs text-muted-foreground mt-0.5">{i.desc}</p>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={i.status} />
                <Button variant="ghost" size="icon" className="h-8 w-8"><ExternalLink className="h-4 w-4" /></Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  </DashboardLayout>
);

export default Integrations;
