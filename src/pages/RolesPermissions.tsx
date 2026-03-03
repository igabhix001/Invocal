import DashboardLayout from "@/components/DashboardLayout";

const RolesPermissions = () => (
  <DashboardLayout title="Roles & Permissions" subtitle="Access control management">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Roles & Permissions</h2>
        <p className="text-muted-foreground">Configure user roles and access levels.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default RolesPermissions;
