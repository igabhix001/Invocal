import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { act } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const { useSubAccountMock, useAdminMock } = vi.hoisted(() => ({
  useSubAccountMock: vi.fn(),
  useAdminMock: vi.fn(),
}));

vi.mock("@/hooks/useSubAccount", () => ({
  useSubAccount: useSubAccountMock,
}));

vi.mock("@/hooks/useAdmin", () => ({
  useAdmin: useAdminMock,
}));

import { AgencyRoute } from "@/components/AgencyRoute";

describe("AgencyRoute RBAC guard", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.clearAllMocks();
  });

  const renderAtAgency = () => {
    act(() => {
      root.render(
        <MemoryRouter initialEntries={["/agency"]}>
          <Routes>
            <Route
              path="/agency"
              element={
                <AgencyRoute>
                  <div data-testid="agency-content">Agency Workspace</div>
                </AgencyRoute>
              }
            />
            <Route path="/admin" element={<div>Admin Platform</div>} />
            <Route path="/dashboard" element={<div>Operator Dashboard</div>} />
          </Routes>
        </MemoryRouter>
      );
    });
  };

  it("redirects super admins away from /agency to /admin", () => {
    useSubAccountMock.mockReturnValue({
      agency: null,
      subAccounts: [],
      isAgencyOwner: false,
      loading: false,
    });
    useAdminMock.mockReturnValue({ isAdmin: true, loading: false });

    renderAtAgency();
    expect(container.textContent).toBe("Admin Platform");
  });

  it("blocks operators (non-owners belonging to an agency sub-account) from /agency", () => {
    useSubAccountMock.mockReturnValue({
      agency: { id: "ag-1", name: "Agency 1", owner_user_id: "owner-1" },
      subAccounts: [{ id: "sub-1", name: "Client A" }],
      isAgencyOwner: false,
      loading: false,
    });
    useAdminMock.mockReturnValue({ isAdmin: false, loading: false });

    renderAtAgency();
    expect(container.textContent).toBe("Operator Dashboard");
  });

  it("renders children for verified agency owners", () => {
    useSubAccountMock.mockReturnValue({
      agency: { id: "ag-1", name: "Agency 1", owner_user_id: "me" },
      subAccounts: [{ id: "sub-1", name: "Client A" }],
      isAgencyOwner: true,
      loading: false,
    });
    useAdminMock.mockReturnValue({ isAdmin: false, loading: false });

    renderAtAgency();
    expect(container.textContent).toBe("Agency Workspace");
  });
});
