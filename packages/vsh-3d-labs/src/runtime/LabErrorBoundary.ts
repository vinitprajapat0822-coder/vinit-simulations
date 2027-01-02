import {
  Component,
  createElement,
  type ErrorInfo,
  type ReactNode,
} from "react";
import type { LabErrorFallback } from "./types.js";

export interface LabErrorBoundaryProps {
  children?: ReactNode;
  fallback?: ReactNode | LabErrorFallback;
  onError?: (error: Error, info: ErrorInfo) => void;
  resetKey?: string | number;
}
interface LabErrorBoundaryState { error: Error | null; }

function normalizeError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

export class LabErrorBoundary extends Component<
  LabErrorBoundaryProps,
  LabErrorBoundaryState
> {
  public override state: LabErrorBoundaryState = { error: null };

  public static getDerivedStateFromError(
    value: unknown
  ): LabErrorBoundaryState {
    return { error: normalizeError(value) };
  }

  public override componentDidCatch(error: Error, info: ErrorInfo): void {
    this.props.onError?.(error, info);
  }

  public override componentDidUpdate(
    previousProps: Readonly<LabErrorBoundaryProps>
  ): void {
    if (
      previousProps.resetKey !== this.props.resetKey &&
      this.state.error !== null
    ) {
      this.setState({ error: null });
    }
  }

  private readonly retry = (): void => this.setState({ error: null });

  public override render(): ReactNode {
    const error = this.state.error;
    if (error === null) return this.props.children;
    const fallback = this.props.fallback;
    if (typeof fallback === "function") return fallback(error, this.retry);
    if (fallback !== undefined) return fallback;
    return createElement(
      "div",
      { className: "vsh-3d-error", role: "alert", "aria-live": "assertive" },
      createElement("strong", null, "3D lab could not be started."),
      createElement("p", null, error.message),
      createElement("button", { type: "button", onClick: this.retry }, "Retry")
    );
  }
}
