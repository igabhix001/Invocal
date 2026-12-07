import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ALLOWED_ROLES = new Set(["super_admin", "admin", "agency_owner", "operator", "user", "moderator"]);

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // 1. Authenticate caller
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Unauthorized. Authorization header required." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const token = authHeader.slice(7).trim();
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);

    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "Invalid auth token." }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const { email, role = "operator", agency_id, sub_account_id, host_domain } = await req.json();

    if (!email || typeof email !== "string" || !email.includes("@")) {
      return new Response(
        JSON.stringify({ error: "Valid email address is required." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (!ALLOWED_ROLES.has(role)) {
      return new Response(
        JSON.stringify({ error: `Invalid invitation role: ${role}` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 2. Enforce caller RBAC & scope lock BEFORE creating invite
    const { data: roleRows } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);

    const isSuperAdmin = (roleRows || []).some((r) => r.role === "super_admin" || r.role === "admin");

    let resolvedAgencyId: string | null = agency_id || null;
    if (!resolvedAgencyId && sub_account_id) {
      const { data: sa } = await supabase
        .from("sub_accounts")
        .select("agency_id")
        .eq("id", sub_account_id)
        .maybeSingle();
      resolvedAgencyId = sa?.agency_id || null;
    }

    if (role === "super_admin" || role === "admin" || role === "agency_owner") {
      if (!isSuperAdmin) {
        return new Response(
          JSON.stringify({ error: `Forbidden: only Super Admins can issue ${role} invitations.` }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      if (role === "agency_owner" && !resolvedAgencyId) {
        return new Response(
          JSON.stringify({ error: "agency_id is required when inviting an agency_owner." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    } else {
      // operator / user / moderator invites: must be super_admin OR active owner of resolvedAgencyId
      if (!isSuperAdmin) {
        if (!resolvedAgencyId) {
          const { data: ownedAgency } = await supabase
            .from("agencies")
            .select("id")
            .eq("owner_user_id", user.id)
            .eq("status", "active")
            .maybeSingle();
          resolvedAgencyId = ownedAgency?.id || null;
        }

        if (!resolvedAgencyId) {
          return new Response(
            JSON.stringify({ error: "Forbidden: only an active agency owner can invite operators." }),
            { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
          );
        }

        const { data: agencyCheck } = await supabase
          .from("agencies")
          .select("id, owner_user_id, status, deleted_at")
          .eq("id", resolvedAgencyId)
          .maybeSingle();

        if (!agencyCheck || agencyCheck.owner_user_id !== user.id || agencyCheck.status !== "active" || agencyCheck.deleted_at) {
          return new Response(
            JSON.stringify({ error: "Forbidden: you do not own an active target agency." }),
            { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
          );
        }
      }
    }

    // 3. Verify sub_account belongs to resolvedAgencyId if provided
    if (sub_account_id) {
      const { data: sa } = await supabase
        .from("sub_accounts")
        .select("id, agency_id, status")
        .eq("id", sub_account_id)
        .maybeSingle();
      if (!sa || (resolvedAgencyId && sa.agency_id !== resolvedAgencyId)) {
        return new Response(
          JSON.stringify({ error: "Sub-account does not belong to the target agency." }),
          { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    // 4. Generate 32-byte cryptographically random raw token & SHA-256 hash
    const randomBytes = new Uint8Array(32);
    crypto.getRandomValues(randomBytes);
    const rawToken = Array.from(randomBytes).map((b) => b.toString(16).padStart(2, "0")).join("");

    const encoder = new TextEncoder();
    const hashBuffer = await crypto.subtle.digest("SHA-256", encoder.encode(rawToken));
    const tokenHash = Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, "0")).join("");

    // 5. Insert hashed invitation via DB RPC (storing ONLY tokenHash)
    const { data: inviteId, error: rpcError } = await supabase.rpc("create_secure_invitation", {
      p_email: email.trim().toLowerCase(),
      p_role: role,
      p_agency_id: resolvedAgencyId,
      p_sub_account_id: sub_account_id || null,
      p_token_hash: tokenHash,
      p_inviter_id: user.id,
    });

    if (rpcError) {
      console.error("Failed to insert secure invitation:", rpcError);
      return new Response(
        JSON.stringify({ error: rpcError.message || "Failed to create invitation record." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 6. Resolve agency white-label branding for transactional email
    let brandName = "INVOCAL";
    let primaryColor = "#2563eb";
    let supportEmail = Deno.env.get("RESEND_FROM_EMAIL") || "Invocal Platform <invites@resend.dev>";
    let inviteDomain = host_domain || req.headers.get("origin") || "http://localhost:8080";

    if (resolvedAgencyId) {
      const { data: agBrand } = await supabase
        .from("agencies")
        .select("name, primary_color, support_email, custom_domain, subdomain")
        .eq("id", resolvedAgencyId)
        .maybeSingle();
      if (agBrand) {
        brandName = agBrand.name || brandName;
        if (agBrand.primary_color && /^#[0-9a-fA-F]{6}$/.test(agBrand.primary_color)) {
          primaryColor = agBrand.primary_color;
        }
        if (agBrand.support_email) {
          supportEmail = `${brandName} <${agBrand.support_email}>`;
        }
        if (!host_domain && agBrand.custom_domain) {
          inviteDomain = `https://${agBrand.custom_domain}`;
        }
      }
    }

    const inviteUrl = `${inviteDomain}/accept-invite?token=${rawToken}`;

    // 7. Dispatch transactional email via Resend if configured
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    let emailSent = false;

    if (resendApiKey) {
      try {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: supportEmail,
            to: [email.trim().toLowerCase()],
            subject: `You have been invited to join ${brandName} (${role === "agency_owner" ? "Agency Owner" : "Workspace"})`,
            html: `
              <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
                <h2 style="color: #0f172a;">You've Been Invited to ${brandName}</h2>
                <p style="color: #475569; font-size: 14px;">
                  You have been invited to join <strong>${brandName}</strong> as a <strong>${role}</strong>.
                </p>
                <div style="margin: 24px 0;">
                  <a href="${inviteUrl}" style="background-color: ${primaryColor}; color: #ffffff; padding: 12px 24px; font-weight: 600; text-decoration: none; border-radius: 6px; display: inline-block;">
                    Accept Invitation &amp; Set Password
                  </a>
                </div>
                <p style="color: #64748b; font-size: 12px;">
                  This single-use link expires in 72 hours and is locked to your invited email and scope. If you did not expect this invitation, you can safely ignore this email.
                </p>
              </div>
            `,
          }),
        });
        emailSent = res.ok;
      } catch (emailErr) {
        console.error("Failed to dispatch Resend email:", emailErr);
      }
    }

    // NEVER return rawToken in response JSON
    return new Response(
      JSON.stringify({
        success: true,
        invite_id: inviteId,
        email: email.trim().toLowerCase(),
        expires_at: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString(),
        email_sent: emailSent,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal server error";
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
