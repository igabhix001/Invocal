import { supabase } from "@/integrations/supabase/client";

export const ORG_API_KEY_FIELDS = [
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

export type OrgApiKeyField = typeof ORG_API_KEY_FIELDS[number];

export interface ManagedOrganization {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  settings: Record<string, any>;
  subscription_tier: string;
  max_users: number;
  max_leads: number;
  max_calls_per_month: number;
  max_sms_per_month: number;
  current_month_calls: number;
  current_month_sms: number;
}

export interface OrganizationInviteDetails {
  email: string;
  role: string;
  expires_at: string;
  accepted_at: string | null;
  organization: {
    id: string;
    name: string;
    slug: string;
  } | null;
}

export async function invokeOrganizationManagement<T>(body: Record<string, unknown>): Promise<T> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  
  if (sessionError) {
    console.error("Session error:", sessionError);
    throw new Error("Failed to get session");
  }
  
  const accessToken = sessionData.session?.access_token;
  
  if (!accessToken) {
    console.error("No access token available - user may not be logged in");
    throw new Error("Not authenticated");
  }

  const { data, error } = await supabase.functions.invoke("organization-management", {
    body,
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (error) {
    throw error;
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data as T;
}
