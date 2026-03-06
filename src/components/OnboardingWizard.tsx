import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckCircle, Upload, Bot, Rocket } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useBranding } from "@/hooks/useBranding";

const makeSteps = (brandName: string) => [
  { title: `Welcome to ${brandName}`, icon: Rocket, description: "Let's get you set up in just a few steps." },
  { title: "Connect Your AI Agent", icon: Bot, description: "Enter your Retell API key to start making AI-powered calls." },
  { title: "Import Contacts", icon: Upload, description: "Upload a CSV or add contacts manually to get started." },
  { title: "You're All Set!", icon: CheckCircle, description: "Your workspace is ready. Start making calls and closing deals." },
];

const OnboardingWizard = () => {
  const { user } = useAuth();
  const { brandName } = useBranding();
  const steps = makeSteps(brandName);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!user || checked) return;
    setChecked(true);
    supabase
      .from("profiles")
      .select("onboarding_completed")
      .eq("id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data && !(data as any).onboarding_completed) {
          setOpen(true);
        }
      });
  }, [user, checked]);

  const finish = async () => {
    if (user) {
      await supabase.from("profiles").update({ onboarding_completed: true } as any).eq("id", user.id);
    }
    setOpen(false);
  };

  const StepIcon = steps[step].icon;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) finish(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <StepIcon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <DialogTitle className="text-lg">{steps[step].title}</DialogTitle>
              <DialogDescription>{steps[step].description}</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {step === 1 && (
          <div className="space-y-3 py-2">
            <Label>Retell API Key (optional)</Label>
            <Input placeholder="key_..." className="font-mono text-sm" />
            <p className="text-xs text-muted-foreground">You can add this later in Settings → Integrations.</p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              Head to the Contacts page to import a CSV or add contacts manually. You can skip this for now.
            </p>
          </div>
        )}

        {/* Progress dots */}
        <div className="flex justify-center gap-1.5 py-2">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all ${i === step ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30"}`}
            />
          ))}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          {step > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          )}
          {step < steps.length - 1 ? (
            <Button size="sm" onClick={() => setStep(step + 1)}>
              {step === 0 ? "Get Started" : "Next"}
            </Button>
          ) : (
            <Button size="sm" onClick={finish}>
              Go to Dashboard
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default OnboardingWizard;
