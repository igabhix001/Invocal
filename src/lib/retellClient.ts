import { supabase } from "@/integrations/supabase/client";

export interface TenantScope {
  agencyId?: string | null;
  subAccountId?: string | null;
}

export async function invokeRetellFunction<T = Record<string, unknown>>(
  functionName: string,
  payload: Record<string, unknown>,
  scope?: TenantScope,
): Promise<T> {
  const { data: sessionData } = await supabase.auth.getSession();
  const jwt = sessionData?.session?.access_token;

  const { data, error } = await supabase.functions.invoke(functionName, {
    body: {
      ...payload,
      ...(scope?.agencyId && !payload.agency_id ? { agency_id: scope.agencyId } : {}),
      ...(scope?.subAccountId && !payload.sub_account_id ? { sub_account_id: scope.subAccountId } : {}),
    },
    headers: jwt ? { Authorization: `Bearer ${jwt}` } : undefined,
  });

  if (error) {
    // Attempt to read JSON body from FunctionsHttpError context
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === "function") {
      let errJson: { error?: unknown; code?: string } | null = null;
      try {
        errJson = await ctx.json();
      } catch (parseErr) {
        console.debug("Could not parse error response JSON:", parseErr);
      }

      if (errJson?.code === "RETELL_INSUFFICIENT_BALANCE") {
        const err = new Error(
          typeof errJson.error === "string"
            ? errJson.error
            : "Agency Retell account has insufficient balance. Please top up your Retell AI balance."
        ) as Error & { code?: string };
        err.code = "RETELL_INSUFFICIENT_BALANCE";
        throw err;
      }
      if (errJson?.code === "DNC_BLOCKED") {
        const err = new Error(
          typeof errJson.error === "string" ? errJson.error : "Number is on the DNC list."
        ) as Error & { code?: string };
        err.code = "DNC_BLOCKED";
        throw err;
      }
      if (errJson?.error) {
        const err = new Error(String(errJson.error)) as Error & { code?: string };
        err.code = errJson.code;
        throw err;
      }
    }
    throw new Error(error.message || "Retell request failed");
  }

  if (data && typeof data === "object" && "error" in data && data.error) {
    const errObj = data as { error: unknown; code?: string };
    const err = new Error(typeof errObj.error === "string" ? errObj.error : JSON.stringify(errObj.error)) as Error & { code?: string };
    err.code = errObj.code;
    throw err;
  }

  return data as T;
}
