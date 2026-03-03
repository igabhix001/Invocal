import DashboardLayout from "@/components/DashboardLayout";

const TeamMembers = () => (
  <DashboardLayout title="Team Members" subtitle="Manage your team">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Team Members</h2>
        <p className="text-muted-foreground">Invite, manage, and remove team members.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default TeamMembers;
