import DashboardLayout from "@/components/DashboardLayout";

const VoicemailDrops = () => (
  <DashboardLayout title="Voicemail Drops" subtitle="Pre-recorded voicemail messages">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Voicemail Drops</h2>
        <p className="text-muted-foreground">Manage and schedule voicemail drops.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default VoicemailDrops;
