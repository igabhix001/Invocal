import DashboardLayout from "@/components/DashboardLayout";

const Training = () => (
  <DashboardLayout title="Training" subtitle="Train and fine-tune AI agents">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Training</h2>
        <p className="text-muted-foreground">Upload training data and manage AI learning.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default Training;
