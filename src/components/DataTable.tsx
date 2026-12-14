import {
  rowSelectionFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router";
import { Empty, Pager, useFilters, type Page } from "../admin/shared";

const features = tableFeatures({
  rowSelectionFeature,
  // `sort` is the server's name for the column; `desc` starts it newest or largest first.
  columnMeta: {} as { sort?: string; desc?: boolean },
});

export type Column<T extends object> = ColumnDef<typeof features, T>;

/**
 * The one list in the app. The server searches, sorts and pages; the address holds where the reader is; on a phone each
 * row becomes a card.
 */
export function DataTable<T extends { id: string }>({
  columns,
  page,
  none,
  defaultSort = "",
  pick,
  bulk,
  children,
}: {
  columns: Column<T>[];
  page: Page<T>;
  /** What to say when nothing matches. */
  none: string;
  defaultSort?: string;
  /** Names a row for its tick box; with `bulk`, rows can be picked. */
  pick?: (row: T) => string;
  bulk?: (rows: T[], clear: () => void) => ReactNode;
  /** A note under the rows. */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const filters = useFilters();
  const [params] = useSearchParams();
  // What narrows the list; the tab (`box`), the order and the page do not.
  const narrowed = [...params.keys()].some((name) => !["box", "sort", "page"].includes(name));
  const box = params.get("box");
  // The last rows of a later page may have just been dealt with.
  const beyond = page.data.length === 0 && page.current_page > 1;
  useEffect(() => {
    if (beyond) filters.set("page", "");
  }, [beyond]);
  const sort = filters.get("sort") || defaultSort;
  const table = useTable({ features, columns, data: page.data, getRowId: (row) => row.id });
  const picked = bulk ? table.getSelectedRowModel().rows.map((row) => row.original) : [];

  function sortBy(key: string, desc?: boolean) {
    const next = sort === key ? `-${key}` : sort === `-${key}` ? key : desc ? `-${key}` : key;
    filters.set("sort", next === defaultSort ? "" : next);
  }

  return (
    <section className="panel flex flex-col gap-3 p-4">
      {bulk && picked.length > 0 && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-raised px-3 py-2"
        >
          <strong>{t("list.selected", { count: picked.length })}</strong>
          <span className="flex flex-wrap gap-2">
            {bulk(picked, () => table.resetRowSelection())}
            <button className="btn" onClick={() => table.resetRowSelection()}>
              {t("list.clearSelection")}
            </button>
          </span>
        </div>
      )}
      {page.data.length === 0 ? (
        <Empty title={none}>
          {narrowed && (
            <Link to={{ search: box ? `box=${box}` : "" }} className="btn">
              {t("list.clear")}
            </Link>
          )}
        </Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="cards">
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  {bulk && (
                    <th className="pick">
                      <input
                        type="checkbox"
                        className="size-5 accent-primary"
                        aria-label={t("list.selectAll")}
                        checked={table.getIsAllRowsSelected()}
                        onChange={(event) => table.toggleAllRowsSelected(event.target.checked)}
                      />
                    </th>
                  )}
                  {group.headers.map((header) => {
                    const { sort: key, desc } = header.column.columnDef.meta ?? {};
                    const way =
                      sort === key ? "ascending" : sort === `-${key}` ? "descending" : "none";
                    return (
                      <th key={header.id} aria-sort={key ? way : undefined}>
                        {key ? (
                          <button onClick={() => sortBy(key, desc)}>
                            <table.FlexRender header={header} />{" "}
                            <span aria-hidden>
                              {way === "ascending" ? "↑" : way === "descending" ? "↓" : "↕"}
                            </span>
                          </button>
                        ) : (
                          <table.FlexRender header={header} />
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id}>
                  {bulk && (
                    <td>
                      <input
                        type="checkbox"
                        className="size-5 accent-primary"
                        aria-label={t("list.select", { name: pick?.(row.original) })}
                        checked={row.getIsSelected()}
                        onChange={row.getToggleSelectedHandler()}
                      />
                    </td>
                  )}
                  {row.getAllCells().map((cell) => {
                    const title = cell.column.columnDef.header;
                    return (
                      <td
                        key={cell.id}
                        data-label={typeof title === "string" && title ? title : undefined}
                        className="break-words"
                      >
                        <table.FlexRender cell={cell} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {children}
      <Pager page={page} onPage={(next) => filters.set("page", String(next))} />
    </section>
  );
}
