import DashboardLayout from "@/components/DashboardLayout";

const Billing = () => (
  <DashboardLayout title="Billing" subtitle="Manage subscription and payments">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Billing</h2>
        <p className="text-muted-foreground">View invoices, manage plans, and payment methods.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default Billing;
