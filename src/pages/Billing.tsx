import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CreditCard, Download, Check, ShieldCheck, ExternalLink, Key, Zap } from "lucide-react";
import { useSubAccount } from "@/hooks/useSubAccount";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useState } from "react";

const platformPlans = [
  {
    id: "agency_starter",
    name: "Agency Starter Platform",
    price: "$499",
    period: "/month",
    description: "For agencies managing up to 5 client sub-accounts with internal team members.",
    subAccountLimit: 5,
    features: [
      "Up to 5 Client Sub-Accounts / Workspaces",
      "Full Custom Branding (Subdomain & Custom Domain)",
      "Agency Retell API Key Integration",
      "Multi-Tenant Lead & Call Data Isolation",
      "Standard Workflows & Triggers",
      "Email & Webhook Integrations",
    ],
  },
  {
    id: "agency_growth",
    name: "Agency Growth Platform",
    price: "$1,299",
    period: "/month",
    current: true,
    description: "For growing agencies managing up to 25 client sub-accounts & campaigns.",
    subAccountLimit: 25,
    features: [
      "Up to 25 Client Sub-Accounts / Workspaces",
      "Full Custom Branding (Subdomain & Custom Domain)",
      "Agency Retell API Key Integration",
      "Advanced Multi-Tenant Isolation & RLS Security",
      "Multi-Step Workflows & Retry Queues",
      "Conversation Intelligence & Sentiment Reports",
      "Priority Agency Support",
    ],
  },
  {
    id: "agency_enterprise",
    name: "Enterprise Agency Platform",
    price: "$2,999",
    period: "/month",
    description: "Unlimited client sub-accounts and dedicated team infrastructure.",
    subAccountLimit: "Unlimited",
    features: [
      "Unlimited Client Sub-Accounts / Workspaces",
      "Dedicated Custom Infrastructure",
      "Encrypted Agency Retell Key Management",
      "Custom SLA & High-Concurrency Dialing",
      "Dedicated Account Manager",
      "Audit Trail & Compliance Export",
    ],
  },
];

const Billing = () => {
  const { agency, subAccounts } = useSubAccount();
  const [loadingCheckout, setLoadingCheckout] = useState<string | null>(null);
  const [loadingPortal, setLoadingPortal] = useState(false);

  const subscriptionStatus = agency?.stripe_subscription_status || "not_configured";

  const handleCheckout = async (planId: string) => {
    if (!agency) {
      toast.error("Select or create an agency first before subscribing.");
      return;
    }
    setLoadingCheckout(planId);
    try {
      const { data, error } = await supabase.functions.invoke("create-stripe-checkout", {
        body: {
          plan_id: planId,
          agency_id: agency.id,
          return_url: window.location.origin,
        },
      });

      if (error || data?.error) {
        throw new Error(data?.error || error?.message || "Checkout unavailable");
      }

      if (data?.url) {
        window.location.href = data.url;
      } else {
        throw new Error("Stripe Checkout did not return a session URL.");
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to start Stripe checkout.");
    } finally {
      setLoadingCheckout(null);
    }
  };

  const handleOpenPortal = async () => {
    if (!agency) {
      toast.error("No active agency selected for billing portal.");
      return;
    }
    setLoadingPortal(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-stripe-checkout", {
        body: {
          action: "portal",
          agency_id: agency.id,
          return_url: window.location.origin,
        },
      });
      if (error || data?.error) {
        throw new Error(data?.error || error?.message || "Portal unavailable");
      }
      if (data?.url) {
        window.location.href = data.url;
      }
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to open Stripe billing portal.");
    } finally {
      setLoadingPortal(false);
    }
  };

  return (
    <DashboardLayout title="Platform Billing & Subscriptions" subtitle="Agency platform access fee and subscription status">
      <div className="flex-1 overflow-auto p-4 sm:p-6 space-y-6">

        {/* Retell Billing Separation Banner */}
        <div className="p-4 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" />
          <div className="text-xs space-y-1">
            <p className="font-semibold text-sm text-foreground">Strict Billing Separation Notice</p>
            <p className="text-muted-foreground">
              Our platform invoices the agency strictly for <strong>Platform Access & Maintenance</strong>.
              All voice calling costs are billed directly by <strong>Retell AI</strong> using your agency's encrypted Retell API key. Our platform never invoices, meters, or top-ups your Retell balance.
            </p>
          </div>
        </div>

        {/* Current Subscription Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center justify-between">
              <span className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-primary" />
                Current Platform Access Subscription
              </span>
              <Badge variant={subscriptionStatus === "active" ? "default" : "secondary"} className={subscriptionStatus === "active" ? "bg-emerald-500 text-white" : ""}>
                {subscriptionStatus === "active" ? "Active" : "Pending Setup"}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <p className="text-2xl font-bold font-display">{agency?.name || "Reseller Agency"}</p>
                <p className="text-xs text-muted-foreground">Agency Platform Access · {subAccounts.length} Sub-Account{subAccounts.length === 1 ? "" : "s"} Active</p>
              </div>
              <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={handleOpenPortal} disabled={loadingPortal || !agency}>
                <ExternalLink className="h-3.5 w-3.5" /> {loadingPortal ? "Opening..." : "Manage Stripe Subscription"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Platform Subscription Tiers */}
        <div className="space-y-3">
          <h3 className="text-base font-bold font-display">Agency Platform Access Tiers</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {platformPlans.map((plan) => (
              <Card key={plan.id} className={`flex flex-col justify-between ${plan.current ? "border-primary shadow-sm relative" : ""}`}>
                {plan.current && (
                  <Badge className="absolute -top-2.5 right-4 bg-primary text-primary-foreground text-[10px]">
                    Current Active Plan
                  </Badge>
                )}
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">{plan.name}</CardTitle>
                  <CardDescription className="text-xs">{plan.description}</CardDescription>
                  <div className="pt-2 flex items-baseline gap-1">
                    <span className="text-3xl font-extrabold font-display">{plan.price}</span>
                    <span className="text-xs text-muted-foreground">{plan.period}</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 flex-1 flex flex-col justify-between text-xs">
                  <ul className="space-y-2 text-muted-foreground">
                    {plan.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <Button
                    variant={plan.current ? "outline" : "default"}
                    size="sm"
                    className="w-full mt-4"
                    onClick={() => handleCheckout(plan.id)}
                    disabled={loadingCheckout === plan.id}
                  >
                    {plan.current ? "Current Plan" : `Upgrade to ${plan.name}`}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

      </div>
    </DashboardLayout>
  );
};

export default Billing;
