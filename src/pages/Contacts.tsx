import DashboardLayout from "@/components/DashboardLayout";

const Contacts = () => (
  <DashboardLayout title="Contacts" subtitle="Manage your contact database">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Contacts</h2>
        <p className="text-muted-foreground">View and manage all contacts.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default Contacts;
