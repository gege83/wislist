import {
  initializeTestEnvironment,
  type RulesTestContext,
  type TokenOptions,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { deleteApp, initializeApp } from "firebase/app";
import {
  connectFirestoreEmulator,
  doc,
  getFirestore,
  setDoc,
  type Firestore,
} from "firebase/firestore";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

type ModularFirestoreAdapter = {
  app: ReturnType<typeof initializeApp>;
  firestore: Firestore;
};

const adaptersByEnvironment = new WeakMap<
  RulesTestEnvironment,
  Map<string, ModularFirestoreAdapter>
>();
let nextAdapterId = 0;

export function createModularFirestoreAdapter(
  environment: RulesTestEnvironment,
  userId: string,
  tokenOptions: TokenOptions = {},
): Firestore {
  const emulator = environment.emulators.firestore;
  if (!emulator) {
    throw new Error("The Firestore emulator is not configured for this test.");
  }

  let adapters = adaptersByEnvironment.get(environment);
  if (!adapters) {
    adapters = new Map();
    adaptersByEnvironment.set(environment, adapters);
  }

  const adapterKey = JSON.stringify([userId, tokenOptions]);
  const existing = adapters.get(adapterKey);
  if (existing) {
    return existing.firestore;
  }

  const app = initializeApp(
    { projectId: environment.projectId },
    `rules-modular-adapter-${nextAdapterId++}`,
  );
  const firestore = getFirestore(app);
  connectFirestoreEmulator(firestore, emulator.host, emulator.port, {
    mockUserToken: { ...tokenOptions, sub: userId, user_id: userId },
  });
  adapters.set(adapterKey, { app, firestore });
  return firestore;
}

export async function cleanupModularFirestoreAdapters(
  environment: RulesTestEnvironment,
): Promise<void> {
  const adapters = adaptersByEnvironment.get(environment);
  if (!adapters) return;

  adaptersByEnvironment.delete(environment);
  await Promise.all([...adapters.values()].map(({ app }) => deleteApp(app)));
}

export async function createFirestoreTestEnvironment(
  projectId: string,
): Promise<RulesTestEnvironment> {
  const host = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
  process.env.FIRESTORE_EMULATOR_HOST = host;
  const [hostName, portStr] = host.split(":");
  const port = portStr ? parseInt(portStr, 10) : 8080;

  return initializeTestEnvironment({
    projectId,
    firestore: {
      rules: readFileSync(resolve(process.cwd(), "firestore.rules"), "utf8"),
      host: hostName,
      port,
    },
  });
}

export interface FamilyFixtureMember {
  id: string;
  kind?: "adult" | "managedChild";
  admin?: boolean;
  guardianIds?: string[];
  removedAt?: string | null;
}

export async function seedFamilyFixture(
  firestore: ReturnType<RulesTestContext["firestore"]>,
  familyId: string,
  members: FamilyFixtureMember[],
): Promise<void> {
  const adminCount = members.filter(
    (member) => member.admin && !member.removedAt,
  ).length;
  await setDoc(doc(firestore, `families/${familyId}`), {
    name: `${familyId} Family`,
    createdBy:
      members.find((member) => member.admin)?.id ?? members[0]?.id ?? "owner",
    createdAt: new Date().toISOString(),
    deletedAt: null,
    adminCount,
  });

  for (const member of members) {
    await setDoc(doc(firestore, `families/${familyId}/members/${member.id}`), {
      kind: member.kind ?? "adult",
      displayName: member.id,
      ...(member.kind === "managedChild" ? {} : { userId: member.id }),
      admin: member.admin ?? false,
      ...(member.guardianIds ? { guardianIds: member.guardianIds } : {}),
      createdAt: new Date().toISOString(),
      createdBy: member.id,
      removedAt: member.removedAt ?? null,
    });
  }
}
