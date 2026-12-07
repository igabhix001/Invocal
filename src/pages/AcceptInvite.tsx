import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useSubAccount } from "@/hooks/useSubAccount";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { ShieldCheck, ArrowRight, AlertTriangle, Lock, CheckCircle2 } from "lucide-react";

async function computeSha256(str: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(str);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

const AcceptInvite = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshSubAccounts } = useSubAccount();
  const rawToken = searchParams.get("token") || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [awaitingEmailConfirm, setAwaitingEmailConfirm] = useState(false);

  useEffect(() => {
    if (!rawToken) {
      setTokenError("Missing invitation token. Please check your email invitation link.");
    }
  }, [rawToken]);

  const handleRedeemInvite = async (userId: string) => {
    try {
      const tokenHash = await computeSha256(rawToken.trim());
      const { data: result, error } = await supabase.rpc("redeem_secure_invitation", {
        p_token_hash: tokenHash,
        p_user_id: userId,
      });

      if (error) throw error;

      const parsed = result as {
        success?: boolean;
        message?: string;
        role?: string;
      } | null;

      if (parsed && !parsed.success) {
        toast.error(parsed.message || "Failed to redeem invitation link.");
        setTokenError(parsed.message || "Invitation redemption failed.");
        return false;
      }

      await refreshSubAccounts();
      toast.success("Invitation accepted successfully! Welcome to your workspace.");

      if (parsed?.role === "super_admin" || parsed?.role === "admin") {
        navigate("/admin");
      } else if (parsed?.role === "agency_owner") {
        navigate("/agency");
      } else {
        navigate("/dashboard");
      }
      return true;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to redeem invitation.";
      toast.error(msg);
      return false;
    }
  };

  const handleSignUpAndAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password || password !== confirmPassword) {
      toast.error("Please fill all required fields and ensure passwords match.");
      return;
    }
    setIsSubmitting(true);

    try {
      const { data: authData, error: authErr } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          emailRedirectTo: window.location.href,
        },
      });

      if (authErr) throw authErr;

      const user = authData.user;
      if (!user) {
        toast.error("Failed to create user account.");
        return;
      }

      if (!authData.session) {
        // Email confirmation is enabled on the project; confirm first then log in on this link
        setAwaitingEmailConfirm(true);
        toast.info("Please confirm your email address, then click 'Log In & Accept Invitation' on this page.");
        return;
      }

      await handleRedeemInvite(user.id);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to set up account.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLoginAndAccept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast.error("Please enter email and password.");
      return;
    }
    setIsSubmitting(true);

    try {
      const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (authErr) throw authErr;

      const user = authData.user;
      if (!user) {
        toast.error("Authentication failed.");
        return;
      }

      await handleRedeemInvite(user.id);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary mx-auto">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold font-display">Accept Workspace Invitation</h1>
          <p className="text-xs text-muted-foreground">
            Single-use, cryptographically secure invitation link.
          </p>
        </div>

        {awaitingEmailConfirm ? (
          <Card className="border-primary/40">
            <CardContent className="p-6 text-center space-y-3">
              <CheckCircle2 className="h-8 w-8 text-primary mx-auto" />
              <h3 className="text-sm font-semibold">Confirm Your Email</h3>
              <p className="text-xs text-muted-foreground">
                We sent a confirmation link to <strong>{email}</strong>. After confirming, come back to this invite URL and sign in using the Existing Account tab to activate your role.
              </p>
              <Button variant="outline" size="sm" onClick={() => setAwaitingEmailConfirm(false)}>
                Sign In to Activate Invite
              </Button>
            </CardContent>
          </Card>
        ) : tokenError ? (
          <Card className="border-destructive/50 bg-destructive/5">
            <CardContent className="p-6 text-center space-y-3">
              <AlertTriangle className="h-8 w-8 text-destructive mx-auto" />
              <h3 className="text-sm font-semibold text-destructive">Invalid or Expired Invitation</h3>
              <p className="text-xs text-muted-foreground">{tokenError}</p>
              <Button variant="outline" size="sm" onClick={() => navigate("/auth")}>
                Return to Login
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card className="shadow-lg">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Lock className="h-4 w-4 text-primary" /> Set Up Account Credentials
              </CardTitle>
              <CardDescription className="text-xs">
                Use the exact email address that received this invite link. Your role and workspace scope are locked server-side.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="signup" className="space-y-4">
                <TabsList className="grid grid-cols-2 w-full">
                  <TabsTrigger value="signup" className="text-xs">New Account</TabsTrigger>
                  <TabsTrigger value="login" className="text-xs">Existing Account</TabsTrigger>
                </TabsList>

                <TabsContent value="signup">
                  <form onSubmit={handleSignUpAndAccept} className="space-y-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Invited Email *</Label>
                      <Input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        required
                        className="text-xs h-9"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Create Password *</Label>
                      <Input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        required
                        className="text-xs h-9"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Confirm Password *</Label>
                      <Input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••••••"
                        required
                        className="text-xs h-9"
                      />
                    </div>
                    <Button type="submit" className="w-full h-9 text-xs gap-1.5" disabled={isSubmitting}>
                      {isSubmitting ? "Setting up Account..." : "Accept Invite & Create Account"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="login">
                  <form onSubmit={handleLoginAndAccept} className="space-y-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Email *</Label>
                      <Input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@company.com"
                        required
                        className="text-xs h-9"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Password *</Label>
                      <Input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••••••"
                        required
                        className="text-xs h-9"
                      />
                    </div>
                    <Button type="submit" className="w-full h-9 text-xs gap-1.5" disabled={isSubmitting}>
                      {isSubmitting ? "Authenticating..." : "Log In & Accept Invitation"}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default AcceptInvite;
