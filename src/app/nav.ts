import type { IconName } from "../components/icons";

export const nav = [
  {
    title: "general",
    items: [
      { key: "home", path: "/", icon: "home" },
      { key: "employees", path: "/employees", icon: "people" },
      { key: "attendance", path: "/attendance", icon: "clock" },
    ],
  },
  { title: "money", items: [{ key: "payroll", path: "/payroll", icon: "wallet" }] },
  { title: "insights", items: [{ key: "reports", path: "/reports", icon: "chart" }] },
] as const satisfies readonly {
  title: string;
  items: readonly { key: string; path: string; icon: IconName }[];
}[];
