import DashboardLayout from "@/components/DashboardLayout";

const Tags = () => (
  <DashboardLayout title="Tags" subtitle="Categorize leads and contacts">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Tags</h2>
        <p className="text-muted-foreground">Manage tags for organizing your data.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default Tags;
