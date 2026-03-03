import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAdmin } from "@/hooks/useAdmin";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { ArrowLeft, Plus, Edit, Trash2, MessageSquare, Sparkles } from "lucide-react";

interface CallScript {
  id: string;
  intent: string;
  name: string;
  greeting: string;
  system_prompt: string;
  qualification_questions: string[];
  objection_responses: Record<string, string>;
  is_active: boolean;
  industry: string;
  created_at: string;
}

const INTENT_LABELS: Record<string, { label: string; color: string }> = {
  sales_inquiry: { label: "Sales", color: "bg-[hsl(var(--status-success))]/10 text-[hsl(var(--status-success))]" },
  support: { label: "Support", color: "bg-primary/10 text-primary" },
  billing: { label: "Billing", color: "bg-[hsl(var(--status-waiting))]/10 text-[hsl(var(--status-waiting))]" },
  existing_customer: { label: "Existing Customer", color: "bg-accent text-accent-foreground" },
  wrong_number: { label: "Wrong Number", color: "bg-[hsl(var(--status-failed))]/10 text-[hsl(var(--status-failed))]" },
  emergency: { label: "Emergency", color: "bg-destructive/10 text-destructive" },
  general_inquiry: { label: "General", color: "bg-secondary text-secondary-foreground" },
  unknown: { label: "Unknown", color: "bg-muted text-muted-foreground" },
};

const ScriptManager = () => {
  const navigate = useNavigate();
  const { isAdmin, loading: adminLoading } = useAdmin();
  const [scripts, setScripts] = useState<CallScript[]>([]);
  const [loading, setLoading] = useState(true);
  const [editScript, setEditScript] = useState<CallScript | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  // Edit form state
  const [formName, setFormName] = useState("");
  const [formGreeting, setFormGreeting] = useState("");
  const [formPrompt, setFormPrompt] = useState("");
  const [formQuestions, setFormQuestions] = useState("");
  const [formObjections, setFormObjections] = useState("");
  const [formActive, setFormActive] = useState(true);

  useEffect(() => {
    if (adminLoading) return;
    if (!isAdmin) {
      toast.error("Admin access required");
      navigate("/");
      return;
    }
    fetchScripts();
  }, [isAdmin, adminLoading]);

  const fetchScripts = async () => {
    const { data } = await supabase
      .from("call_scripts")
      .select("*")
      .order("intent", { ascending: true });

    setScripts((data || []) as unknown as CallScript[]);
    setLoading(false);
  };

  const openEdit = (script: CallScript) => {
    setEditScript(script);
    setFormName(script.name);
    setFormGreeting(script.greeting);
    setFormPrompt(script.system_prompt);
    setFormQuestions((script.qualification_questions || []).join("\n"));
    setFormObjections(
      Object.entries(script.objection_responses || {})
        .map(([k, v]) => `${k}: ${v}`)
        .join("\n")
    );
    setFormActive(script.is_active);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!editScript) return;

    const questions = formQuestions.split("\n").filter((q) => q.trim());
    const objections: Record<string, string> = {};
    formObjections.split("\n").forEach((line) => {
      const idx = line.indexOf(":");
      if (idx > 0) {
        objections[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      }
    });

    const { error } = await supabase
      .from("call_scripts")
      .update({
        name: formName,
        greeting: formGreeting,
        system_prompt: formPrompt,
        qualification_questions: questions,
        objection_responses: objections,
        is_active: formActive,
      })
      .eq("id", editScript.id);

    if (error) {
      toast.error("Failed to save script");
    } else {
      toast.success("Script updated");
      setDialogOpen(false);
      fetchScripts();
    }
  };

  const handleToggleActive = async (id: string, active: boolean) => {
    await supabase.from("call_scripts").update({ is_active: active }).eq("id", id);
    fetchScripts();
  };

  if (adminLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex items-center gap-3 mb-8">
          <Button variant="ghost" size="icon" onClick={() => navigate("/admin")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold font-display flex items-center gap-2">
              <MessageSquare className="h-6 w-6 text-primary" />
              Call Scripts & Intent Routing
            </h1>
            <p className="text-sm text-muted-foreground">
              Manage AI agent scripts for each call intent type
            </p>
          </div>
        </div>

        {/* How it works */}
        <Card className="mb-6 border-primary/20">
          <CardContent className="p-4 flex items-start gap-3">
            <Sparkles className="h-5 w-5 text-primary mt-0.5 shrink-0" />
            <div className="text-sm">
              <p className="font-medium mb-1">AI Intent Detection Flow</p>
              <p className="text-muted-foreground">
                When a call comes in, AI classifies the intent → selects the matching script → 
                uses the greeting, system prompt, and qualification questions to guide the conversation → 
                handles objections dynamically → scores and logs the result.
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          {scripts.map((script) => {
            const intentInfo = INTENT_LABELS[script.intent] || INTENT_LABELS.unknown;
            return (
              <Card key={script.id} className={`${!script.is_active ? "opacity-50" : ""}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">{script.name}</CardTitle>
                    <div className="flex items-center gap-2">
                      <Badge className={intentInfo.color}>{intentInfo.label}</Badge>
                      <Switch
                        checked={script.is_active}
                        onCheckedChange={(v) => handleToggleActive(script.id, v)}
                      />
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <p className="text-xs text-muted-foreground font-medium mb-1">Greeting</p>
                    <p className="text-sm">{script.greeting.slice(0, 100)}{script.greeting.length > 100 ? "..." : ""}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground font-medium mb-1">
                      Questions: {(script.qualification_questions || []).length} | 
                      Objections: {Object.keys(script.objection_responses || {}).length}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => openEdit(script)} className="w-full">
                    <Edit className="h-3.5 w-3.5 mr-1" /> Edit Script
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Script — {editScript?.name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Script Name</Label>
                <Input value={formName} onChange={(e) => setFormName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Greeting</Label>
                <Textarea value={formGreeting} onChange={(e) => setFormGreeting(e.target.value)} rows={2} />
              </div>
              <div className="space-y-2">
                <Label>System Prompt (AI Instructions)</Label>
                <Textarea value={formPrompt} onChange={(e) => setFormPrompt(e.target.value)} rows={4} />
              </div>
              <div className="space-y-2">
                <Label>Qualification Questions (one per line)</Label>
                <Textarea value={formQuestions} onChange={(e) => setFormQuestions(e.target.value)} rows={4} placeholder="What is your budget range?&#10;What is your timeline?" />
              </div>
              <div className="space-y-2">
                <Label>Objection Responses (key: response, one per line)</Label>
                <Textarea value={formObjections} onChange={(e) => setFormObjections(e.target.value)} rows={4} placeholder="price: I understand budget is important...&#10;competitor: Here's what makes us different..." />
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={formActive} onCheckedChange={setFormActive} />
                <Label>Active</Label>
              </div>
              <Button onClick={handleSave} className="w-full">Save Script</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default ScriptManager;
