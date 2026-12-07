import { describe, it, expect } from "vitest";

// Mock tenant resolution helper
export interface TenantContext {
  agencyId: string;
  subAccountId: string | null;
  role: "super_admin" | "agency_owner" | "operator";
  isSuspended: boolean;
}

export function canAccessResource(
  context: TenantContext,
  resource: { agencyId: string; subAccountId?: string | null }
): boolean {
  // 1. Suspended users cannot access any resource
  if (context.isSuspended) return false;

  // 2. Super Admin can access everything
  if (context.role === "super_admin") return true;

  // 3. Reject if agencyId mismatch (strict cross-agency boundary)
  if (context.agencyId !== resource.agencyId) return false;

  // 4. Agency Owner can access all sub-accounts under their agency
  if (context.role === "agency_owner") return true;

  // 5. Operator can only access their specific sub-account
  if (context.role === "operator") {
    if (!resource.subAccountId) return true; // Agency-wide resource accessible if agency matches
    return context.subAccountId === resource.subAccountId;
  }

  return false;
}

describe("Multi-Tenant Isolation Security Policy", () => {
  const agencyA = "agency-1111-aaaa";
  const agencyB = "agency-2222-bbbb";

  const subAccountA1 = "sub-1111-a1";
  const subAccountA2 = "sub-1111-a2";
  const subAccountB1 = "sub-2222-b1";

  const superAdminContext: TenantContext = {
    agencyId: agencyA,
    subAccountId: null,
    role: "super_admin",
    isSuspended: false,
  };

  const agencyOwnerAContext: TenantContext = {
    agencyId: agencyA,
    subAccountId: null,
    role: "agency_owner",
    isSuspended: false,
  };

  const operatorA1Context: TenantContext = {
    agencyId: agencyA,
    subAccountId: subAccountA1,
    role: "operator",
    isSuspended: false,
  };

  const suspendedAgencyOwnerContext: TenantContext = {
    agencyId: agencyA,
    subAccountId: null,
    role: "agency_owner",
    isSuspended: true,
  };

  it("Blocks Agency A owner from accessing Agency B data (cross-agency isolation)", () => {
    const resourceInB = { agencyId: agencyB, subAccountId: subAccountB1 };
    expect(canAccessResource(agencyOwnerAContext, resourceInB)).toBe(false);
  });

  it("Blocks Operator A1 from accessing sibling Sub-Account A2 data under the same agency", () => {
    const resourceInA2 = { agencyId: agencyA, subAccountId: subAccountA2 };
    expect(canAccessResource(operatorA1Context, resourceInA2)).toBe(false);
  });

  it("Allows Agency A owner to access all sub-accounts under Agency A", () => {
    const resourceInA1 = { agencyId: agencyA, subAccountId: subAccountA1 };
    const resourceInA2 = { agencyId: agencyA, subAccountId: subAccountA2 };
    expect(canAccessResource(agencyOwnerAContext, resourceInA1)).toBe(true);
    expect(canAccessResource(agencyOwnerAContext, resourceInA2)).toBe(true);
  });

  it("Allows Operator A1 to access their own sub-account data", () => {
    const resourceInA1 = { agencyId: agencyA, subAccountId: subAccountA1 };
    expect(canAccessResource(operatorA1Context, resourceInA1)).toBe(true);
  });

  it("Allows Super Admin to access any resource across any agency", () => {
    const resourceInB = { agencyId: agencyB, subAccountId: subAccountB1 };
    expect(canAccessResource(superAdminContext, resourceInB)).toBe(true);
  });

  it("Immediately blocks suspended users regardless of role", () => {
    const resourceInA1 = { agencyId: agencyA, subAccountId: subAccountA1 };
    expect(canAccessResource(suspendedAgencyOwnerContext, resourceInA1)).toBe(false);
  });
});
