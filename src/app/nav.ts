import type { IconName } from "../components/icons";

export const nav = [
  {
    title: "general",
    items: [
      { key: "home", path: "/", icon: "home" },
      { key: "approvals", path: "/approvals", icon: "check", built: true },
      { key: "forms", path: "/forms", icon: "form", built: true },
      { key: "employees", path: "/employees", icon: "people" },
      { key: "attendance", path: "/attendance", icon: "clock" },
    ],
  },
  { title: "money", items: [{ key: "payroll", path: "/payroll", icon: "wallet" }] },
  { title: "insights", items: [{ key: "reports", path: "/reports", icon: "chart" }] },
  {
    title: "administration",
    items: [
      { key: "users", path: "/users", icon: "people", needs: "core.assignment.view" },
      { key: "roles", path: "/roles", icon: "shield", needs: "core.role.view" },
      { key: "pipelines", path: "/pipelines", icon: "flow", needs: "core.pipeline.view" },
      { key: "audit", path: "/audit", icon: "list", needs: "core.audit.view" },
    ],
  },
] as const satisfies readonly {
  title: string;
  items: readonly { key: string; path: string; icon: IconName; needs?: string; built?: true }[];
}[];
