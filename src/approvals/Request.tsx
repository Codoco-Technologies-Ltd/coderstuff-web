import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router";
import { Loaded, useLoad, useTime } from "../admin/shared";
import { Problem } from "../auth/forms";
import { call } from "../auth/session";
import { StatusChip, useTypeName, type Status } from "./shared";

interface Request {
  id: string;
  type: string;
  title: string;
  status: Status;
  current_step: number;
  requested_by_name: string;
  created_at: string;
  facts: Record<string, unknown>;
  steps: { name: string; mode: "any" | "all"; approvers: { id: string; name: string | null }[] }[];
  assignments: {
    step: number;
    user_id: string;
    name: string;
    escalated: boolean;
    decided_at: string | null;
  }[];
  actions: {
    action: string;
    actor_name: string | null;
    on_behalf_of_name: string | null;
    comment: string | null;
    created_at: string;
  }[];
  can_answer: boolean;
  can_comment: boolean;
  can_cancel: boolean;
}

export function RequestPage() {
  const { t } = useTranslation();
  const { id = "" } = useParams();
  const load = useLoad<Request>(`/approvals/${id}`);

  return (
    <>
      <Link to="/approvals" className="link self-start">
        ← {t("approvals.title")}
      </Link>
      <Loaded load={load}>
        {(request) => <Detail key={request.id} request={request} reload={load.reload} />}
      </Loaded>
    </>
  );
}

function Detail({ request, reload }: { request: Request; reload: () => void }) {
  const { t } = useTranslation();
  const time = useTime();
  const typeName = useTypeName();
  const commentId = useId();
  const [comment, setComment] = useState("");
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const facts = Object.entries(request.facts ?? {});
  const pending = request.status === "pending";

  async function send(path: string, body: object) {
    setBusy(true);
    setError(null);
    try {
      await call("post", `/approvals/${request.id}/${path}`, { body });
      setComment("");
    } catch (thrown) {
      setError(thrown);
    }
    // Also after a refusal: the request may have moved on.
    reload();
    setBusy(false);
  }

  function act(action: "approve" | "reject" | "return" | "comment") {
    if (action !== "approve" && !comment.trim()) {
      setMissing(true);
      document.getElementById(commentId)?.focus();
      return;
    }
    setMissing(false);
    void send("actions", { action, step: request.current_step, comment: comment.trim() || null });
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold">{request.title}</h1>
        <StatusChip status={request.status} />
      </div>
      <p className="text-muted">
        {t("approvals.meta", {
          type: typeName(request.type),
          name: request.requested_by_name,
          when: time.moment(request.created_at),
        })}
      </p>
      <Problem error={error} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          {facts.length > 0 && (
            <section className="panel flex flex-col gap-3 p-4">
              <h2 className="text-base font-bold">{t("approvals.asked")}</h2>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1">
                {facts.map(([name, value]) => (
                  <div key={name} className="contents">
                    <dt className="text-muted">{name.replaceAll("_", " ")}</dt>
                    <dd className="break-words">
                      {typeof value === "object" ? JSON.stringify(value) : String(value)}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {request.can_comment && (
            <section className="panel flex flex-col gap-3 p-4">
              <h2 className="text-base font-bold">
                {t(request.can_answer ? "approvals.yourAnswer" : "approvals.addComment")}
              </h2>
              <div className="flex flex-col gap-1.5">
                <label htmlFor={commentId} className="font-semibold">
                  {t(request.can_answer ? "approvals.commentRule" : "approvals.comment")}
                </label>
                <textarea
                  id={commentId}
                  className="field py-2"
                  rows={3}
                  maxLength={2000}
                  value={comment}
                  aria-invalid={missing}
                  aria-describedby={missing ? `${commentId}-error` : undefined}
                  onChange={(event) => setComment(event.target.value)}
                />
                {missing && (
                  <p id={`${commentId}-error`} role="alert" className="font-semibold text-danger">
                    {t("approvals.commentMissing")}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {request.can_answer && (
                  <>
                    <button
                      className="btn btn-primary"
                      disabled={busy}
                      onClick={() => act("approve")}
                    >
                      {t("approvals.approve")}
                    </button>
                    <button className="btn" disabled={busy} onClick={() => act("return")}>
                      {t("approvals.sendBack")}
                    </button>
                    <button
                      className="btn text-danger"
                      disabled={busy}
                      onClick={() => act("reject")}
                    >
                      {t("approvals.reject")}
                    </button>
                  </>
                )}
                <button className="btn" disabled={busy} onClick={() => act("comment")}>
                  {t("approvals.onlyComment")}
                </button>
              </div>
            </section>
          )}
          <section className="panel flex flex-col gap-3 p-4">
            <h2 className="text-base font-bold">{t("approvals.history")}</h2>
            <ul className="flex flex-col gap-2">
              {request.actions.map((entry, index) => (
                <li key={index}>
                  <strong>{entry.actor_name ?? t("audit.system")}</strong>{" "}
                  {t(`approvals.did_${entry.action}`)}
                  {entry.on_behalf_of_name &&
                    ` ${t("approvals.for", { name: entry.on_behalf_of_name })}`}{" "}
                  <span className="text-muted">{time.moment(entry.created_at)}</span>
                  {entry.comment && <p className="break-words">{entry.comment}</p>}
                </li>
              ))}
            </ul>
            {request.can_cancel && (
              <button
                className="btn self-start text-danger"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(t("approvals.confirmWithdraw"))) void send("cancel", {});
                }}
              >
                {t("approvals.withdraw")}
              </button>
            )}
          </section>
        </div>
        <section className="panel flex flex-col gap-3 p-4">
          <h2 className="text-base font-bold">{t("approvals.route")}</h2>
          <ol className="route">
            {request.steps.map((step, index) => {
              const done = request.status === "approved" || index < request.current_step;
              const now = pending && index === request.current_step;
              const asked = request.assignments.filter((one) => one.step === index);
              return (
                <li
                  key={index}
                  className={done ? "done" : now ? "now" : undefined}
                  aria-current={now ? "step" : undefined}
                >
                  <strong>{step.name}</strong>{" "}
                  <span className="chip">{t(`approvals.mode_${step.mode}`)}</span>
                  <span className="sr-only">
                    {done ? t("approvals.stepDone") : now ? t("approvals.stepNow") : ""}
                  </span>
                  <p className="text-muted">
                    {(asked.length > 0
                      ? asked.map(
                          (one) =>
                            `${one.name}${one.decided_at ? " ✓" : ""}${
                              one.escalated ? ` (${t("approvals.escalated")})` : ""
                            }`,
                        )
                      : step.approvers.map((one) => one.name ?? t("audit.unknown"))
                    ).join(", ")}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
    </>
  );
}
