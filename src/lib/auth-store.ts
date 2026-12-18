import { Store } from "@tanstack/store";
import { useSyncExternalStore } from "react";

import type { Session } from "@/lib/auth-client";

type AuthState = {
  session: Session | null;
  isPending: boolean;
};

const PENDING: AuthState = { session: null, isPending: true };

export const authStore = new Store<AuthState>(PENDING);

export function setAuthSession(session: Session | null) {
  authStore.setState((s) => ({ ...s, session, isPending: false }));
}

const subscribe = (onChange: () => void) => authStore.subscribe(onChange);
const getSnapshot = () => authStore.state;
const getServerSnapshot = () => PENDING;

/**
 * The viewer's session for rendering. While a component hydrates it reads the
 * pending state the server rendered with, then switches to the live one.
 * Route content hydrates after the shell, by which point the session has
 * often settled, so a live read there renders different text from the
 * server's HTML and React discards the tree.
 */
export function useAuthState(): AuthState;
export function useAuthState<T>(select: (state: AuthState) => T): T;
export function useAuthState<T>(select?: (state: AuthState) => T): AuthState | T {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return select ? select(state) : state;
}
