/** Shared Layer 4 helpers for Wish CRUD and My Wishes navigation in subcutaneous drivers. */
import { fireEvent, waitFor, within } from "@testing-library/react";
import {
  withWindowConfirmAccepted,
  type AppSessionHandle,
} from "../harness/subcutaneousSession";

export interface WishFormInput {
  title: string;
  description?: string;
}

export interface WishRowObservation {
  title: string;
  description?: string;
}

export function findWishRowInContainer(
  container: HTMLElement,
  listSelector: string,
  title: string,
): HTMLElement {
  const list = container.querySelector(listSelector);
  if (!list) {
    throw new Error(`List "${listSelector}" not found`);
  }
  const row = Array.from(list.querySelectorAll("article.wish-row")).find(
    (el) => {
      const titleEl = el.querySelector("div > span");
      return titleEl?.textContent?.trim() === title;
    },
  );
  if (!row) {
    throw new Error(`Row "${title}" not found in "${listSelector}"`);
  }
  return row as HTMLElement;
}

export function readWishRowsFromContainer(
  container: HTMLElement,
  listSelector: string,
): WishRowObservation[] {
  const list = container.querySelector(listSelector);
  if (!list) return [];

  return Array.from(list.querySelectorAll("article.wish-row")).map((row) => {
    const titleEl = row.querySelector("div > span");
    const descEl = row.querySelector("p.wish-desc");
    return {
      title: titleEl?.textContent?.trim() ?? "",
      description: descEl?.textContent?.trim() || undefined,
    };
  });
}

export async function ensureMyWishesOpen(
  session: AppSessionHandle,
): Promise<void> {
  const heading = session.container.querySelector("header.topbar h1");
  if (heading?.textContent === "My wishes") {
    return;
  }

  const myWishesBtn = await session.queries.findByRole("button", {
    name: "My wishes",
  });
  fireEvent.click(myWishesBtn);

  await session.queries.findByRole("heading", {
    name: "My wishes",
  });
}

export async function createWishInSession(
  session: AppSessionHandle,
  wish: WishFormInput,
): Promise<void> {
  await ensureMyWishesOpen(session);

  const newWishBtn = await session.queries.findByRole("button", {
    name: "New wish",
  });
  fireEvent.click(newWishBtn);

  const dialog = await session.queries.findByRole("dialog");
  const titleInput = dialog.querySelector(
    "#wish-title-input",
  ) as HTMLInputElement;
  const descInput = dialog.querySelector(
    "#wish-desc-input",
  ) as HTMLTextAreaElement;

  fireEvent.change(titleInput, { target: { value: wish.title } });
  if (wish.description !== undefined) {
    fireEvent.change(descInput, { target: { value: wish.description } });
  }

  const submitBtn = within(dialog).getByRole("button", {
    name: "Add a wish",
  });
  fireEvent.click(submitBtn);

  await waitFor(() => {
    if (session.container.querySelector("[role='dialog']")) {
      throw new Error("Wish modal did not close");
    }
    const rows = readWishRowsFromContainer(session.container, ".wish-list");
    if (!rows.some((r) => r.title === wish.title)) {
      throw new Error(`Wish "${wish.title}" did not appear`);
    }
  });
}

export async function editWishInSession(
  session: AppSessionHandle,
  currentTitle: string,
  updates: WishFormInput,
): Promise<void> {
  await ensureMyWishesOpen(session);

  const wishRow = await waitFor(() =>
    findWishRowInContainer(session.container, ".wish-list", currentTitle),
  );
  const editBtn = within(wishRow).getByTitle("Edit wish");
  fireEvent.click(editBtn);

  const dialog = await session.queries.findByRole("dialog");
  const titleInput = dialog.querySelector(
    "#wish-title-input",
  ) as HTMLInputElement;
  const descInput = dialog.querySelector(
    "#wish-desc-input",
  ) as HTMLTextAreaElement;

  fireEvent.change(titleInput, { target: { value: updates.title } });
  if (updates.description !== undefined) {
    fireEvent.change(descInput, { target: { value: updates.description } });
  }

  const saveBtn = within(dialog).getByRole("button", {
    name: "Save changes",
  });
  fireEvent.click(saveBtn);

  await waitFor(() => {
    if (session.container.querySelector("[role='dialog']")) {
      throw new Error("Edit wish modal did not close");
    }
    const rows = readWishRowsFromContainer(session.container, ".wish-list");
    if (!rows.some((r) => r.title === updates.title)) {
      throw new Error(`Updated wish "${updates.title}" did not appear`);
    }
  });
}

export async function deleteWishInSession(
  session: AppSessionHandle,
  wishTitle: string,
): Promise<void> {
  await ensureMyWishesOpen(session);

  const wishRow = await waitFor(() =>
    findWishRowInContainer(session.container, ".wish-list", wishTitle),
  );
  const deleteBtn = within(wishRow).getByTitle("Delete wish");

  withWindowConfirmAccepted(() => {
    fireEvent.click(deleteBtn);
  });

  await waitFor(() => {
    const rows = readWishRowsFromContainer(session.container, ".wish-list");
    if (rows.some((r) => r.title === wishTitle)) {
      throw new Error(`Wish "${wishTitle}" still visible after delete`);
    }
  });
}
