import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import {
  FilterInput,
  Loaded,
  Select,
  useFilters,
  useLoad,
  useMay,
  useTime,
  type Page,
} from "../admin/shared";
import { call } from "../auth/session";
import { DataTable, type Column } from "../components/DataTable";
import { REQUEST_TYPES, StatusChip, useTypeName, type Status } from "./shared";

interface Row {
  id: string;
  type: string;
  title: string;
  status: Status;
  current_step: number;
  step_name: string;
  step_count: number;
  requested_by_name: string;
  created_at: string;
  escalated: boolean;
  for_name: string | null;
}

export function InboxPage() {
  const { t } = useTranslation();
  const may = useMay();
  const time = useTime();
  const typeName = useTypeName();
  const filters = useFilters();
  const box = filters.get("box") || "inbox";
  const list = useLoad<Page<Row>>("/approvals", {
    box,
    type: filters.get("type") || undefined,
    search: filters.get("search") || undefined,
    sort: filters.get("sort") || undefined,
    page: filters.get("page") || undefined,
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ done: number; failed: number } | null>(null);

  async function approve(rows: Row[], clear: () => void) {
    if (!window.confirm(t("approvals.confirmBulk", { count: rows.length }))) return;
    setBusy(true);
    setResult(null);
    let done = 0;
    // One at a time: each is its own decision, and one that moved on does not stop the rest.
    for (const row of rows) {
      try {
        await call("post", `/approvals/${row.id}/actions`, {
          body: { action: "approve", step: row.current_step },
        });
        done++;
      } catch {
        // Counted below; the reloaded list shows what is still waiting.
      }
    }
    setResult({ done, failed: rows.length - done });
    setBusy(false);
    clear();
    list.reload();
  }

  const columns: Column<Row>[] = [
    {
      id: "title",
      header: t("approvals.request"),
      meta: { sort: "title" },
      cell: ({ row }) => (
        <Link to={`/approvals/${row.original.id}`} className="link">
          {row.original.title}
        </Link>
      ),
    },
    { id: "type", header: t("approvals.type"), cell: ({ row }) => typeName(row.original.type) },
    {
      id: "from",
      header: t("approvals.from"),
      cell: ({ row }) => row.original.requested_by_name,
    },
    {
      id: "sent",
      header: t("approvals.sent"),
      meta: { sort: "created_at", desc: true },
      cell: ({ row }) => time.moment(row.original.created_at),
    },
    {
      id: "step",
      header: t(box === "inbox" ? "approvals.step" : "approvals.status"),
      cell: ({ row: { original: row } }) => (
        <span className="inline-flex flex-wrap items-center gap-1">
          {box !== "inbox" && <StatusChip status={row.status} />}
          {row.status === "pending" &&
            t("approvals.stepOf", {
              at: row.current_step + 1,
              of: row.step_count,
              name: row.step_name,
            })}
          {box === "inbox" && row.escalated && (
            <span className="chip text-warning">{t("approvals.escalatedToYou")}</span>
          )}
          {box === "inbox" && row.for_name && (
            <span className="chip">{t("approvals.for", { name: row.for_name })}</span>
          )}
        </span>
      ),
    },
  ];

  return (
    <>
      <h1 className="text-xl font-bold">{t("approvals.title")}</h1>
      <div role="group" aria-label={t("approvals.which")} className="flex flex-wrap gap-2">
        {(["inbox", "sent", "all"] as const)
          .filter((one) => one !== "all" || may("core.approval.view"))
          .map((one) => (
            <button
              key={one}
              className={`btn ${box === one ? "outline-2 outline-accent" : ""}`}
              aria-pressed={box === one}
              onClick={() => {
                setResult(null);
                filters.set("box", one === "inbox" ? "" : one);
              }}
            >
              {t(`approvals.box_${one}`)}
            </button>
          ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <label className="flex grow flex-col gap-1.5 font-semibold">
          {t("users.search")}
          <FilterInput name="search" type="search" placeholder={t("approvals.searchHint")} />
        </label>
        <Select
          label={t("approvals.type")}
          value={filters.get("type")}
          onChange={(event) => filters.set("type", event.target.value)}
        >
          <option value="">{t("approvals.allTypes")}</option>
          {REQUEST_TYPES.map((type) => (
            <option key={type} value={type}>
              {typeName(type)}
            </option>
          ))}
        </Select>
      </div>
      {result && (
        <p role="status" className="rounded-[10px] border border-line p-3 font-semibold">
          {t("approvals.doneCount", { count: result.done })}
          {result.failed > 0 && ` ${t("approvals.notApproved", { count: result.failed })}`}
        </p>
      )}
      <Loaded load={list}>
        {(page) => (
          <DataTable
            columns={columns}
            page={page}
            defaultSort="-created_at"
            none={t(box === "inbox" ? "approvals.noneWaiting" : "approvals.none")}
            pick={(row) => row.title}
            bulk={
              box === "inbox"
                ? (rows, clear) => (
                    <button
                      className="btn btn-primary"
                      disabled={busy}
                      aria-busy={busy}
                      onClick={() => void approve(rows, clear)}
                    >
                      {t("approvals.approveCount", { count: rows.length })}
                    </button>
                  )
                : undefined
            }
          />
        )}
      </Loaded>
    </>
  );
}
