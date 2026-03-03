import DashboardLayout from "@/components/DashboardLayout";

const CalendarPage = () => (
  <DashboardLayout title="Calendar" subtitle="Schedule and manage appointments">
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold font-display text-foreground">Calendar</h2>
        <p className="text-muted-foreground">View scheduled calls and follow-ups.</p>
      </div>
    </div>
  </DashboardLayout>
);

export default CalendarPage;
