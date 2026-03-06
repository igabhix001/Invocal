import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Mail, Lock, User, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import logoDark from "@/assets/logo-dark.png";
import { getCachedBranding } from "@/hooks/useBranding";

interface AuthBranding {
  brand_name: string | null;
  accent_color: string | null;
  logo_url: string | null;
  support_email: string | null;
  login_bg_color?: string | null;
}

const passwordSchema = z
  .string()
  .min(8, "At least 8 characters")
  .regex(/[A-Z]/, "At least 1 uppercase letter")
  .regex(/[0-9]/, "At least 1 number")
  .regex(/[^A-Za-z0-9]/, "At least 1 special character");

function hexToHsl(hex: string): string | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return null;
  let r = parseInt(result[1], 16) / 255;
  let g = parseInt(result[2], 16) / 255;
  let b = parseInt(result[3], 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

const Auth = () => {
  const [searchParams] = useSearchParams();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [signupSuccess, setSignupSuccess] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<string[]>([]);
  const [branding, setBranding] = useState<AuthBranding | null>(null);

  // Load branding: URL param → hostname detection → localStorage fallback
  useEffect(() => {
    const accountId = searchParams.get("account");
    const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
    const baseUrl = `https://${projectId}.supabase.co/functions/v1/get-branding`;

    if (accountId) {
      // Fetch branding by account ID
      fetch(`${baseUrl}?account_id=${accountId}`)
        .then((r) => r.json())
        .then((data) => { if (data && !data.error) setBranding(data); })
        .catch(() => {});
    } else {
      // Try hostname-based detection for custom domains
      const hostname = window.location.hostname;
      const isDefaultDomain = hostname.endsWith(".lovable.app") || hostname === "localhost" || hostname === "127.0.0.1";

      if (!isDefaultDomain) {
        fetch(`${baseUrl}?hostname=${encodeURIComponent(hostname)}`)
          .then((r) => r.json())
          .then((data) => { if (data && !data.error) setBranding(data); })
          .catch(() => {
            // Fall back to cached branding
            applyCache();
          });
      } else {
        applyCache();
      }
    }

    function applyCache() {
      const cached = getCachedBranding();
      if (cached) {
        setBranding({
          brand_name: cached.brandName || null,
          accent_color: cached.accentColor || null,
          logo_url: cached.logoUrl || null,
          support_email: cached.supportEmail || null,
          login_bg_color: (cached as any).loginBgColor || null,
        });
      }
    }
  }, [searchParams]);

  // Inject accent color for the auth page
  useEffect(() => {
    if (branding?.accent_color) {
      const hsl = hexToHsl(branding.accent_color);
      if (hsl) {
        document.documentElement.style.setProperty("--primary", hsl);
        document.documentElement.style.setProperty("--primary-foreground", "0 0% 100%");
      }
    }
    return () => {
      document.documentElement.style.removeProperty("--primary");
      document.documentElement.style.removeProperty("--primary-foreground");
    };
  }, [branding?.accent_color]);

  const displayLogo = branding?.logo_url || logoDark;
  const displayName = branding?.brand_name || "Black Box Agent";

  // Login background color from branding or cached
  const loginBgColor = branding?.login_bg_color || (getCachedBranding() as any)?.loginBgColor || null;
  const loginBgStyle = loginBgColor ? { background: `linear-gradient(135deg, ${loginBgColor}, ${loginBgColor}dd)` } : undefined;

  const validatePassword = (val: string) => {
    const result = passwordSchema.safeParse(val);
    setPasswordErrors(result.success ? [] : result.error.issues.map((i) => i.message));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Welcome back!");
      } else {
        const result = passwordSchema.safeParse(password);
        if (!result.success) {
          toast.error("Password doesn't meet requirements");
          setLoading(false);
          return;
        }
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        setSignupSuccess(true);
      }
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  if (signupSuccess) {
    return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4" style={loginBgStyle}>
      <div className="w-full max-w-md text-center space-y-4">
          <CheckCircle2 className="h-16 w-16 text-primary mx-auto" />
          <h1 className="text-2xl font-bold font-display">Check Your Email</h1>
          <p className="text-muted-foreground">
            We've sent a verification link to <span className="font-medium text-foreground">{email}</span>.
            Click the link to verify your account and sign in.
          </p>
          <Button variant="outline" onClick={() => { setSignupSuccess(false); setIsLogin(true); }}>
            Back to Sign In
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4" style={loginBgStyle}>
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <img src={displayLogo} alt={displayName} className="h-14 mx-auto mb-4 rounded-lg" />
          <h1 className="text-4xl font-bold font-display text-gradient mb-2">
            {displayName}
          </h1>
          <p className="text-muted-foreground">
            {isLogin ? "Sign in to your account" : "Create your account"}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 bg-card p-8 rounded-xl border border-border">
          {!isLogin && (
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="pl-10"
              />
            </div>
          )}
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
          <div className="space-y-2">
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (!isLogin) validatePassword(e.target.value);
                }}
                required
                minLength={isLogin ? 6 : 8}
                className="pl-10"
              />
            </div>
            {!isLogin && password.length > 0 && passwordErrors.length > 0 && (
              <ul className="text-xs space-y-0.5 pl-2">
                {passwordErrors.map((err) => (
                  <li key={err} className="text-destructive">• {err}</li>
                ))}
              </ul>
            )}
          </div>
          <Button variant="cta" className="w-full h-12 rounded-xl" disabled={loading || (!isLogin && passwordErrors.length > 0 && password.length > 0)}>
            {loading ? "Loading..." : isLogin ? "Sign In" : "Create Account"}
          </Button>
        </form>

        {isLogin && (
          <p className="text-center text-sm text-muted-foreground mt-4">
            <Link to="/forgot-password" className="text-primary font-medium hover:underline">
              Forgot password?
            </Link>
          </p>
        )}

        <p className="text-center text-sm text-muted-foreground mt-3">
          {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
          <button
            onClick={() => { setIsLogin(!isLogin); setPasswordErrors([]); }}
            className="text-primary font-medium hover:underline"
          >
            {isLogin ? "Sign up" : "Sign in"}
          </button>
        </p>
      </div>
    </div>
  );
};

export default Auth;
