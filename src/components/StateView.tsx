import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

export type State = "empty" | "error" | "forbidden" | "notFound";

/** The one look for "there is no content to show". `action` is the way out. */
export function StateView({ state, action }: { state: State; action?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <section
      className="panel flex flex-col items-start gap-3 p-6"
      role={state === "error" ? "alert" : undefined}
    >
      <h1 className="text-xl font-bold">{t(`state.${state}.title`)}</h1>
      <p className="text-muted">{t(`state.${state}.body`)}</p>
      {action}
    </section>
  );
}

export function Loading() {
  const { t } = useTranslation();
  return (
    <div role="status" className="panel flex flex-col gap-3 p-6">
      <span className="sr-only">{t("state.loading")}</span>
      {["w-1/3", "w-full", "w-2/3"].map((width) => (
        <span
          key={width}
          className={`${width} h-3 rounded-md bg-raised motion-safe:animate-pulse`}
        />
      ))}
    </div>
  );
}
