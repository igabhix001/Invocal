import DashboardLayout from "@/components/DashboardLayout";

const ConversionTracking = () => (
  <DashboardLayout title="Conversion Tracking" subtitle="Monitor conversion funnels">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Conversion Tracking</h2>
        <p className="text-muted-foreground">Track lead-to-customer conversion rates.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default ConversionTracking;
