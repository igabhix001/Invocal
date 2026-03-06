import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CreditCard, Download, Check } from "lucide-react";

const invoices = [
  { id: "INV-2026-003", date: "Mar 1, 2026", amount: "$6,997.00", status: "Paid" },
  { id: "INV-2026-002", date: "Feb 1, 2026", amount: "$6,997.00", status: "Paid" },
  { id: "INV-2026-001", date: "Jan 1, 2026", amount: "$6,997.00", status: "Paid" },
  { id: "INV-2025-012", date: "Dec 1, 2025", amount: "$8,000.00", status: "Paid" },
];

const plans = [
  {
    name: "AI Sales Agent",
    deployment: "$5,000",
    price: "$3,997",
    agents: 1,
    usageRange: "$0.10 – $0.20/call",
    features: [
      "1 Dedicated AI Voice Sales Agent",
      "Inbound or Outbound Call Handling",
      "Lead Qualification Flows",
      "Appointment Booking Automation",
      "CRM Integration",
      "Call Transcripts & Summaries",
      "Analytics Dashboard",
    ],
  },
  {
    name: "AI Sales Team",
    deployment: "$8,000",
    price: "$6,997",
    agents: 3,
    usageRange: "$0.09 – $0.18/call",
    current: true,
    features: [
      "3 AI Voice Agents",
      "Inbound & Outbound Campaigns",
      "Automated Lead Qualification",
      "Appointment Booking Automation",
      "SMS Follow-Up Automation",
      "CRM Pipeline Automation",
      "Performance Analytics Dashboard",
    ],
  },
  {
    name: "AI Revenue Engine",
    deployment: "$15,000",
    price: "$11,997",
    agents: 5,
    usageRange: "$0.08 – $0.15/call",
    features: [
      "5 AI Voice Agents",
      "Inbound Call Center Automation",
      "Outbound Sales Campaigns",
      "Automated Lead Nurturing",
      "CRM Workflow Automation",
      "Advanced Reporting & Optimization",
    ],
  },
  {
    name: "Enterprise AI Infrastructure",
    deployment: "$25,000",
    price: "$19,997",
    agents: 10,
    usageRange: "$0.07 – $0.14/call",
    features: [
      "10 AI Voice Agents",
      "Enterprise Inbound Support",
      "Outbound Sales Automation",
      "Multi-Department Call Routing",
      "Custom Call Workflows",
      "Enterprise CRM Integration",
      "Advanced Campaign Optimization",
    ],
  },
];

const Billing = () => (
  <DashboardLayout title="Billing" subtitle="Manage subscription and payments">
    <div className="flex-1 overflow-auto p-4 space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Current Plan</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-2xl font-bold font-display">AI Sales Team</p>
                <p className="text-sm text-muted-foreground">$6,997/month · Billed monthly</p>
              </div>
              <Button variant="outline" size="sm">Change Plan</Button>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm"><span>AI Voice Agents</span><span className="text-muted-foreground">3 Active</span></div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm"><span>Calls This Month</span><span className="text-muted-foreground">4,820 calls</span></div>
              <p className="text-xs text-muted-foreground">Usage rate: $0.09 – $0.18/call · Estimated: $627.00</p>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm"><span>Storage</span><span className="text-muted-foreground">18.6 GB / 50 GB</span></div>
              <Progress value={37} className="h-2" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Payment Method</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
              <CreditCard className="h-8 w-8 text-muted-foreground" />
              <div><p className="text-sm font-medium">•••• •••• •••• 4242</p><p className="text-xs text-muted-foreground">Expires 12/27</p></div>
            </div>
            <Button variant="outline" size="sm" className="w-full">Update Card</Button>
            <div className="text-xs text-muted-foreground">Next billing: April 1, 2026</div>
          </CardContent>
        </Card>
      </div>

      {/* Pricing Plans */}
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">AI Revenue Call Center Plans</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`rounded-lg border p-4 space-y-3 ${plan.current ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-border"}`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">{plan.name}</h3>
                  {plan.current && <Badge className="bg-primary text-primary-foreground text-[10px]">Current</Badge>}
                </div>
                <div>
                  <span className="text-2xl font-bold">{plan.price}</span>
                  <span className="text-sm text-muted-foreground">/mo</span>
                </div>
                <div className="text-xs text-muted-foreground space-y-1">
                  <p>Deployment: {plan.deployment}</p>
                  <p>{plan.agents} AI Voice Agent{plan.agents > 1 ? "s" : ""}</p>
                  <p>Usage: {plan.usageRange}</p>
                </div>
                <ul className="space-y-1.5">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-xs">
                      <Check className="h-3 w-3 text-primary shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Button variant={plan.current ? "secondary" : "default"} size="sm" className="w-full" disabled={plan.current}>
                  {plan.current ? "Current Plan" : "Upgrade"}
                </Button>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-4 text-center">Need a custom deployment? <Button variant="link" className="text-xs p-0 h-auto">Contact Sales</Button></p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Invoice History</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Invoice</TableHead><TableHead>Date</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead><TableHead></TableHead></TableRow></TableHeader>
            <TableBody>
              {invoices.map(inv => (
                <TableRow key={inv.id}>
                  <TableCell className="font-medium font-mono text-sm">{inv.id}</TableCell>
                  <TableCell className="text-muted-foreground">{inv.date}</TableCell>
                  <TableCell className="font-medium">{inv.amount}</TableCell>
                  <TableCell><Badge variant="secondary" className="bg-green-500/10 text-green-600"><Check className="h-3 w-3 mr-1" />{inv.status}</Badge></TableCell>
                  <TableCell><Button variant="ghost" size="sm"><Download className="h-3.5 w-3.5 mr-1" />PDF</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  </DashboardLayout>
);

export default Billing;
