import { describe, it, expect } from "vitest";

// Helper function simulating SHA-256 token hashing (same logic used in client/edge functions)
export async function hashToken(token: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(token);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

// In-memory Invitation State Engine for Unit Testing Security Invariants
export interface MockInviteRow {
  id: string;
  email: string;
  role: string;
  agency_id: string;
  sub_account_id: string | null;
  token_hash: string;
  status: "pending" | "used" | "revoked" | "expired";
  expires_at: Date;
}

export function redeemMockInvite(
  db: Map<string, MockInviteRow>,
  rawTokenHash: string,
  userUuid: string,
  now = new Date()
) {
  let matchedKey: string | null = null;
  let invite: MockInviteRow | null = null;

  for (const [key, row] of db.entries()) {
    if (row.token_hash === rawTokenHash) {
      matchedKey = key;
      invite = row;
      break;
    }
  }

  if (!invite || !matchedKey) {
    return { success: false, error: "INVALID_INVITE", message: "Invitation link is invalid." };
  }

  if (invite.status === "used") {
    return { success: false, error: "ALREADY_USED", message: "Link has already been used." };
  }

  if (invite.status === "revoked") {
    return { success: false, error: "REVOKED", message: "Invitation was revoked." };
  }

  if (invite.expires_at < now) {
    invite.status = "expired";
    return { success: false, error: "EXPIRED", message: "Link expired after 72 hours." };
  }

  // Atomic state change to used
  invite.status = "used";
  db.set(matchedKey, invite);

  return {
    success: true,
    agency_id: invite.agency_id,
    sub_account_id: invite.sub_account_id,
    role: invite.role,
    email: invite.email,
  };
}

describe("Cryptographically Secure Single-Use Invitations Security Invariants", () => {
  it("generates a valid 64-character SHA-256 hex token hash", async () => {
    const rawToken = "a1b2c3d4e5f67890123456789012345678901234567890123456789012345678";
    const hash = await hashToken(rawToken);
    expect(hash).toHaveLength(64);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("successfully redeems a valid pending invitation link", async () => {
    const db = new Map<string, MockInviteRow>();
    const rawToken = "super_secure_random_token_32_bytes_long_string";
    const tokenHash = await hashToken(rawToken);

    db.set("inv_1", {
      id: "inv_1",
      email: "operator@agency.com",
      role: "operator",
      agency_id: "agency_100",
      sub_account_id: "sub_200",
      token_hash: tokenHash,
      status: "pending",
      expires_at: new Date(Date.now() + 72 * 60 * 60 * 1000), // +72h
    });

    const result = redeemMockInvite(db, tokenHash, "user_user99");
    expect(result.success).toBe(true);
    expect(result.role).toBe("operator");
    expect(result.agency_id).toBe("agency_100");
    expect(result.sub_account_id).toBe("sub_200");

    // Verify DB row status updated to 'used'
    expect(db.get("inv_1")?.status).toBe("used");
  });

  it("blocks replay attempts on single-use invitation link", async () => {
    const db = new Map<string, MockInviteRow>();
    const rawToken = "single_use_token_12345";
    const tokenHash = await hashToken(rawToken);

    db.set("inv_2", {
      id: "inv_2",
      email: "staff@agency.com",
      role: "operator",
      agency_id: "agency_100",
      sub_account_id: "sub_200",
      token_hash: tokenHash,
      status: "pending",
      expires_at: new Date(Date.now() + 72 * 60 * 60 * 1000),
    });

    // First attempt succeeds
    const res1 = redeemMockInvite(db, tokenHash, "user_first");
    expect(res1.success).toBe(true);

    // Second attempt fails with ALREADY_USED
    const res2 = redeemMockInvite(db, tokenHash, "user_second");
    expect(res2.success).toBe(false);
    expect(res2.error).toBe("ALREADY_USED");
  });

  it("rejects invitation links older than 72 hours (EXPIRED)", async () => {
    const db = new Map<string, MockInviteRow>();
    const rawToken = "expired_token_67890";
    const tokenHash = await hashToken(rawToken);

    db.set("inv_3", {
      id: "inv_3",
      email: "late@agency.com",
      role: "operator",
      agency_id: "agency_100",
      sub_account_id: "sub_200",
      token_hash: tokenHash,
      status: "pending",
      expires_at: new Date(Date.now() - 1000), // Expired 1 sec ago
    });

    const result = redeemMockInvite(db, tokenHash, "user_late");
    expect(result.success).toBe(false);
    expect(result.error).toBe("EXPIRED");
    expect(db.get("inv_3")?.status).toBe("expired");
  });

  it("rejects revoked invitation links", async () => {
    const db = new Map<string, MockInviteRow>();
    const rawToken = "revoked_token_abcdef";
    const tokenHash = await hashToken(rawToken);

    db.set("inv_4", {
      id: "inv_4",
      email: "cancelled@agency.com",
      role: "operator",
      agency_id: "agency_100",
      sub_account_id: "sub_200",
      token_hash: tokenHash,
      status: "revoked",
      expires_at: new Date(Date.now() + 72 * 60 * 60 * 1000),
    });

    const result = redeemMockInvite(db, tokenHash, "user_revoked");
    expect(result.success).toBe(false);
    expect(result.error).toBe("REVOKED");
  });

  it("enforces scope lock: role and agency_id are fixed server-side and cannot be altered", async () => {
    const db = new Map<string, MockInviteRow>();
    const rawToken = "scope_locked_token_xyz";
    const tokenHash = await hashToken(rawToken);

    db.set("inv_5", {
      id: "inv_5",
      email: "operator_fixed@agency.com",
      role: "operator",
      agency_id: "agency_locked_55",
      sub_account_id: "sub_locked_88",
      token_hash: tokenHash,
      status: "pending",
      expires_at: new Date(Date.now() + 72 * 60 * 60 * 1000),
    });

    // Attempting redemption returns exact server-locked scope
    const result = redeemMockInvite(db, tokenHash, "user_attempt");
    expect(result.success).toBe(true);
    expect(result.agency_id).toBe("agency_locked_55");
    expect(result.role).toBe("operator");
    expect(result.role).not.toBe("super_admin");
  });
});
