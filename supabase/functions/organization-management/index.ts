import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { errorResponse, handleCors, jsonResponse } from "../_shared/cors.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const PLAN_LIMITS: Record<string, { max_users: number; max_leads: number; max_calls_per_month: number; max_sms_per_month: number }> = {
  trial: { max_users: 3, max_leads: 1000, max_calls_per_month: -1, max_sms_per_month: -1 },
  starter: { max_users: 5, max_leads: 5000, max_calls_per_month: -1, max_sms_per_month: -1 },
  growth: { max_users: 15, max_leads: 25000, max_calls_per_month: -1, max_sms_per_month: -1 },
  business: { max_users: 50, max_leads: 100000, max_calls_per_month: -1, max_sms_per_month: -1 },
  enterprise: { max_users: -1, max_leads: -1, max_calls_per_month: -1, max_sms_per_month: -1 },
};

const ALLOWED_API_KEY_FIELDS = [
  "retell_api_key",
  "retell_agent_id",
  "retell_from_number",
  "retell_inbound_agent_id",
  "twilio_account_sid",
  "twilio_auth_token",
  "twilio_phone_number",
  "resend_api_key",
  "openai_api_key",
  "google_client_id",
  "google_client_secret",
] as const;

const ORG_MANAGER_ROLES = new Set(["owner", "admin"]);

function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

function buildSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function buildApiKeyStatus(apiKeys: Record<string, unknown> | null | undefined) {
  return ALLOWED_API_KEY_FIELDS.reduce<Record<string, boolean>>((acc, field) => {
    const value = apiKeys?.[field];
    acc[field] = typeof value === "string" && value.trim().length > 0;
    return acc;
  }, {});
}

function buildWebhookUrl(orgId: string) {
  return `${SUPABASE_URL}/functions/v1/org-retell-webhook/${orgId}`;
}

function serializeOrganization(org: Record<string, any> | null | undefined) {
  if (!org) return null;

  return {
    id: org.id,
    name: org.name,
    slug: org.slug,
    logo_url: org.logo_url,
    primary_color: org.primary_color,
    secondary_color: org.secondary_color,
    settings: org.settings || {},
    subscription_tier: org.subscription_tier,
    max_users: org.max_users,
    max_leads: org.max_leads,
    max_calls_per_month: org.max_calls_per_month,
    max_sms_per_month: org.max_sms_per_month,
    current_month_calls: org.current_month_calls,
    current_month_sms: org.current_month_sms,
    webhook_url: buildWebhookUrl(org.id),
  };
}

