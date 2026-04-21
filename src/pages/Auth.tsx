import { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Mail, Lock, User, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { getCachedBranding } from "@/hooks/useBranding";
import { useAuth } from "@/hooks/useAuth";
import { invokeOrganizationManagement, type OrganizationInviteDetails } from "@/lib/organizationManagement";

interface AuthBranding {
  brand_name: string | null;
  accent_color: string | null;
  support_email: string | null;
  login_bg_color?: string | null;
}

const passwordSchema = z
  .string()
  .min(8, "At least 8 characters")
  .regex(/[A-Z]/, "At least 1 uppercase letter")
  .regex(/[0-9]/, "At least 1 number")
  .regex(/[^A-Za-z0-9]/, "At least 1 special character");

function hexToHsl(hex?: string | null): string | null {
  if (!hex) return null;
  const m = hex.replace('#','');
  if (!/^[0-9a-fA-F]{6}$/.test(m)) return null;
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return null;
  const r = parseInt(result[1], 16) / 255;
  const g = parseInt(result[2], 16) / 255;
  const b = parseInt(result[3], 16) / 255;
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

function getEmailRedirectTo() {
  const configuredRedirect = import.meta.env.VITE_AUTH_REDIRECT_URL || import.meta.env.VITE_SITE_URL;
  if (configuredRedirect) {
    return configuredRedirect;
  }

  if (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost") {
    return undefined;
  }

  return window.location.origin;
}

const Auth = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  const [signupSuccess, setSignupSuccess] = useState(false);
  const [passwordErrors, setPasswordErrors] = useState<string[]>([]);
  const [branding, setBranding] = useState<AuthBranding | null>(null);
  const [invite, setInvite] = useState<OrganizationInviteDetails | null>(null);
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteAccepted, setInviteAccepted] = useState(false);

  const inviteToken = searchParams.get("invite") || "";
  
  // Signup is only allowed with a valid invite token
  const canSignup = !!inviteToken && !!invite && !invite.accepted_at;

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
          support_email: cached.supportEmail || null,
          login_bg_color: (cached as any).loginBgColor || null,
        });
      }
    }
  }, [searchParams]);

  useEffect(() => {
    if (!inviteToken) {
      setInvite(null);
      return;
    }

    let ignore = false;

    const loadInvite = async () => {
      setInviteLoading(true);
      try {
        const data = await invokeOrganizationManagement<{ invite: OrganizationInviteDetails }>({
          action: "get_invite",
          token: inviteToken,
        });

        if (!ignore) {
          setInvite(data.invite);
          if (data.invite?.email) {
            setEmail(data.invite.email);
          }
        }
      } catch (error: any) {
        if (!ignore) {
          toast.error(error.message || "Failed to load invite");
        }
      } finally {
        if (!ignore) {
          setInviteLoading(false);
        }
      }
    };

    void loadInvite();

    return () => {
      ignore = true;
    };
  }, [inviteToken]);

  useEffect(() => {
    if (!user || !inviteToken || inviteAccepted) {
      return;
    }

    const acceptInvite = async () => {
      try {
        const data = await invokeOrganizationManagement<{ accepted: boolean; organization: { name: string } | null }>({
          action: "accept_invite",
          token: inviteToken,
        });

        setInviteAccepted(true);
        toast.success(`Joined ${data.organization?.name || "organization"}`);
        navigate("/settings", { replace: true });
      } catch (error: any) {
        toast.error(error.message || "Failed to accept invite");
      }
    };

    void acceptInvite();
  }, [user, inviteToken, inviteAccepted, navigate]);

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

  const displayName = branding?.brand_name || "INVOCAL";

  // Login background color from branding or cached
  const loginBgColor = branding?.login_bg_color || (getCachedBranding() as any)?.loginBgColor || null;
  const loginBgStyle = loginBgColor ? { background: `linear-gradient(135deg, ${loginBgColor}, ${loginBgColor}dd)` } : undefined;

  const validatePassword = (val: string) => {
    const result = passwordSchema.safeParse(val);
    setPasswordErrors(result.success ? [] : result.error.issues.map((i) => i.message));
  };

  const acceptInviteAfterLogin = async () => {
    if (!inviteToken) {
      return;
    }

    const data = await invokeOrganizationManagement<{ accepted: boolean; organization: { name: string } | null }>({
      action: "accept_invite",
      token: inviteToken,
    });

    setInviteAccepted(true);
    toast.success(`Joined ${data.organization?.name || "organization"}`);
    navigate("/settings", { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (inviteToken) {
          await acceptInviteAfterLogin();
        }
        toast.success("Welcome back!");
      } else {
        // Signup requires a valid invite token
        if (!canSignup) {
          toast.error("Signup requires a valid invitation. Contact your administrator.");
          setLoading(false);
          return;
        }
        
        // Email must match the invite
        if (invite && email.toLowerCase() !== invite.email.toLowerCase()) {
          toast.error("Email must match the invitation email");
          setLoading(false);
          return;
        }
        
        const result = passwordSchema.safeParse(password);
        if (!result.success) {
          toast.error("Password doesn't meet requirements");
          setLoading(false);
          return;
        }
        const emailRedirectTo = getEmailRedirectTo();
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName },
            ...(emailRedirectTo ? { emailRedirectTo } : {}),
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
          {invite && (
            <div className="mb-4 rounded-xl border border-primary/20 bg-primary/5 p-4 text-left">
              <p className="text-sm font-medium text-foreground">
                You&rsquo;ve been invited to join {invite.organization?.name || "an organization"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Continue with <span className="font-medium text-foreground">{invite.email}</span> to access this workspace.
              </p>
            </div>
          )}
          {inviteLoading && (
            <p className="mb-4 text-sm text-muted-foreground">Loading invite details...</p>
          )}
  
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

        {/* Only show signup option if user has valid invite */}
        {isLogin && canSignup && (
          <p className="text-center text-sm text-muted-foreground mt-3">
            Don't have an account?{" "}
            <button
              onClick={() => { setIsLogin(false); setPasswordErrors([]); }}
              className="text-primary font-medium hover:underline"
            >
              Sign up
            </button>
          </p>
        )}
        
        {/* Show login link when on signup form */}
        {!isLogin && (
          <p className="text-center text-sm text-muted-foreground mt-3">
            Already have an account?{" "}
            <button
              onClick={() => { setIsLogin(true); setPasswordErrors([]); }}
              className="text-primary font-medium hover:underline"
            >
              Sign in
            </button>
          </p>
        )}
        
        {/* Show message for users without invite trying to access */}
        {isLogin && !inviteToken && (
          <p className="text-center text-xs text-muted-foreground mt-6 px-4">
            This platform is invite-only. Contact your administrator if you need access.
          </p>
        )}
      </div>
    </div>
  );
};

export default Auth;
