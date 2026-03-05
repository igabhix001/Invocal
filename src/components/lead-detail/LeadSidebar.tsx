import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Phone, MessageSquare, Calendar, Trash2, User, UserCheck } from "lucide-react";

interface LeadSidebarProps {
  lead: any;
  setLead: (fn: (prev: any) => any) => void;
  onCall: () => void;
  onText: () => void;
  onSchedule: () => void;
  onDelete: () => void;
}

const statusColor: Record<string, string> = {
  Waiting: "bg-[hsl(var(--status-waiting))]/10 text-[hsl(var(--status-waiting))]",
  Called: "bg-[hsl(var(--status-success))]/10 text-[hsl(var(--status-success))]",
  Failed: "bg-[hsl(var(--status-failed))]/10 text-[hsl(var(--status-failed))]",
};

const LeadSidebar = ({ lead, setLead, onCall, onText, onSchedule, onDelete }: LeadSidebarProps) => {
  const [note, setNote] = useState(lead.note || "");
  const [followUp, setFollowUp] = useState(lead.follow_up || "");
  const [timePreference, setTimePreference] = useState(lead.time_preference || "");
  const [tags, setTags] = useState<any[]>([]);
  const [teamMembers, setTeamMembers] = useState<{ id: string; full_name: string }[]>([]);
  const [assignedTo, setAssignedTo] = useState(lead.assigned_to || "");

  useEffect(() => {
    const fetchData = async () => {
      const [tagsRes, membersRes] = await Promise.all([
        supabase.from("lead_tags").select("tag_id, tags(name, color)").eq("lead_id", lead.id),
        supabase.from("profiles").select("id, full_name"),
      ]);
      setTags(tagsRes.data || []);
      setTeamMembers((membersRes.data || []).filter((m) => m.full_name));
    };
    fetchData();
  }, [lead.id]);

  const handleSave = async () => {
    const { error } = await supabase
      .from("leads")
      .update({ note, follow_up: followUp, time_preference: timePreference, assigned_to: assignedTo || null })
      .eq("id", lead.id);
    if (error) toast.error("Failed to save");
    else toast.success("Saved");
  };

  const handleAssign = async (userId: string) => {
    setAssignedTo(userId);
    const { error } = await supabase
      .from("leads")
      .update({ assigned_to: userId || null })
      .eq("id", lead.id);
    if (error) toast.error("Failed to assign");
    else toast.success(userId ? "Lead assigned" : "Assignment removed");
  };

  // Auto-save on blur
  const onBlurSave = () => handleSave();

  const initials = `${lead.first_name?.[0] || ""}${lead.last_name?.[0] || ""}`.toUpperCase();

  return (
    <div className="w-[320px] shrink-0 border-r border-border bg-card overflow-y-auto flex flex-col">
      {/* Avatar + Name */}
      <div className="p-6 text-center">
        <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xl font-semibold mb-3">
          {initials || <User className="h-7 w-7" />}
        </div>
        <h2 className="text-lg font-semibold text-foreground">{lead.first_name} {lead.last_name}</h2>
        <p className="text-sm text-muted-foreground">{lead.phone}</p>
        <div className="flex items-center justify-center gap-2 mt-2">
          <Badge className={statusColor[lead.status] || "bg-secondary text-secondary-foreground"}>
            {lead.status}
          </Badge>
          {lead.ai_score != null && (
            <Badge variant="outline" className="border-primary/30 text-primary text-xs">
              Score: {lead.ai_score}/100
            </Badge>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="px-4 pb-4 flex gap-2">
        <Button size="sm" className="flex-1 gap-1.5" onClick={onCall}>
          <Phone className="h-3.5 w-3.5" /> Call
        </Button>
        <Button size="sm" variant="outline" className="flex-1 gap-1.5" onClick={onText}>
          <MessageSquare className="h-3.5 w-3.5" /> Text
        </Button>
        <Button size="sm" variant="outline" className="flex-1 gap-1.5" onClick={onSchedule}>
          <Calendar className="h-3.5 w-3.5" /> Schedule
        </Button>
      </div>

      <Separator />

      {/* Lead Info */}
      <div className="p-4 space-y-2 text-sm">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Details</h3>
        <div className="flex justify-between"><span className="text-muted-foreground">Reason</span><span>{lead.reason || "—"}</span></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Consent</span><span className={lead.consent ? "text-[hsl(var(--status-success))]" : "text-[hsl(var(--status-failed))]"}>{lead.consent ? "Yes" : "No"}</span></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Reached</span><span>{lead.reached || "—"}</span></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Interested</span><span>{lead.interested || "—"}</span></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Source</span><span className="capitalize">{lead.source || "—"}</span></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Created</span><span>{new Date(lead.created_at).toLocaleDateString()}</span></div>
      </div>

      {/* Tags */}
      {tags.length > 0 && (
        <>
          <Separator />
          <div className="p-4">
            <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Tags</h3>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((t: any) => (
                <Badge key={t.tag_id} variant="secondary" className="text-xs">
                  {t.tags?.name}
                </Badge>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Assignment */}
      <Separator />
      <div className="p-4">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Assigned To</h3>
        <Select value={assignedTo || "__unassigned__"} onValueChange={(v) => handleAssign(v === "__unassigned__" ? "" : v)}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Unassigned">
              {assignedTo ? (
                <span className="flex items-center gap-1.5">
                  <UserCheck className="h-3 w-3 text-primary" />
                  {teamMembers.find((m) => m.id === assignedTo)?.full_name || "Assigned"}
                </span>
              ) : "Unassigned"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__unassigned__">Unassigned</SelectItem>
            {teamMembers.map((m) => (
              <SelectItem key={m.id} value={m.id}>{m.full_name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Separator />

      {/* Notes & Follow-up */}
      <div className="p-4 space-y-3 flex-1">
        <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Notes & Follow-up</h3>
        <div className="space-y-1.5">
          <Label className="text-xs">Follow-up Date</Label>
          <Input type="date" value={followUp} onChange={(e) => setFollowUp(e.target.value)} onBlur={onBlurSave} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Time Preference</Label>
          <Input value={timePreference} onChange={(e) => setTimePreference(e.target.value)} onBlur={onBlurSave} placeholder="e.g. Morning" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Notes</Label>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} onBlur={onBlurSave} placeholder="Add notes..." rows={4} />
        </div>
      </div>

      {/* Delete */}
      <div className="p-4 border-t border-border">
        <Button variant="destructive" size="sm" className="w-full gap-1.5" onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5" /> Delete Lead
        </Button>
      </div>
    </div>
  );
};

export default LeadSidebar;
