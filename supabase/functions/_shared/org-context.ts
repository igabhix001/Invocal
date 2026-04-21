import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

/**
 * Organization context for multi-tenant Edge Functions
 */
export interface OrgContext {
  orgId: string;
  userId: string;
  userRole: string;
  apiKeys: {
    retell_api_key?: string;
    retell_agent_id?: string;
    twilio_account_sid?: string;
    twilio_auth_token?: string;
    twilio_phone_number?: string;
    resend_api_key?: string;
    openai_api_key?: string;
    google_client_id?: string;
    google_client_secret?: string;
  };
  settings: Record<string, any>;
  limits: {
    maxUsers: number;
    maxLeads: number;
    maxCallsPerMonth: number;
    maxSmsPerMonth: number;
    currentMonthCalls: number;
    currentMonthSms: number;
  };
  subscriptionTier: string;
  subscriptionStatus: string;
}

/**
 * Get organization context from request
 * Returns null if user is not authenticated or not part of any org
 */
export async function getOrgContext(req: Request): Promise<OrgContext | null> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  // Get user from auth header
  const authHeader = req.headers.get("Authorization") || "";
  const token = authHeader.replace("Bearer ", "");
  
  if (!token) {
    return null;
  }

  try {
    const { data: { user }, error: userError } = await supabase.auth.getUser(token);
    if (userError || !user) {
      return null;
    }

    // Get user's organization membership
    const { data: membership, error: memberError } = await supabase
      .from("organization_members")
      .select(`
        org_id,
        role,
        organizations (
          id,
          name,
          slug,
          api_keys,
          settings,
          subscription_tier,
          subscription_status,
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
      .single();

    if (memberError || !membership) {
      // User has no organization - might be a new user
      return null;
    }

    const org = membership.organizations as any;
    
    // Merge org API keys with fallback to environment variables
    const apiKeys = {
      retell_api_key: org.api_keys?.retell_api_key || Deno.env.get("RETELL_API_KEY"),
      retell_agent_id: org.api_keys?.retell_agent_id || Deno.env.get("RETELL_AGENT_ID"),
      twilio_account_sid: org.api_keys?.twilio_account_sid || Deno.env.get("TWILIO_ACCOUNT_SID"),
      twilio_auth_token: org.api_keys?.twilio_auth_token || Deno.env.get("TWILIO_AUTH_TOKEN"),
      twilio_phone_number: org.api_keys?.twilio_phone_number || Deno.env.get("TWILIO_PHONE_NUMBER"),
      resend_api_key: org.api_keys?.resend_api_key || Deno.env.get("RESEND_API_KEY"),
      openai_api_key: org.api_keys?.openai_api_key || Deno.env.get("OPENAI_API_KEY"),
      google_client_id: org.api_keys?.google_client_id || Deno.env.get("GOOGLE_CLIENT_ID"),
      google_client_secret: org.api_keys?.google_client_secret || Deno.env.get("GOOGLE_CLIENT_SECRET"),
    };

    return {
      orgId: membership.org_id,
      userId: user.id,
      userRole: membership.role,
      apiKeys,
      settings: org.settings || {},
      limits: {
        maxUsers: org.max_users,
        maxLeads: org.max_leads,
        maxCallsPerMonth: org.max_calls_per_month,
        maxSmsPerMonth: org.max_sms_per_month,
        currentMonthCalls: org.current_month_calls,
        currentMonthSms: org.current_month_sms,
      },
      subscriptionTier: org.subscription_tier,
      subscriptionStatus: org.subscription_status,
    };
  } catch (error) {
    console.error("Error getting org context:", error);
    return null;
  }
}

/**
 * Check if organization has reached usage limit
 * Returns true if within limits (or unlimited), false if limit exceeded
 * -1 means unlimited
 */
export function checkUsageLimit(ctx: OrgContext, type: 'calls' | 'sms'): boolean {
  if (type === 'calls') {
    // -1 means unlimited
    if (ctx.limits.maxCallsPerMonth === -1) return true;
    return ctx.limits.currentMonthCalls < ctx.limits.maxCallsPerMonth;
  } else if (type === 'sms') {
    // -1 means unlimited
    if (ctx.limits.maxSmsPerMonth === -1) return true;
    return ctx.limits.currentMonthSms < ctx.limits.maxSmsPerMonth;
  }
  return true;
}

/**
 * Increment usage counter for organization
 */
export async function incrementUsage(orgId: string, type: 'calls' | 'sms', amount: number = 1): Promise<boolean> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  const { data, error } = await supabase.rpc('increment_org_usage', {
    _org_id: orgId,
    _type: type,
    _amount: amount,
  });

  return !error && data === true;
}

/**
 * Get organization by slug (for public booking pages)
 */
export async function getOrgBySlug(slug: string): Promise<{ id: string; name: string; settings: any; apiKeys: any } | null> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  const { data, error } = await supabase
    .from("organizations")
    .select("id, name, settings, api_keys")
    .eq("slug", slug)
    .single();

  if (error || !data) return null;

  return {
    id: data.id,
    name: data.name,
    settings: data.settings,
    apiKeys: data.api_keys,
  };
}
