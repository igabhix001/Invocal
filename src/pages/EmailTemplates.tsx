import DashboardLayout from "@/components/DashboardLayout";

const EmailTemplates = () => (
  <DashboardLayout title="Email Templates" subtitle="Manage email templates">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Email Templates</h2>
        <p className="text-muted-foreground">Create and manage email templates for outreach.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default EmailTemplates;
