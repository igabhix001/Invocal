import DashboardLayout from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BarChart3, Phone, PhoneCall, FileText, Bot, Settings, Headphones } from "lucide-react";
import OverviewTab from "@/components/retell/OverviewTab";
import WebCallTab from "@/components/retell/WebCallTab";
import ElevenLabsCallTab from "@/components/retell/ElevenLabsCallTab";
import LiveCallTab from "@/components/retell/LiveCallTab";
import CallLogTab from "@/components/retell/CallLogTab";
import AgentsTab from "@/components/retell/AgentsTab";
import ConfigTab from "@/components/retell/ConfigTab";

const RetellDashboard = () => (
  <DashboardLayout title="Retell AI" subtitle="AI voice agent dashboard & call management">
    <div className="flex-1 overflow-auto p-4">
      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview"><BarChart3 className="h-4 w-4 mr-1.5" />Overview</TabsTrigger>
          <TabsTrigger value="elevenlabs"><Headphones className="h-4 w-4 mr-1.5" />ElevenLabs Call</TabsTrigger>
          <TabsTrigger value="web-call"><Phone className="h-4 w-4 mr-1.5" />Retell Call</TabsTrigger>
          <TabsTrigger value="live-call"><PhoneCall className="h-4 w-4 mr-1.5" />Live Call</TabsTrigger>
          <TabsTrigger value="call-log"><FileText className="h-4 w-4 mr-1.5" />Call Log</TabsTrigger>
          <TabsTrigger value="agents"><Bot className="h-4 w-4 mr-1.5" />Agents</TabsTrigger>
          <TabsTrigger value="config"><Settings className="h-4 w-4 mr-1.5" />Configuration</TabsTrigger>
        </TabsList>
        <TabsContent value="overview"><OverviewTab /></TabsContent>
        <TabsContent value="elevenlabs"><ElevenLabsCallTab /></TabsContent>
        <TabsContent value="web-call"><WebCallTab /></TabsContent>
        <TabsContent value="live-call"><LiveCallTab /></TabsContent>
        <TabsContent value="call-log"><CallLogTab /></TabsContent>
        <TabsContent value="agents"><AgentsTab /></TabsContent>
        <TabsContent value="config"><ConfigTab /></TabsContent>
      </Tabs>
    </div>
  </DashboardLayout>
);

export default RetellDashboard;
