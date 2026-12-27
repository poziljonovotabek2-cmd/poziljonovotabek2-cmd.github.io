import { useCallback, useEffect, useState } from "react";
import { fetchContent } from "./api";
import type { Content } from "./content";
import { Site } from "./Site";
import { LoadFailed, Loading } from "./Status";

type State = { kind: "loading" } | { kind: "failed" } | { kind: "ready"; content: Content };

export function App() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetchContent(controller.signal)
      .then((content) => setState({ kind: "ready", content }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ kind: "failed" });
      });
    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setState({ kind: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  if (state.kind === "loading") return <Loading />;
  if (state.kind === "failed") return <LoadFailed onRetry={retry} />;
  return <Site content={state.content} />;
}
