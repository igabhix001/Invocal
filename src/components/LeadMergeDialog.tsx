import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { GitMerge } from "lucide-react";
import type { Lead } from "@/components/LeadsTable";

interface LeadMergeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leads: Lead[];
  onMerged: () => void;
}

const MERGE_FIELDS: { key: keyof Lead; label: string; dbKey: string }[] = [
  { key: "firstName", label: "First Name", dbKey: "first_name" },
  { key: "lastName", label: "Last Name", dbKey: "last_name" },
  { key: "phone", label: "Phone", dbKey: "phone" },
  { key: "email", label: "Email", dbKey: "email" },
  { key: "companyName", label: "Company", dbKey: "company_name" },
  { key: "title", label: "Title", dbKey: "title" },
  { key: "reason", label: "Reason", dbKey: "reason" },
  { key: "note", label: "Note", dbKey: "note" },
  { key: "status", label: "Status", dbKey: "status" },
  { key: "address", label: "Address", dbKey: "address" },
  { key: "city", label: "City", dbKey: "city" },
  { key: "state", label: "State", dbKey: "state" },
  { key: "zip", label: "Zip", dbKey: "zip" },
];

const LeadMergeDialog = ({ open, onOpenChange, leads, onMerged }: LeadMergeDialogProps) => {
  const [primaryId, setPrimaryId] = useState(leads[0]?.id || "");
  const [merging, setMerging] = useState(false);
  // Per-field source selection: field -> lead id
  const [fieldSources, setFieldSources] = useState<Record<string, string>>(() => {
    const sources: Record<string, string> = {};
    MERGE_FIELDS.forEach((f) => {
      // Default to first lead that has a value
      const withValue = leads.find((l) => l[f.key] && String(l[f.key]).trim());
      sources[f.key] = withValue?.id || leads[0]?.id || "";
    });
    return sources;
  });

  const handleMerge = async () => {
    if (leads.length < 2) return;
    setMerging(true);
    try {
      // Build merged data from selected sources
      const mergedData: Record<string, any> = {};
      MERGE_FIELDS.forEach((f) => {
        const sourceLead = leads.find((l) => l.id === fieldSources[f.key]);
        if (sourceLead) mergedData[f.dbKey] = sourceLead[f.key];
      });

      // Update primary lead with merged data
      const { error: updateErr } = await supabase
        .from("leads")
        .update(mergedData)
        .eq("id", primaryId);
      if (updateErr) throw updateErr;

      const secondaryIds = leads.filter((l) => l.id !== primaryId).map((l) => l.id);

      // Reassign calls, SMS, tags, calendar events to primary
      await Promise.all([
        supabase.from("calls").update({ lead_id: primaryId }).in("lead_id", secondaryIds),
        supabase.from("sms_messages").update({ lead_id: primaryId }).in("lead_id", secondaryIds),
        supabase.from("calendar_events").update({ lead_id: primaryId }).in("lead_id", secondaryIds),
        // Move tags: delete duplicates first, then reassign
        supabase.from("lead_tags").delete().eq("lead_id", primaryId), // clear primary tags
      ]);

      // Re-assign all tags from secondaries to primary (duplicates handled by unique constraint)
      const { data: allTags } = await supabase
        .from("lead_tags")
        .select("tag_id")
        .in("lead_id", secondaryIds);
      if (allTags && allTags.length > 0) {
        const uniqueTagIds = [...new Set(allTags.map((t) => t.tag_id))];
        await supabase
          .from("lead_tags")
          .upsert(
            uniqueTagIds.map((tagId) => ({ lead_id: primaryId, tag_id: tagId })),
            { onConflict: "lead_id,tag_id" }
          );
      }

      // Delete secondary leads
      for (const id of secondaryIds) {
        await supabase.from("leads").delete().eq("id", id);
      }

      toast.success(`Merged ${leads.length} contacts into one`);
      onMerged();
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err.message || "Merge failed");
    } finally {
      setMerging(false);
    }
  };

  if (leads.length < 2) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <GitMerge className="h-5 w-5 text-primary" />
            Merge {leads.length} Contacts
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Primary contact selection */}
          <div>
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Primary Contact (kept)</Label>
            <RadioGroup value={primaryId} onValueChange={setPrimaryId} className="mt-2 space-y-2">
              {leads.map((l) => (
                <div key={l.id} className="flex items-center gap-2 p-2 rounded-lg border border-border hover:bg-muted/50">
                  <RadioGroupItem value={l.id} id={`primary-${l.id}`} />
                  <Label htmlFor={`primary-${l.id}`} className="flex-1 cursor-pointer text-sm">
                    <span className="font-medium">{l.firstName} {l.lastName}</span>
                    <span className="text-muted-foreground ml-2 font-mono text-xs">{l.phone}</span>
                    {l.email && <span className="text-muted-foreground ml-2 text-xs">{l.email}</span>}
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>

          {/* Field-by-field source selection */}
          <div>
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Choose Best Value Per Field</Label>
            <div className="mt-2 space-y-1">
              {MERGE_FIELDS.map((f) => {
                const values = leads.map((l) => ({ id: l.id, val: String(l[f.key] || "") })).filter((v) => v.val.trim());
                if (values.length <= 1) return null;
                return (
                  <div key={f.key} className="flex items-center gap-3 py-1.5 border-b border-border/50 last:border-0">
                    <span className="text-xs font-medium text-muted-foreground w-24 shrink-0">{f.label}</span>
                    <div className="flex flex-wrap gap-1.5">
                      {values.map((v) => (
                        <Badge
                          key={v.id}
                          variant={fieldSources[f.key] === v.id ? "default" : "outline"}
                          className="cursor-pointer text-xs"
                          onClick={() => setFieldSources((prev) => ({ ...prev, [f.key]: v.id }))}
                        >
                          {v.val.length > 40 ? v.val.slice(0, 40) + "…" : v.val}
                        </Badge>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Calls, SMS, calendar events, and tags from all contacts will be moved to the primary contact. Secondary contacts will be deleted.
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleMerge} disabled={merging} className="gap-1.5">
            <GitMerge className="h-3.5 w-3.5" />
            {merging ? "Merging..." : "Merge Contacts"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default LeadMergeDialog;
