import { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

const dispositions = [
  { value: "interested", label: "Interested", color: "bg-green-500/10 text-green-600 border-green-500/30" },
  { value: "not_interested", label: "Not Interested", color: "bg-red-500/10 text-red-600 border-red-500/30" },
  { value: "callback", label: "Callback Requested", color: "bg-blue-500/10 text-blue-600 border-blue-500/30" },
  { value: "voicemail", label: "Voicemail", color: "bg-yellow-500/10 text-yellow-600 border-yellow-500/30" },
  { value: "wrong_number", label: "Wrong Number", color: "bg-orange-500/10 text-orange-600 border-orange-500/30" },
  { value: "no_answer", label: "No Answer", color: "bg-muted text-muted-foreground border-border" },
  { value: "busy", label: "Busy", color: "bg-muted text-muted-foreground border-border" },
  { value: "dnc", label: "Do Not Call", color: "bg-destructive/10 text-destructive border-destructive/30" },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  callId: string;
  leadId?: string;
  onSaved?: () => void;
}

const CallDispositionDialog = ({ open, onOpenChange, callId, leadId, onSaved }: Props) => {
  const [selected, setSelected] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!selected) {
      toast.error("Select a disposition");
      return;
    }
    setSaving(true);

    const { error } = await supabase
      .from("calls")
      .update({ disposition: selected })
      .eq("id", callId);

    if (error) {
      toast.error("Failed to save disposition");
      setSaving(false);
      return;
    }

    // Update lead note if notes provided
    if (notes.trim() && leadId) {
      await supabase
        .from("leads")
        .update({ note: notes.trim() })
        .eq("id", leadId);
    }

    // If DNC, update lead status and add to DNC list
    if (selected === "dnc" && leadId) {
      await supabase.from("leads").update({ status: "Do Not Call" }).eq("id", leadId);
    }

    // If callback, update lead status
    if (selected === "callback" && leadId) {
      await supabase.from("leads").update({ status: "Callback" }).eq("id", leadId);
    }

    toast.success("Disposition saved");
    setSaving(false);
    setSelected(null);
    setNotes("");
    onOpenChange(false);
    onSaved?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Call Disposition</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {dispositions.map((d) => (
              <button
                key={d.value}
                onClick={() => setSelected(d.value)}
                className={`px-3 py-2.5 rounded-lg border text-sm font-medium transition-all ${
                  selected === d.value
                    ? `${d.color} ring-2 ring-primary/30`
                    : "border-border hover:bg-muted/50 text-foreground"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <div>
            <Textarea
              placeholder="Add notes about this call (optional)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={!selected || saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
            Save Disposition
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CallDispositionDialog;
