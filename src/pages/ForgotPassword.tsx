import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Mail, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import logoDark from "@/assets/logo-dark.png";
import { getCachedBranding } from "@/hooks/useBranding";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const cached = getCachedBranding();
  const displayLogo = cached?.logoUrl || logoDark;
  const displayName = cached?.brandName || "Black Box Agent";
  const loginBgColor = (cached as any)?.loginBgColor || null;
  const loginBgStyle = loginBgColor ? { background: `linear-gradient(135deg, ${loginBgColor}, ${loginBgColor}dd)` } : undefined;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setSent(true);
      toast.success("Check your email for a reset link!");
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4" style={loginBgStyle}>
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img src={displayLogo} alt={displayName} className="h-14 mx-auto mb-4 rounded-lg" />
          <h1 className="text-3xl font-bold font-display mb-2">Reset Password</h1>
          <p className="text-muted-foreground">
            Enter your email and we'll send you a reset link
          </p>
        </div>

        {sent ? (
          <div className="bg-card p-8 rounded-xl border border-border text-center">
            <Mail className="h-12 w-12 text-primary mx-auto mb-4" />
            <p className="text-foreground font-medium mb-2">Email sent!</p>
            <p className="text-sm text-muted-foreground mb-6">
              Check your inbox for a password reset link.
            </p>
            <Link to="/auth">
              <Button variant="outline" className="gap-2">
                <ArrowLeft className="h-4 w-4" /> Back to login
              </Button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 bg-card p-8 rounded-xl border border-border">
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="email"
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="pl-10"
              />
            </div>
            <Button variant="cta" className="w-full h-12 rounded-xl" disabled={loading}>
              {loading ? "Sending..." : "Send Reset Link"}
            </Button>
          </form>
        )}

        <p className="text-center text-sm text-muted-foreground mt-6">
          <Link to="/auth" className="text-primary font-medium hover:underline">
            ← Back to login
          </Link>
        </p>
      </div>
    </div>
  );
};

export default ForgotPassword;
