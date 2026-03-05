import DashboardLayout from "@/components/DashboardLayout";
import { SmsSequenceBuilder } from "@/components/sms/SmsSequenceBuilder";

const SmsSequences = () => {
  return (
    <DashboardLayout title="SMS Sequences" subtitle="Automated SMS drip campaigns">
      <div className="flex-1 overflow-auto p-4">
        <SmsSequenceBuilder />
      </div>
    </DashboardLayout>
  );
};

export default SmsSequences;
