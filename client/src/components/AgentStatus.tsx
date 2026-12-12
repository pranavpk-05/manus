import { ExternalLink, Loader2, Square } from "lucide-react";
import { useApp } from "../state/AppState";
import type { AgentJob } from "../lib/types";

/** Simple, calm status for a background Manus agent task. */
export function AgentStatus({
  job,
  pollError,
  onCancel,
}: {
  job: AgentJob | null;
  pollError?: string | null;
  onCancel?: () => void;
}) {
  const { t } = useApp();
  if (!job && !pollError) return null;

  if (!job) {
    return (
      <p className="rounded-xl border border-border bg-card p-3 text-sm text-muted-foreground" role="status">
        {pollError}
      </p>
    );
  }

  const busy = job.status === "running" || job.status === "waiting";
  const text =
    job.status === "running"
      ? t("agentWorking")
      : job.status === "waiting"
        ? t("agentWaiting")
        : job.status === "done"
          ? job.cached
            ? `${t("agentDone")} (${t("fromCache")})`
            : t("agentDone")
          : job.status === "cancelled"
            ? t("agentCancelled")
            : t("agentFailed");

  return (
    <div className="rounded-xl border border-border bg-card p-3" role="status" aria-live="polite">
      <div className="flex flex-wrap items-center gap-2">
        {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : null}
        <p className="flex-1 text-sm font-semibold">{text}</p>
        {busy && onCancel ? (
          <button type="button" data-scan className="btn" onClick={onCancel}>
            <Square className="h-4 w-4" aria-hidden="true" />
            {t("cancelAgent")}
          </button>
        ) : null}
        {job.taskUrl ? (
          <a href={job.taskUrl} target="_blank" rel="noreferrer" className="btn btn-ghost">
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            {t("openAgentTask")}
          </a>
        ) : null}
      </div>
      {job.error ? <p className="mt-1 text-sm text-muted-foreground">{job.error}</p> : null}
      {pollError ? <p className="mt-1 text-sm text-muted-foreground">{pollError}</p> : null}
    </div>
  );
}
