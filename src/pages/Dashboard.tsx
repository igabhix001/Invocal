import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Phone, Users, TrendingUp, Clock, ArrowUpRight, ArrowDownRight } from "lucide-react";

const callVolume = [
  { day: "Mon", calls: 42 }, { day: "Tue", calls: 58 }, { day: "Wed", calls: 65 },
  { day: "Thu", calls: 48 }, { day: "Fri", calls: 72 }, { day: "Sat", calls: 18 }, { day: "Sun", calls: 8 },
];
const conversionTrend = [
  { week: "W1", rate: 12 }, { week: "W2", rate: 18 }, { week: "W3", rate: 15 },
  { week: "W4", rate: 22 }, { week: "W5", rate: 28 }, { week: "W6", rate: 25 },
];
const statusBreakdown = [
  { name: "Interested", value: 35 }, { name: "Not Interested", value: 25 },
  { name: "Callback", value: 20 }, { name: "No Answer", value: 20 },
];
const COLORS = ["hsl(var(--primary))", "hsl(var(--muted-foreground))", "hsl(var(--accent-foreground))", "hsl(var(--destructive))"];

const kpis = [
  { title: "Total Calls Today", value: "127", change: "+12%", up: true, icon: Phone },
  { title: "Active Leads", value: "1,842", change: "+5.3%", up: true, icon: Users },
  { title: "Conversion Rate", value: "24.8%", change: "+2.1%", up: true, icon: TrendingUp },
  { title: "Avg Call Duration", value: "3m 42s", change: "-8s", up: false, icon: Clock },
];

const recentActivity = [
  { time: "2 min ago", text: "Call completed with John Smith — Interested" },
  { time: "8 min ago", text: "New lead imported: Sarah Connor" },
  { time: "15 min ago", text: "Campaign 'Q1 Outreach' reached 500 calls" },
  { time: "22 min ago", text: "AI Agent scored lead #1842 at 87/100" },
  { time: "35 min ago", text: "Voicemail dropped for Mike Johnson" },
  { time: "1 hr ago", text: "Team member Alex completed 25 calls" },
];

const Dashboard = () => (
  <DashboardLayout title="Dashboard" subtitle="Overview of your performance">
    <div className="flex-1 overflow-auto p-4 space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <Card key={kpi.title}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">{kpi.title}</p>
                  <p className="text-2xl font-bold font-display">{kpi.value}</p>
                  <div className={`flex items-center text-xs ${kpi.up ? "text-green-600" : "text-red-500"}`}>
                    {kpi.up ? <ArrowUpRight className="h-3 w-3 mr-0.5" /> : <ArrowDownRight className="h-3 w-3 mr-0.5" />}
                    {kpi.change} vs last week
                  </div>
                </div>
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <kpi.icon className="h-5 w-5 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-sm">Call Volume (This Week)</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={callVolume}>
                <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="calls" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Lead Status</CardTitle></CardHeader>
          <CardContent className="flex justify-center">
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie data={statusBreakdown} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                  {statusBreakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Conversion Trend</CardTitle></CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={conversionTrend}>
                <XAxis dataKey="week" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Line type="monotone" dataKey="rate" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Recent Activity</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentActivity.map((a, i) => (
                <div key={i} className="flex gap-3 text-sm">
                  <span className="text-muted-foreground text-xs whitespace-nowrap w-16 shrink-0">{a.time}</span>
                  <span className="text-foreground">{a.text}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  </DashboardLayout>
);

export default Dashboard;
