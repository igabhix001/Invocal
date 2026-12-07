import { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export interface CallerAuth {
  isServiceRole: boolean;
  userId: string | null;
}

export interface RetellContextResult {
  ok: true;
  retellApiKey: string;
  agencyId: string | null;
  subAccountId: string | null;
}

export interface RetellContextError {
  ok: false;
  status: number;
  error: string;
  code?: string;
}

export async function authenticateCaller(
  req: Request,
  supabaseAdmin: SupabaseClient,
): Promise<CallerAuth | null> {
  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (serviceRoleKey && token === serviceRoleKey) {
    return { isServiceRole: true, userId: null };
  }

  const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !user) {
    return null;
  }

  return { isServiceRole: false, userId: user.id };
}

export async function resolveRetellContext(
  supabaseAdmin: SupabaseClient,
  opts: {
    userId?: string | null;
    isServiceRole?: boolean;
    agencyId?: string | null;
    subAccountId?: string | null;
    leadId?: string | null;
    campaignId?: string | null;
    retellCallId?: string | null;
  },
): Promise<RetellContextResult | RetellContextError> {
  let agencyId = opts.agencyId || null;
  let subAccountId = opts.subAccountId || null;

  // Infer subAccountId / agencyId from entity references when omitted
  if ((!agencyId || !subAccountId) && opts.leadId) {
    const { data: lead } = await supabaseAdmin
      .from("leads")
      .select("agency_id, sub_account_id")
      .eq("id", opts.leadId)
      .maybeSingle();
    if (lead) {
      subAccountId = subAccountId || lead.sub_account_id || null;
      agencyId = agencyId || lead.agency_id || null;
    }
  }

  if ((!agencyId || !subAccountId) && opts.campaignId) {
    const { data: campaign } = await supabaseAdmin
      .from("campaigns")
      .select("agency_id, sub_account_id")
      .eq("id", opts.campaignId)
      .maybeSingle();
    if (campaign) {
      subAccountId = subAccountId || campaign.sub_account_id || null;
      agencyId = agencyId || campaign.agency_id || null;
    }
  }

  if ((!agencyId || !subAccountId) && opts.retellCallId) {
    const { data: callRow } = await supabaseAdmin
      .from("calls")
      .select("agency_id, sub_account_id")
      .eq("retell_call_id", opts.retellCallId)
      .maybeSingle();
    if (callRow) {
      subAccountId = subAccountId || callRow.sub_account_id || null;
      agencyId = agencyId || callRow.agency_id || null;
    }
  }

  // If subAccountId is present, ensure agencyId matches the sub-account's parent agency
  if (subAccountId) {
    const { data: sa } = await supabaseAdmin
      .from("sub_accounts")
      .select("id, agency_id, status, deleted_at")
      .eq("id", subAccountId)
      .maybeSingle();
    if (!sa) {
      return { ok: false, status: 404, error: "Sub-account not found" };
    }
    if (agencyId && agencyId !== sa.agency_id) {
      return { ok: false, status: 403, error: "Cross-agency access denied", code: "TENANT_MISMATCH" };
    }
    agencyId = sa.agency_id;
  }

  // If still missing agencyId, resolve from authenticated user's agency or membership
  if (!agencyId && opts.userId) {
    const { data: ownedAgency } = await supabaseAdmin
      .from("agencies")
      .select("id")
      .eq("owner_user_id", opts.userId)
      .limit(1)
      .maybeSingle();
    if (ownedAgency) {
      agencyId = ownedAgency.id;
    } else {
      const { data: membership } = await supabaseAdmin
        .from("sub_account_members")
        .select("sub_account_id, sub_accounts!inner(agency_id)")
        .eq("user_id", opts.userId)
        .limit(1)
        .maybeSingle();
      const saRef = membership?.sub_accounts as { agency_id?: string } | null;
      if (saRef?.agency_id) {
        agencyId = saRef.agency_id;
        subAccountId = subAccountId || membership?.sub_account_id || null;
      }
    }
  }

  // Enforce caller authorization and tenant active status when called by a user JWT
  let agencyOwnerId: string | null = null;
  let encryptedKey: string | null = null;

  if (agencyId) {
    const { data: agency } = await supabaseAdmin
      .from("agencies")
      .select("id, owner_user_id, status, deleted_at, retell_api_key_encrypted")
      .eq("id", agencyId)
      .maybeSingle();

    if (!agency) {
      return { ok: false, status: 404, error: "Agency not found" };
    }

    if (agency.status !== "active" || agency.deleted_at) {
      return {
        ok: false,
        status: 403,
        error: "Agency account is suspended or deactivated. Contact platform support.",
        code: "AGENCY_SUSPENDED",
      };
    }

    agencyOwnerId = agency.owner_user_id;
    encryptedKey = agency.retell_api_key_encrypted || null;

    if (!opts.isServiceRole && opts.userId) {
      const { data: roles } = await supabaseAdmin
        .from("user_roles")
        .select("role")
        .eq("user_id", opts.userId);
      const isSuperAdmin = (roles || []).some((r) => r.role === "admin" || r.role === "super_admin");
      const isOwner = agency.owner_user_id === opts.userId;

      if (!isSuperAdmin && !isOwner) {
        if (subAccountId) {
          const { data: isMember } = await supabaseAdmin.rpc("is_sub_account_member", {
            _user_id: opts.userId,
            _sub_account_id: subAccountId,
          });
          if (!isMember) {
            return { ok: false, status: 403, error: "Forbidden: sub-account access denied", code: "TENANT_MISMATCH" };
          }
        } else {
          const { data: agencySubIds } = await supabaseAdmin
            .from("sub_accounts")
            .select("id")
            .eq("agency_id", agencyId)
            .eq("status", "active");
          const ids = (agencySubIds || []).map((s) => s.id);
          const { data: memberRow } = ids.length
            ? await supabaseAdmin
                .from("sub_account_members")
                .select("id")
                .eq("user_id", opts.userId)
                .in("sub_account_id", ids)
                .limit(1)
                .maybeSingle()
            : { data: null };
          if (!memberRow) {
            return { ok: false, status: 403, error: "Forbidden: agency access denied", code: "TENANT_MISMATCH" };
          }
        }
      }
    }
  }

  let retellApiKey = Deno.env.get("RETELL_API_KEY") || "";

  if (agencyId && encryptedKey) {
    let { data: decryptedKey } = await supabaseAdmin.rpc("decrypt_agency_retell_key", {
      agency_uuid: agencyId,
      secret_phrase: agencyId,
    });

    // Fallback for keys previously encrypted with owner_user_id
    if (!decryptedKey && agencyOwnerId) {
      const fallbackRes = await supabaseAdmin.rpc("decrypt_agency_retell_key", {
        agency_uuid: agencyId,
        secret_phrase: agencyOwnerId,
      });
      decryptedKey = fallbackRes.data;
    }

    if (!decryptedKey) {
      return {
        ok: false,
        status: 500,
        error: "Unable to decrypt agency Retell API key. Please re-save your Retell key in Agency settings.",
        code: "RETELL_KEY_DECRYPT_FAILED",
      };
    }

    retellApiKey = decryptedKey;
  }

  if (!retellApiKey) {
    return {
      ok: false,
      status: 400,
      error: "RETELL_API_KEY not configured for this agency.",
      code: "RETELL_KEY_MISSING",
    };
  }

  return {
    ok: true,
    retellApiKey,
    agencyId,
    subAccountId,
  };
}

export function isRetellBalanceError(status: number, data: unknown): boolean {
  if (status === 402) return true;
  const payload = data as Record<string, unknown> | null;
  const msg = String(payload?.error || payload?.message || payload?.detail || "").toLowerCase();
  return msg.includes("balance") || msg.includes("credit") || msg.includes("insufficient");
}
