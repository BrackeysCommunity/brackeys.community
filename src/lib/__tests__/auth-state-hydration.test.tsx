import { useStore } from "@tanstack/react-store";
// @vitest-environment jsdom
import { act } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";

import type { Session } from "@/lib/auth-client";
import { authStore, setAuthSession, useAuthState } from "@/lib/auth-store";

/**
 * The server never knows the session, so it renders the pending state. In
 * the browser the session often settles before a lazily loaded route
 * hydrates, and a component that reads it live renders different text from
 * the HTML it is hydrating. The control at the bottom must fail.
 */

const SIGNED_IN = { user: { id: "u1", name: "Ada" } } as unknown as Session;

let container: HTMLDivElement;

beforeEach(() => {
  authStore.setState(() => ({ session: null, isPending: true }));
  container = document.createElement("div");
  document.body.appendChild(container);
});

afterEach(() => {
  container.remove();
});

function hydrateAfterSessionSettles(tree: React.ReactElement): unknown[] {
  const html = renderToString(tree);
  setAuthSession(SIGNED_IN);
  container.innerHTML = html;

  const recovered: unknown[] = [];
  let root: ReturnType<typeof hydrateRoot>;
  act(() => {
    root = hydrateRoot(container, tree, {
      onRecoverableError: (error) => recovered.push(error),
    });
  });
  act(() => root.unmount());
  return recovered;
}

function Greeting() {
  const { session, isPending } = useAuthState();
  return <p>{isPending ? "…" : session ? `Hi ${session.user.name}` : "Sign in"}</p>;
}

function LiveGreeting() {
  const { session, isPending } = useStore(authStore);
  return <p>{isPending ? "…" : session ? `Hi ${session.user.name}` : "Sign in"}</p>;
}

describe("session-dependent text across a hydration boundary", () => {
  it("hydrates cleanly, then shows the settled session", () => {
    expect(hydrateAfterSessionSettles(<Greeting />)).toEqual([]);

    const html = renderToString(<Greeting />);
    container.innerHTML = html;
    let root: ReturnType<typeof hydrateRoot>;
    act(() => {
      root = hydrateRoot(container, <Greeting />);
    });
    expect(container.textContent).toBe("Hi Ada");
    act(() => root.unmount());
  });

  it("control: a live store read mismatches, so this guard has teeth", () => {
    expect(hydrateAfterSessionSettles(<LiveGreeting />)).not.toEqual([]);
  });
});
