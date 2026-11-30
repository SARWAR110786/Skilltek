/** What the login form tells Pip. The form mutates it; Pip reads it every frame (no re-renders). */
export type PipSignal = {
  focus: "email" | "password" | null;
  emailLength: number;
  /** Time (s) the last key was typed */
  typedAt: number;
  /** Time (s) of the last bad email / failed sign-in */
  errorAt: number;
  /** Pointer is over the Sign in button */
  overButton: boolean;
  /** Sign-in request in flight */
  pending: boolean;
  /** Password is being shown as text: Pip peeks */
  peek: boolean;
  /** Time (s) of the last input of any kind */
  activeAt: number;
  /** Times (s) Pip was clicked recently (for "ouch" and, after several quick pokes, getting cross) */
  pokes: number[];
};

export const now = () => performance.now() / 1000;

export function createPipSignal(): PipSignal {
  return {
    focus: null,
    emailLength: 0,
    typedAt: -99,
    errorAt: -99,
    overButton: false,
    pending: false,
    peek: false,
    activeAt: now(),
    pokes: [],
  };
}
