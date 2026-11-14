import { useState } from "react";
import { useTranslation } from "react-i18next";
import { User } from "firebase/auth";
import { X } from "lucide-react";
import { createWish, updateWish } from "../lib/wishes";
import { Wish } from "../types";
import { useFirestore } from "../context/firebaseContext";
import { localizeError } from "../lib/localizeError";

interface WishModalProps {
  currentUser: User;
  recipientId: string;
  recipientName: string;
  existingWish?: Wish | null;
  currentFamilyId: string;
  onClose: () => void;
  onSuccess: (wish: Wish) => void;
}

export function WishModal({
  currentUser,
  recipientId,
  recipientName,
  existingWish,
  currentFamilyId,
  onClose,
  onSuccess,
}: WishModalProps) {
  const { t } = useTranslation();
  const db = useFirestore();
  const isEditing = !!existingWish;
  const [title, setTitle] = useState(existingWish?.title ?? "");
  const [description, setDescription] = useState(
    existingWish?.description ?? "",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(t("wishes.enterTitle"));
      return;
    }
    if (!isEditing && !currentFamilyId) {
      setError(t("wishes.noFamily"));
      return;
    }

    setSaving(true);
    setError(null);

    try {
      if (isEditing && existingWish) {
        await updateWish(
          existingWish.id,
          {
            title: title.trim(),
            description: description.trim(),
          },
          db,
        );
        onSuccess({
          ...existingWish,
          title: title.trim(),
          description: description.trim(),
        });
      } else {
        const newWish = await createWish(
          {
            recipientId,
            title: title.trim(),
            description: description.trim(),
            familyId: currentFamilyId,
          },
          currentUser,
          db,
        );
        onSuccess(newWish);
      }
    } catch (err) {
      setError(localizeError(err, t));
      setSaving(false);
    }
  };

  const isSelf = recipientId === currentUser.uid;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={
          isEditing
            ? t("wishes.editWish")
            : isSelf
              ? t("wishes.addWish")
              : t("common.wishFor", { name: recipientName })
        }
      >
        <div className="modal-header">
          <h2>
            {isEditing
              ? t("wishes.editWish")
              : isSelf
                ? t("wishes.addWish")
                : t("common.wishFor", { name: recipientName })}
          </h2>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label={t("common.close")}
          >
            <X aria-hidden="true" style={{ width: 18, height: 18 }} />
          </button>
        </div>

        <form className="modal-body auth-form" onSubmit={handleSubmit}>
          {error && (
            <div className="auth-alert error" role="alert">
              {error}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="wish-title-input">{t("wishes.whatWish")}</label>
            <input
              id="wish-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("wishes.titlePlaceholder")}
              required
              autoFocus
            />
          </div>

          <div className="form-group">
            <label htmlFor="wish-desc-input">
              {t("wishes.descriptionLabel")}
            </label>
            <textarea
              id="wish-desc-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("wishes.descriptionPlaceholder")}
              rows={3}
              style={{
                width: "100%",
                padding: "10px",
                borderRadius: "8px",
                border: "1px solid #ccc",
                fontFamily: "inherit",
                fontSize: "0.95rem",
              }}
            />
          </div>

          <button
            type="submit"
            className="auth-submit-btn"
            disabled={saving || !title.trim()}
          >
            {saving
              ? t("wishes.saving")
              : isEditing
                ? t("common.saveChanges")
                : t("wishes.addWish")}
          </button>
        </form>
      </div>
    </div>
  );
}
