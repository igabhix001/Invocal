import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Lead } from "@/components/LeadsTable";
import type { CallRecord } from "@/hooks/useCalls";
import { FileText, Clock } from "lucide-react";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: Lead | null;
  calls: CallRecord[];
}

const CallTranscriptDialog = ({ open, onOpenChange, lead, calls }: Props) => {
  if (!lead) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">
            Call History — {lead.firstName} {lead.lastName}
          </DialogTitle>
        </DialogHeader>

        {calls.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <FileText className="h-8 w-8 mx-auto mb-2 opacity-40" />
            <p>No call records yet.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {calls.map((call) => (
              <div key={call.id} className="border border-border rounded-lg p-4">
                <div className="flex items-center gap-2 mb-3 text-xs text-muted-foreground">
                  <Clock className="h-3.5 w-3.5" />
                  <span>{new Date(call.createdAt).toLocaleString()}</span>
                  <span>•</span>
                  <span>{call.durationSeconds}s</span>
                </div>
                <pre className="text-sm whitespace-pre-wrap font-body leading-relaxed text-foreground/90">
                  {call.transcript || "No transcript available."}
                </pre>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default CallTranscriptDialog;
