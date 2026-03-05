import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { FileText, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface SmsTemplatesPickerProps {
  onSelect: (body: string) => void;
}

export function SmsTemplatesPicker({ onSelect }: SmsTemplatesPickerProps) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newBody, setNewBody] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: templates } = useQuery({
    queryKey: ["sms-templates"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sms_templates")
        .select("*")
        .eq("is_active", true)
        .order("uses_count", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const handleSelect = async (template: any) => {
    onSelect(template.body);
    setOpen(false);
    // Increment uses_count
    await supabase
      .from("sms_templates")
      .update({ uses_count: (template.uses_count || 0) + 1 })
      .eq("id", template.id);
  };

  const handleCreate = async () => {
    if (!newName.trim() || !newBody.trim() || !user) return;
    setSaving(true);
    const { error } = await supabase.from("sms_templates").insert({
      name: newName.trim(),
      body: newBody.trim(),
      user_id: user.id,
    });
    if (error) toast.error("Failed to create template");
    else {
      toast.success("Template created");
      setCreateOpen(false);
      setNewName("");
      setNewBody("");
      qc.invalidateQueries({ queryKey: ["sms-templates"] });
    }
    setSaving(false);
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" className="h-9 w-9" title="Quick replies">
            <FileText className="h-4 w-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-72 p-0" align="start">
          <div className="p-2 border-b flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Quick Replies</span>
            <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => { setOpen(false); setCreateOpen(true); }}>
              <Plus className="h-3 w-3 mr-1" /> New
            </Button>
          </div>
          <ScrollArea className="max-h-60">
            {templates && templates.length > 0 ? (
              templates.map((t: any) => (
                <button
                  key={t.id}
                  onClick={() => handleSelect(t)}
                  className="w-full text-left px-3 py-2.5 hover:bg-muted/50 transition-colors border-b last:border-b-0"
                >
                  <p className="text-sm font-medium">{t.name}</p>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{t.body}</p>
                </button>
              ))
            ) : (
              <p className="text-xs text-muted-foreground text-center py-4">No templates yet</p>
            )}
          </ScrollArea>
        </PopoverContent>
      </Popover>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New SMS Template</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <Input placeholder="Template name" value={newName} onChange={(e) => setNewName(e.target.value)} />
            </div>
            <div>
              <Textarea placeholder="Message body..." value={newBody} onChange={(e) => setNewBody(e.target.value)} rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving || !newName.trim() || !newBody.trim()}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
