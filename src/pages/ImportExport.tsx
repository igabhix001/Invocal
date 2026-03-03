import DashboardLayout from "@/components/DashboardLayout";

const ImportExport = () => (
  <DashboardLayout title="Import / Export" subtitle="Bulk data management">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Import / Export</h2>
        <p className="text-muted-foreground">Import and export leads, contacts, and data.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default ImportExport;
