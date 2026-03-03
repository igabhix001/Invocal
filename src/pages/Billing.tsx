import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CreditCard, Download, Check } from "lucide-react";

const invoices = [
  { id: "INV-2026-003", date: "Mar 1, 2026", amount: "$299.00", status: "Paid" },
  { id: "INV-2026-002", date: "Feb 1, 2026", amount: "$299.00", status: "Paid" },
  { id: "INV-2026-001", date: "Jan 1, 2026", amount: "$249.00", status: "Paid" },
  { id: "INV-2025-012", date: "Dec 1, 2025", amount: "$249.00", status: "Paid" },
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
                <p className="text-2xl font-bold font-display">Business Plan</p>
                <p className="text-sm text-muted-foreground">$299/month · Billed monthly</p>
              </div>
              <Button variant="outline" size="sm">Upgrade Plan</Button>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm"><span>API Calls</span><span className="text-muted-foreground">8,420 / 10,000</span></div>
              <Progress value={84} className="h-2" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm"><span>Team Seats</span><span className="text-muted-foreground">6 / 10</span></div>
              <Progress value={60} className="h-2" />
            </div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm"><span>Storage</span><span className="text-muted-foreground">4.2 GB / 10 GB</span></div>
              <Progress value={42} className="h-2" />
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