async function getActor(req: Request) {
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace("Bearer ", "").trim();

  if (!token) {
    return { supabase, user: null, isPlatformAdmin: false, membership: null };
  }

  const { data: authData, error: authError } = await supabase.auth.getUser(token);
  if (authError || !authData.user) {
    return { supabase, user: null, isPlatformAdmin: false, membership: null };
  }

  const user = authData.user;

  const [{ data: platformAdmin }, { data: membership }] = await Promise.all([
    supabase.from("platform_admins").select("id").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("organization_members")
      .select(`
        org_id,
        role,
        organizations (
          id,
          name,
          slug,
          logo_url,
          primary_color,
          secondary_color,
          settings,
          api_keys,
          subscription_tier,
          max_users,
          max_leads,
          max_calls_per_month,
          max_sms_per_month,
          current_month_calls,
          current_month_sms
        )
      `)
      .eq("user_id", user.id)
      .eq("is_active", true)
      .order("joined_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);

  return {
    supabase,
    user,
    isPlatformAdmin: !!platformAdmin,
    membership: membership || null,
  };
}

function ensureAuthenticated(actor: Awaited<ReturnType<typeof getActor>>, req: Request) {
  if (!actor.user) {
    return errorResponse("Unauthorized", 401, req);
  }
  return null;
}

function ensurePlatformAdmin(actor: Awaited<ReturnType<typeof getActor>>, req: Request) {
  if (!actor.user || !actor.isPlatformAdmin) {
    return errorResponse("Forbidden", 403, req);
  }
  return null;
}

function ensureOrgManager(actor: Awaited<ReturnType<typeof getActor>>, req: Request) {
  if (!actor.user || !actor.membership || !ORG_MANAGER_ROLES.has(actor.membership.role)) {
    return errorResponse("Forbidden", 403, req);
  }
  return null;
}

async function getInviteByToken(supabase: ReturnType<typeof createClient>, token: string) {
  const { data, error } = await supabase
    .from("organization_invites")
    .select(`
      id,
      org_id,
      email,
      role,
      token,
      invited_by,
      expires_at,
      accepted_at,
      created_at,
      organizations (
        id,
        name,
        slug
      )
    `)
    .eq("token", token)
    .maybeSingle();

  if (error) {
    throw error;
  }

  return data as any;
}

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) {
    return cors;
  }

  try {
    const body = await req.json().catch(() => ({}));
    const action = typeof body?.action === "string" ? body.action : "";
    const actor = await getActor(req);

    if (action === "get_invite") {
      const token = typeof body?.token === "string" ? body.token.trim() : "";
      if (!token) {
        return errorResponse("Invite token is required", 400, req);
      }

      const invite = await getInviteByToken(actor.supabase, token);
      if (!invite) {
        return errorResponse("Invite not found", 404, req);
      }

      return jsonResponse({
        invite: {
          email: invite.email,
          role: invite.role,
          expires_at: invite.expires_at,
          accepted_at: invite.accepted_at,
          organization: invite.organizations,
        },
      }, 200, req);
    }

    const authError = ensureAuthenticated(actor, req);
    if (authError) {
      return authError;
    }

    if (action === "get_settings") {
      if (!actor.membership) {
        return jsonResponse({
          organization: null,
          membership: null,
          platform_only: actor.isPlatformAdmin,
          api_key_status: {},
        }, 200, req);
      }

      const org = actor.membership.organizations as Record<string, any>;

      return jsonResponse({
        organization: serializeOrganization(org),
        membership: {
          org_id: actor.membership.org_id,
          role: actor.membership.role,
        },
        platform_only: false,
        api_key_status: buildApiKeyStatus(org.api_keys),
      }, 200, req);
    }

    if (action === "update_general") {
      const orgError = ensureOrgManager(actor, req);
      if (orgError) {
        return orgError;
      }

      const name = typeof body?.name === "string" ? body.name.trim() : "";
      const logoUrl = typeof body?.logo_url === "string" ? body.logo_url.trim() : "";
      const primaryColor = typeof body?.primary_color === "string" ? body.primary_color.trim() : "";
      const secondaryColor = typeof body?.secondary_color === "string" ? body.secondary_color.trim() : "";

      if (!name) {
        return errorResponse("Organization name is required", 400, req);
      }

      const { data: updated, error } = await actor.supabase
        .from("organizations")
        .update({
          name,
          logo_url: logoUrl || null,
          primary_color: primaryColor || "#3B82F6",
          secondary_color: secondaryColor || "#1E40AF",
        })
        .eq("id", actor.membership!.org_id)
        .select(`
          id,
          name,
          slug,
          logo_url,
          primary_color,
          secondary_color,
          settings,
          api_keys,
          subscription_tier,
          max_users,
          max_leads,
          max_calls_per_month,
          max_sms_per_month,
          current_month_calls,
          current_month_sms
        `)
        .single();

      if (error) {
        return errorResponse(error.message, 400, req);
      }

      return jsonResponse({
        organization: serializeOrganization(updated as any),
        api_key_status: buildApiKeyStatus((updated as any)?.api_keys),
      }, 200, req);
    }

    if (action === "update_api_keys") {
      const orgError = ensureOrgManager(actor, req);
      if (orgError) {
        return orgError;
      }

      const incomingKeys = typeof body?.api_keys === "object" && body.api_keys ? body.api_keys : {};
      const clearKeys = Array.isArray(body?.clear_keys) ? body.clear_keys : [];

      const { data: currentOrg, error: currentOrgError } = await actor.supabase
        .from("organizations")
        .select("api_keys")
        .eq("id", actor.membership!.org_id)
        .single();

      if (currentOrgError) {
        return errorResponse(currentOrgError.message, 400, req);
      }

      const mergedKeys = { ...((currentOrg as any)?.api_keys || {}) } as Record<string, string>;

      for (const field of ALLOWED_API_KEY_FIELDS) {
        const nextValue = incomingKeys[field];
        if (typeof nextValue === "string" && nextValue.trim()) {
          mergedKeys[field] = nextValue.trim();
        }
      }

      for (const field of clearKeys) {
        if (ALLOWED_API_KEY_FIELDS.includes(field)) {
          delete mergedKeys[field as typeof ALLOWED_API_KEY_FIELDS[number]];
        }
      }

      const { error } = await actor.supabase
        .from("organizations")
        .update({ api_keys: mergedKeys })
        .eq("id", actor.membership!.org_id);

      if (error) {
        return errorResponse(error.message, 400, req);
      }

      return jsonResponse({
        api_key_status: buildApiKeyStatus(mergedKeys),
      }, 200, req);
    }

    if (action === "create_org") {
      const platformError = ensurePlatformAdmin(actor, req);
      if (platformError) {
        return platformError;
      }

      const name = typeof body?.name === "string" ? body.name.trim() : "";
      const ownerEmail = typeof body?.owner_email === "string" ? normalizeEmail(body.owner_email) : "";
      const plan = typeof body?.plan === "string" && PLAN_LIMITS[body.plan] ? body.plan : "trial";
      const origin = typeof body?.origin === "string" && body.origin.trim() ? body.origin.trim() : req.headers.get("Origin") || "";

      if (!name) {
        return errorResponse("Organization name is required", 400, req);
      }

      if (!ownerEmail) {
        return errorResponse("Owner email is required", 400, req);
      }

      const slug = `${buildSlug(name) || "organization"}-${Date.now()}`;
      const limits = PLAN_LIMITS[plan];

      const { data: organization, error: orgError } = await actor.supabase
        .from("organizations")
        .insert({
          name,
          slug,
          subscription_tier: plan,
          ...limits,
        })
        .select("id, name, slug, subscription_tier")
        .single();

      if (orgError) {
        return errorResponse(orgError.message, 400, req);
      }

      const { data: invite, error: inviteError } = await actor.supabase
        .from("organization_invites")
        .insert({
          org_id: (organization as any).id,
          email: ownerEmail,
          role: "owner",
          invited_by: actor.user!.id,
        })
        .select("id, token, email, role, expires_at")
        .single();

      if (inviteError) {
        await actor.supabase.from("organizations").delete().eq("id", (organization as any).id);
        return errorResponse(inviteError.message, 400, req);
      }

      await actor.supabase.from("platform_audit_log").insert({
        admin_user_id: actor.user!.id,
        action: "create_organization",
        target_type: "organization",
        target_id: (organization as any).id,
        details: {
          name,
          owner_email: ownerEmail,
          plan,
          invite_id: (invite as any).id,
        },
      });

      const inviteUrl = origin ? `${origin.replace(/\/$/, "")}/auth?invite=${(invite as any).token}` : null;

      return jsonResponse({
        organization,
        invite: {
          id: (invite as any).id,
          email: (invite as any).email,
          role: (invite as any).role,
          token: (invite as any).token,
          expires_at: (invite as any).expires_at,
          invite_url: inviteUrl,
        },
      }, 200, req);
    }

    if (action === "accept_invite") {
      const token = typeof body?.token === "string" ? body.token.trim() : "";
      if (!token) {
        return errorResponse("Invite token is required", 400, req);
      }

      const invite = await getInviteByToken(actor.supabase, token);
      if (!invite) {
        return errorResponse("Invite not found", 404, req);
      }

      if (new Date(invite.expires_at).getTime() < Date.now()) {
        return errorResponse("Invite has expired", 410, req);
      }

      if (normalizeEmail(invite.email) !== normalizeEmail(actor.user!.email || "")) {
        return errorResponse("Invite email does not match the signed-in account", 403, req);
      }

      const membershipRole = typeof invite.role === "string" && invite.role ? invite.role : "member";

      const { error: membershipError } = await actor.supabase
        .from("organization_members")
        .upsert({
          org_id: invite.org_id,
          user_id: actor.user!.id,
          role: membershipRole,
          invited_by: invite.invited_by,
          invited_at: invite.created_at,
          joined_at: new Date().toISOString(),
          is_active: true,
        }, { onConflict: "org_id,user_id" });

      if (membershipError) {
        return errorResponse(membershipError.message, 400, req);
      }

      if (!invite.accepted_at) {
        await actor.supabase
          .from("organization_invites")
          .update({ accepted_at: new Date().toISOString() })
          .eq("id", invite.id);
      }

      return jsonResponse({
        accepted: true,
        organization: invite.organizations,
        role: membershipRole,
      }, 200, req);
    }

    return errorResponse("Unknown action", 400, req);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal server error";
    return errorResponse(message, 500, req);
  }
});
