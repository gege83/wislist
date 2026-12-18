import React from "react";
import { vi } from "vitest";
import {
  fireEvent,
  render,
  waitFor,
  within,
  type BoundFunctions,
} from "@testing-library/react";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, type Firestore } from "firebase/firestore";
import type { User } from "firebase/auth";
import { App } from "../../../src/App";
import { FirebaseProvider } from "../../../src/context/FirebaseProvider";
import {
  AuthContext,
  type AuthContextValue,
} from "../../../src/context/authContext";
import type { UserProfile } from "../../../src/types";
import { createModularFirestoreAdapter } from "../../helpers/firestore";
import { createSessionContainer } from "./acceptanceHarness";

export interface AppSessionHandle {
  container: HTMLDivElement;
  db: Firestore;
  user: User;
  readonly profile: UserProfile;
  unmount: () => void;
  queries: BoundFunctions<typeof import("@testing-library/react")>;
}

/**
 * Renders an isolated App session for an authenticated member against the
 * Firestore emulator and waits until either the setup screen or the Family
 * Member list has finished loading.
 */
export async function renderAppSession(
  testEnv: RulesTestEnvironment,
  member: { name: string; uid: string; email: string; profile: UserProfile },
): Promise<AppSessionHandle> {
  const container = createSessionContainer(member.name);
  const db = createModularFirestoreAdapter(testEnv, member.uid, {
    email: member.email,
  });

  const user = {
    uid: member.uid,
    email: member.email,
    displayName: member.name,
  } as unknown as User;

  let currentProfile = member.profile;
  const authValue: AuthContextValue = {
    user,
    get profile() {
      return currentProfile;
    },
    loading: false,
    signInWithGoogle: async () => {},
    signInWithEmail: async () => {},
    signUpWithEmail: async () => {},
    signOut: async () => {},
    updateProfile: async () => {},
    refreshProfile: async () => {
      const snap = await getDoc(doc(db, "users", member.uid));
      if (snap.exists()) {
        currentProfile = snap.data() as UserProfile;
      }
    },
  };

  const rendered = render(
    React.createElement(
      FirebaseProvider,
      { db, children: null },
      React.createElement(
        AuthContext.Provider,
        { value: authValue },
        React.createElement(App, null),
      ),
    ),
    { container },
  );

  await waitFor(() => {
    const loadingSpinner = container.querySelector(".loading-screen");
    if (loadingSpinner) {
      throw new Error("App is still loading");
    }
    const setupCard = container.querySelector(".setup-card");
    const memberRow = container.querySelector(".member-list .member-row");
    if (!setupCard && !memberRow) {
      throw new Error("App shell did not finish loading members");
    }
  });

  return {
    container,
    db,
    user,
    get profile() {
      return currentProfile;
    },
    unmount: rendered.unmount,
    queries: rendered as unknown as BoundFunctions<
      typeof import("@testing-library/react")
    >,
  };
}

export async function openSettingsDialog(
  session: Pick<AppSessionHandle, "container" | "queries">,
): Promise<HTMLElement> {
  const existingDialog = session.container.querySelector("[role='dialog']");
  if (existingDialog) {
    return existingDialog as HTMLElement;
  }

  const settingsBtn = await session.queries.findByRole("button", {
    name: "Settings",
  });
  fireEvent.click(settingsBtn);

  await waitFor(() => {
    const dialog = session.container.querySelector("[role='dialog']");
    if (!dialog) {
      throw new Error("Family settings dialog did not open");
    }
  });

  return session.container.querySelector("[role='dialog']") as HTMLElement;
}

export async function closeSettingsDialog(
  session: Pick<AppSessionHandle, "container">,
): Promise<void> {
  const dialog = session.container.querySelector("[role='dialog']");
  if (!dialog) return;

  const closeBtn = within(dialog as HTMLElement).getByRole("button", {
    name: "Close",
  });
  fireEvent.click(closeBtn);

  await waitFor(() => {
    if (session.container.querySelector("[role='dialog']")) {
      throw new Error("Settings dialog did not close");
    }
  });
}

/**
 * Runs a UI action while stubbing `window.confirm` to return `true`.
 * In jsdom, `window.confirm` returns `undefined` (falsy) unless stubbed,
 * which silently aborts delete handlers in `App.tsx`.
 */
export function withWindowConfirmAccepted(action: () => void): void {
  const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
  try {
    action();
  } finally {
    confirmSpy.mockRestore();
  }
}

/**
 * Sets the "Unclaimed only" filter checkbox to the requested state.
 * `App.tsx` enables this filter by default when selecting another member,
 * so claiming an item hides its row unless the filter is disabled.
 */
export function setUnclaimedOnlyFilter(
  session: Pick<AppSessionHandle, "queries">,
  enabled: boolean,
): void {
  const filter = session.queries.queryByRole("checkbox", {
    name: "Unclaimed only",
  }) as HTMLInputElement | null;
  if (filter && filter.checked !== enabled) {
    fireEvent.click(filter);
  }
}
