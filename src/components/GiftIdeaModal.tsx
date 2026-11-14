import { useState } from "react";
import { useTranslation } from "react-i18next";
import { User } from "firebase/auth";
import { X, LockKeyhole } from "lucide-react";
import { createGiftIdea } from "../lib/giftIdeas";
import { GiftIdea } from "../types";
import { useFirestore } from "../context/firebaseContext";
import { localizeError } from "../lib/localizeError";

interface GiftIdeaModalProps {
  currentUser: User;
  recipientId: string;
  recipientName: string;
  familyId: string;
  onClose: () => void;
  onSuccess: (idea: GiftIdea) => void;
}

export function GiftIdeaModal({
  currentUser,
  recipientId,
  recipientName,
  familyId,
  onClose,
  onSuccess,
}: GiftIdeaModalProps) {
  const { t } = useTranslation();
  const db = useFirestore();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(t("giftIdeas.enterTitle"));
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const newIdea = await createGiftIdea(
        {
          recipientId,
          familyId,
          title: title.trim(),
          description: description.trim(),
        },
        currentUser,
        db,
      );
      onSuccess(newIdea);
    } catch (err) {
      setError(localizeError(err, t));
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t("giftIdeas.addFor", { name: recipientName })}
      >
        <div className="modal-header">
          <h2>{t("giftIdeas.addTitle")}</h2>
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
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "10px 12px",
              background: "#edf7ee",
              border: "1px solid #b7deb9",
              borderRadius: "8px",
              fontSize: "0.88rem",
              color: "#1e4620",
            }}
          >
            <LockKeyhole style={{ width: 16, height: 16, flexShrink: 0 }} />
            <span>{t("giftIdeas.hiddenFrom", { name: recipientName })}</span>
          </div>

          {error && (
            <div className="auth-alert error" role="alert">
              {error}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="idea-title-input">{t("giftIdeas.title")}</label>
            <input
              id="idea-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("giftIdeas.titlePlaceholder")}
              required
              autoFocus
            />
          </div>

          <div className="form-group">
            <label htmlFor="idea-desc-input">
              {t("giftIdeas.descriptionLabel")}
            </label>
            <textarea
              id="idea-desc-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("giftIdeas.descriptionPlaceholder")}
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
            {saving ? t("giftIdeas.saving") : t("giftIdeas.save")}
          </button>
        </form>
      </div>
    </div>
  );
}
