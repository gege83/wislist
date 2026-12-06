/** Layer 4: Concrete React and Firestore emulator driver. */
import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { RulesTestEnvironment } from "@firebase/rules-unit-testing";
import type { Firestore } from "firebase/firestore";
import type { User } from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { FirebaseProvider } from "../../../src/context/FirebaseProvider";
import {
  AuthContext,
  type AuthContextValue,
} from "../../../src/context/authContext";
import { FamilySetupScreen } from "../../../src/components/FamilySetupScreen";
import type { UserProfile } from "../../../src/types";
import {
  createAcceptanceTestEnvironment,
  createSessionContainer,
} from "../harness/acceptanceHarness";
import type {
  FamilyRegistrationDriver,
  FamilyRegistrationObservation,
} from "../prototype/FamilyRegistrationDriver";
import {
  cleanupModularFirestoreAdapters,
  createModularFirestoreAdapter,
} from "../../helpers/firestore";

export class FamilyRegistrationSubcutaneousDriver implements FamilyRegistrationDriver {
  private testEnv: RulesTestEnvironment | null = null;
  private container: HTMLDivElement | null = null;
  private readonly uid = "alice";
  private readonly email = "alice@example.com";
  private readonly user = {
    uid: "alice",
    email: "alice@example.com",
    displayName: "Alice",
  } as User;
  private profile: UserProfile | null = null;
  private db: Firestore | null = null;
  private familyId: string | null = null;
  private unmount: (() => void) | null = null;

  private getTestEnv(): RulesTestEnvironment {
    if (!this.testEnv) {
      throw new Error(
        "Driver not initialized. Call init() before running tests.",
      );
    }
    return this.testEnv;
  }

  async init(): Promise<void> {
    this.testEnv = await createAcceptanceTestEnvironment("family-registration");
  }

  async reset(): Promise<void> {
    this.unmount?.();
    this.unmount = null;
    this.container?.remove();
    this.container = null;
    this.profile = null;
    this.db = null;
    this.familyId = null;
    if (this.testEnv) {
      await this.testEnv.clearFirestore();
    }
  }

  async signInWithoutFamily(name: string): Promise<void> {
    const testEnv = this.getTestEnv();
    this.container = createSessionContainer("family-registration");
    this.profile = {
      displayName: name,
      email: this.email,
      normalizedEmail: this.email,
      createdAt: new Date().toISOString(),
      lastSelectedFamilyId: null,
    };
    this.db = createModularFirestoreAdapter(testEnv, this.uid, {
      email: this.email,
    });
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await setDoc(
        doc(context.firestore(), `users/${this.uid}`),
        this.profile!,
      );
    });
    const authValue: AuthContextValue = {
      user: this.user,
      profile: this.profile,
      loading: false,
      signInWithGoogle: async () => {},
      signInWithEmail: async () => {},
      signUpWithEmail: async () => {},
      signOut: async () => {},
      updateProfile: async () => {},
      refreshProfile: async () => {},
    };
    const rendered = render(
      React.createElement(
        FirebaseProvider,
        { db: this.db, children: null },
        React.createElement(
          AuthContext.Provider,
          { value: authValue },
          React.createElement(FamilySetupScreen, {
            onFamilyReady: (id) => {
              this.familyId = id;
            },
          }),
        ),
      ),
      { container: this.container },
    );
    this.unmount = rendered.unmount;
  }

  async createFamily(name: string): Promise<void> {
    fireEvent.change(screen.getByLabelText("Family name"), {
      target: { value: name },
    });
    const form = this.container?.querySelector("form");
    if (!form) throw new Error("Family creation form was not rendered");
    fireEvent.click(
      within(form).getByRole("button", { name: "Create family" }),
    );
    await waitFor(() => {
      if (!this.familyId) throw new Error("Family creation has not completed");
    });
  }

  async observeRegistration(): Promise<FamilyRegistrationObservation> {
    if (!this.db || !this.familyId)
      throw new Error("Family registration has not completed");
    const [family, member, profile] = await Promise.all([
      getDoc(doc(this.db, `families/${this.familyId}`)),
      getDoc(doc(this.db, `families/${this.familyId}/members/${this.uid}`)),
      getDoc(doc(this.db, `users/${this.uid}`)),
    ]);
    const familyData = family.data();
    const memberData = member.data();
    return {
      familyName: familyData?.name,
      createdBy: familyData?.createdBy,
      adminCount: familyData?.adminCount,
      memberName: memberData?.displayName,
      memberIsAdmin: memberData?.admin,
      selectedFamilyId: profile.data()?.lastSelectedFamilyId,
      familyId: this.familyId,
    };
  }

  async cleanup(): Promise<void> {
    await this.reset();
    if (this.testEnv) {
      await cleanupModularFirestoreAdapters(this.testEnv);
      await this.testEnv.cleanup();
      this.testEnv = null;
    }
  }
}
