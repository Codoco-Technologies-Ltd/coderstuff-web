import { useTranslation } from "react-i18next";

/** The kinds the modules will send. A company may name others; those show as written. */
export const REQUEST_TYPES = ["leave", "expense", "attendance_correction"];

export type Status = "pending" | "approved" | "rejected" | "returned" | "cancelled";

export function useTypeName() {
  const { t } = useTranslation();
  return (type: string) => t(`requestType.${type}`, { defaultValue: type });
}

export function StatusChip({ status }: { status: Status }) {
  const { t } = useTranslation();
  const tone =
    status === "approved" ? "text-success" : status === "rejected" ? "text-danger" : "text-warning";
  return <span className={`chip ${tone}`}>{t(`approvals.${status}`)}</span>;
}
