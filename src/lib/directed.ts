import { addTransitionType } from "react";
import { isRedirectError } from "next/dist/client/components/redirect-error";

/**
 * Calls a Server Action that may end with redirect(), so that the screen it leads to slides in
 * like a link's (transition types: FORWARD, BACK). Call it inside a Transition (a form action,
 * startTransition) before any await: the router takes the types along as the action is sent.
 *
 * Next also rejects the call with the redirect, for a boundary to replay it as a second, untyped
 * navigation. The router has already moved by then: here that rejection resolves to `moved`.
 */
export async function directed<T, M>(
  types: readonly string[],
  call: () => Promise<T>,
  moved: M,
): Promise<T | M> {
  for (const type of types) addTransitionType(type);
  try {
    return await call();
  } catch (e) {
    if (isRedirectError(e)) return moved;
    throw e;
  }
}
