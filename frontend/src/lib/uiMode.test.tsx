import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Meta, RecordDetail } from "../api/types";
import { Properties } from "../features/record/fields";
import { LookupProvider } from "./lookup";
import { ToastProvider } from "../ui/ui";
import { UiModeProvider, type UiMode } from "./uiMode";

vi.mock("../api/hooks", () => ({ usePatchRecord: () => ({ mutate: vi.fn(), isPending: false }) }));
vi.mock("../features/nodes/NodePicker", () => ({
  NodeTreePicker: ({ label }: { label: string }) => <span>{label}</span>,
}));

afterEach(cleanup);

const meta: Meta = {
  me: { id: "user-1", is_admin: false, scopes: [], team_ids: [], profile_complete: true, favorite_nodes: [] },
  users: [], teams: [], pillars: [], nodes: [], external_off: [],
};
const detail: RecordDetail = {
  record: {
    id: "record-1", unit_id: "unit-1", pillar_id: null, team_id: null, chat_id: "chat-1", kind: "task",
    title: "Görev", description: "", status: "open", priority: "medium", owner_id: null, created_by: "user-1",
    due_date: null, created_at: "2026-10-01T00:00:00Z", updated_at: "2026-10-01T00:00:00Z", closing_note: null,
  },
  actions: [], participants: [], cards: [], access: { can_edit: true, can_edit_deadline: true },
  pinned: false, membership: { mode: "public", is_member: true, restricted: false, request: null, can_decide: false, requests: [] },
};

function props(mode?: UiMode) {
  const body = <Properties d={detail} />;
  render(
    <QueryClientProvider client={new QueryClient()}><ToastProvider><LookupProvider meta={meta}>
      {mode === undefined ? body : <UiModeProvider mode={mode}>{body}</UiModeProvider>}
    </LookupProvider></ToastProvider></QueryClientProvider>,
  );
}

const labels = ["Takım", "Pillar", "Erişim", "Tür"];

it("simple mode hides detail rows, keeps daily ones", () => {
  props("simple");
  for (const l of labels) expect(screen.queryByText(l)).toBeNull();
  expect(screen.getByText("Durum")).toBeTruthy();
  expect(screen.getByText("Sorumlu")).toBeTruthy();
});

it("advanced mode and provider-less surfaces show every row", () => {
  props("advanced");
  for (const l of labels) expect(screen.getAllByText(l).length).toBeGreaterThan(0);
  cleanup();
  props();
  for (const l of labels) expect(screen.getAllByText(l).length).toBeGreaterThan(0);
});
