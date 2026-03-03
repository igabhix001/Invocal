import DashboardLayout from "@/components/DashboardLayout";

const AiAgents = () => (
  <DashboardLayout title="AI Agents" subtitle="Configure AI calling agents">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">AI Agents</h2>
        <p className="text-muted-foreground">Create and manage AI voice agents.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default AiAgents;
