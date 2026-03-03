import DashboardLayout from "@/components/DashboardLayout";

const AuditLog = () => (
  <DashboardLayout title="Audit Log" subtitle="Activity and change history">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Audit Log</h2>
        <p className="text-muted-foreground">Review system-wide activity and changes.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default AuditLog;
