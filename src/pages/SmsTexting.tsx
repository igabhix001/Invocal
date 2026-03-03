import DashboardLayout from "@/components/DashboardLayout";

const SmsTexting = () => (
  <DashboardLayout title="SMS / Texting" subtitle="Send and manage text messages">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">SMS / Texting</h2>
        <p className="text-muted-foreground">Compose, schedule, and track SMS campaigns.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default SmsTexting;
