import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const { getSessionMock, invokeMock } = vi.hoisted(() => ({
  getSessionMock: vi.fn(),
  invokeMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: getSessionMock },
    functions: { invoke: invokeMock },
  },
}));

import { invokeRetellFunction } from "@/lib/retellClient";
import {
  getEdgeFunctionBaseUrl,
  resetTenantResolverCache,
  resolveTenantFromDomain,
} from "@/lib/tenantResolver";

describe("retellClient.invokeRetellFunction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getSessionMock.mockResolvedValue({
      data: { session: { access_token: "test-jwt-token" } },
    });
  });

  it("injects agency_id, sub_account_id, and Bearer token without overriding explicit payload keys", async () => {
    invokeMock.mockResolvedValue({ data: { call: { call_id: "call_123" } }, error: null });

    const res = await invokeRetellFunction(
      "retell-call",
      { phone_number: "+15551234567", sub_account_id: "explicit-sub" },
      { agencyId: "agency-1", subAccountId: "scope-sub" }
    );

    expect(res).toEqual({ call: { call_id: "call_123" } });
    expect(invokeMock).toHaveBeenCalledWith("retell-call", {
      body: {
        phone_number: "+15551234567",
        agency_id: "agency-1",
        sub_account_id: "explicit-sub",
      },
      headers: { Authorization: "Bearer test-jwt-token" },
    });
  });

  it("surfaces RETELL_INSUFFICIENT_BALANCE error code from FunctionsHttpError body", async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: {
        message: "Edge Function returned a non-2xx status code",
        context: {
          json: async () => ({
            error: "Insufficient Retell AI credits",
            code: "RETELL_INSUFFICIENT_BALANCE",
          }),
        },
      },
    });

    await expect(invokeRetellFunction("retell-call", { phone_number: "+15551234567" }))
      .rejects.toMatchObject({
        message: "Insufficient Retell AI credits",
        code: "RETELL_INSUFFICIENT_BALANCE",
      });
  });

  it("surfaces DNC_BLOCKED error code even if payload error matches fallback message", async () => {
    invokeMock.mockResolvedValue({
      data: null,
      error: {
        message: "Blocked by Do Not Call list",
        context: {
          json: async () => ({
            error: "Blocked by Do Not Call list",
            code: "DNC_BLOCKED",
          }),
        },
      },
    });

    await expect(invokeRetellFunction("retell-call", { phone_number: "+15551234567" }))
      .rejects.toMatchObject({
        message: "Blocked by Do Not Call list",
        code: "DNC_BLOCKED",
      });
  });

  it("throws when 200 payload contains { error, code }", async () => {
    invokeMock.mockResolvedValue({
      data: { error: "Agency API key not configured", code: "MISSING_RETELL_KEY" },
      error: null,
    });

    await expect(invokeRetellFunction("retell-list-agents", {})).rejects.toMatchObject({
      message: "Agency API key not configured",
      code: "MISSING_RETELL_KEY",
    });
  });
});

describe("tenantResolver", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetTenantResolverCache();
    vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.unstubAllEnvs();
  });

  it("builds edge function URL from VITE_SUPABASE_URL or falls back cleanly", () => {
    expect(getEdgeFunctionBaseUrl()).toBe("https://example.supabase.co/functions/v1");
  });

  it("returns null on localhost when no accountIdParam is provided", async () => {
    const fetchSpy = vi.fn();
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    Object.defineProperty(window, "location", {
      writable: true,
      value: { hostname: "localhost" },
    });

    const tenant = await resolveTenantFromDomain();
    expect(tenant).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("fetches /get-branding and caches custom domain branding", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        agency_id: "ag-42",
        brand_name: "Acme Voice",
        logo_url: "https://cdn.acme.test/logo.png",
        favicon_url: "https://cdn.acme.test/fav.ico",
        accent_color: "#ff5500",
        secondary_color: "#112233",
        support_email: "help@acme.test",
      }),
    });
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    Object.defineProperty(window, "location", {
      writable: true,
      value: { hostname: "portal.acme.test" },
    });

    const first = await resolveTenantFromDomain();
    const second = await resolveTenantFromDomain();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://example.supabase.co/functions/v1/get-branding?hostname=portal.acme.test"
    );
    expect(first).toEqual({
      agencyId: "ag-42",
      brandName: "Acme Voice",
      logoUrl: "https://cdn.acme.test/logo.png",
      faviconUrl: "https://cdn.acme.test/fav.ico",
      primaryColor: "#ff5500",
      secondaryColor: "#112233",
      supportEmail: "help@acme.test",
      loginBgColor: null,
      fontFamily: null,
    });
    expect(second).toBe(first);
    expect(document.documentElement.style.getPropertyValue("--primary-agency-color")).toBe("#ff5500");
  });

  it("resolves explicit account_id even on localhost", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        agency_id: "ag-9",
        brand_name: "Client Brand",
      }),
    });
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    Object.defineProperty(window, "location", {
      writable: true,
      value: { hostname: "localhost" },
    });

    const tenant = await resolveTenantFromDomain("sub-123");
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://example.supabase.co/functions/v1/get-branding?account_id=sub-123"
    );
    expect(tenant?.brandName).toBe("Client Brand");
  });
});
