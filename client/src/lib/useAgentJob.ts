import { useCallback, useEffect, useRef, useState } from "react";
import { trpc } from "./trpc";
import type { AgentJob } from "./types";

/**
 * Polls a server-side agent job while it runs. Nothing here blocks the board:
 * the person can keep talking while the agent works in the background.
 */
export function useAgentJob() {
  const utils = trpc.useUtils();
  const [job, setJob] = useState<AgentJob | null>(null);
  const [pollError, setPollError] = useState<string | null>(null);
  const cancel = trpc.agent.cancel.useMutation();
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!job || (job.status !== "running" && job.status !== "waiting")) return;
    const timer = window.setInterval(async () => {
      try {
        const next = (await utils.agent.job.fetch({ id: job.id })) as AgentJob;
        if (!mounted.current) return;
        setJob(next);
        setPollError(null);
      } catch (error) {
        if (mounted.current) setPollError(error instanceof Error ? error.message : "Status unavailable");
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [job, utils]);

  const start = useCallback((next: AgentJob) => {
    setPollError(null);
    setJob(next);
  }, []);

  const reset = useCallback(() => {
    setJob(null);
    setPollError(null);
  }, []);

  const stop = useCallback(async () => {
    if (!job) return;
    try {
      const next = (await cancel.mutateAsync({ id: job.id })) as AgentJob;
      setJob(next);
    } catch {
      /* the job may already have finished */
    }
  }, [cancel, job]);

  const busy = job?.status === "running" || job?.status === "waiting";

  return { job, busy, pollError, start, reset, stop };
}
