import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { doc, getDoc } from "firebase/firestore";
import { CheckCircle2, AlertCircle, Gift, ArrowLeft } from "lucide-react";
import { useFirestore } from "../context/firebaseContext";
import { useAuth } from "../context/authContext";
import { unclaimItem, subscribeMyClaims } from "../lib/claims";
import { Claim, Wish, GiftIdea } from "../types";
import { formatDate } from "../lib/locale";
import { localizeError } from "../lib/localizeError";

export interface ClaimWithTarget {
  claim: Claim;
  target: Wish | GiftIdea | null;
  targetExists: boolean;
  isDeletedWish: boolean;
}

interface MyClaimsScreenProps {
  onBack?: () => void;
}

export function MyClaimsScreen({ onBack }: MyClaimsScreenProps) {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const db = useFirestore();
  const [claimedItems, setClaimedItems] = useState<ClaimWithTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unclaimingId, setUnclaimingId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;

    const unsub = subscribeMyClaims(
      user.uid,
      async (claims) => {
        try {
          const items: ClaimWithTarget[] = [];

          for (const claim of claims) {
            if (claim.targetType === "wish") {
              const snap = await getDoc(doc(db, "wishes", claim.targetId));
              if (snap.exists()) {
                const wishData = snap.data() as Wish;
                items.push({
                  claim,
                  target: { ...wishData, id: snap.id },
                  targetExists: true,
                  isDeletedWish: wishData.status === "deleted",
                });
              } else {
                items.push({
                  claim,
                  target: null,
                  targetExists: false,
                  isDeletedWish: false,
                });
              }
            } else if (claim.targetType === "giftIdea") {
              const snap = await getDoc(doc(db, "giftIdeas", claim.targetId));
              if (snap.exists()) {
                const ideaData = snap.data() as GiftIdea;
                items.push({
                  claim,
                  target: { ...ideaData, id: snap.id },
                  targetExists: true,
                  isDeletedWish: false,
                });
              } else {
                items.push({
                  claim,
                  target: null,
                  targetExists: false,
                  isDeletedWish: false,
                });
              }
            }
          }

          if (active) {
            setClaimedItems(items);
            setLoading(false);
          }
        } catch (err: unknown) {
          if (active) {
            setError(localizeError(err, t));
            setLoading(false);
          }
        }
      },
      (err) => {
        if (active) {
          setError(localizeError(err, t));
          setLoading(false);
        }
      },
      db,
    );

    return () => {
      active = false;
      unsub();
    };
  }, [db, t, user]);

  const handleUnclaim = async (claimId: string) => {
    if (!user) return;
    setUnclaimingId(claimId);
    try {
      await unclaimItem(claimId, user, db);
      setClaimedItems((prev) =>
        prev.filter((item) => item.claim.id !== claimId),
      );
    } catch (err: unknown) {
      setError(localizeError(err, t));
    } finally {
      setUnclaimingId(null);
    }
  };

  return (
    <section className="my-claims-screen">
      <div className="claims-topbar">
        {onBack && (
          <button
            type="button"
            className="secondary-action back-btn"
            onClick={onBack}
          >
            <ArrowLeft aria-hidden="true" style={{ width: 16, height: 16 }} />
            {t("app.backToFamily")}
          </button>
        )}
        <div>
          <h2>{t("claims.title")}</h2>
          <p className="eyebrow" style={{ marginTop: 4 }}>
            {t("invitations.myClaimsSubtitle")}
          </p>
        </div>
      </div>

      {error && (
        <div className="auth-alert error" role="alert">
          {error}
        </div>
      )}

      {loading ? (
        <div className="loading-container" style={{ minHeight: 200 }}>
          <p>{t("claims.loading")}</p>
        </div>
      ) : claimedItems.length === 0 ? (
        <div className="empty-claims-state">
          <Gift aria-hidden="true" className="empty-gift-icon" />
          <h3>{t("claims.emptyTitle")}</h3>
          <p>{t("invitations.emptyDescription")}</p>
        </div>
      ) : (
        <div className="claims-list">
          {claimedItems.map(
            ({ claim, target, isDeletedWish, targetExists }) => (
              <article key={claim.id} className="claim-card">
                <div className="claim-card-body">
                  <div className="claim-card-header">
                    <span className="claim-type-badge">
                      {claim.targetType === "wish"
                        ? t("common.wish")
                        : t("common.giftIdea")}
                    </span>
                    {isDeletedWish && (
                      <span className="deleted-warning-pill">
                        <AlertCircle
                          aria-hidden="true"
                          style={{ width: 14, height: 14 }}
                        />
                        {t("invitations.removedFromList")}
                      </span>
                    )}
                  </div>

                  <h3 className="claim-title">
                    {target?.title ??
                      (targetExists
                        ? t("claims.untitled")
                        : t("claims.missing"))}
                  </h3>

                  {target?.description && (
                    <p className="claim-description">{target.description}</p>
                  )}

                  <p className="claim-date">
                    {t("claims.claimedOn", {
                      date: formatDate(
                        claim.createdAt,
                        i18n.language.startsWith("hu") ? "hu" : "en",
                      ),
                    })}
                  </p>
                </div>

                <div className="claim-card-actions">
                  <button
                    type="button"
                    className="unclaim-btn"
                    onClick={() => handleUnclaim(claim.id)}
                    disabled={unclaimingId === claim.id}
                  >
                    <CheckCircle2
                      aria-hidden="true"
                      style={{ width: 16, height: 16 }}
                    />
                    {unclaimingId === claim.id
                      ? t("claims.unclaiming")
                      : t("common.unclaim")}
                  </button>
                </div>
              </article>
            ),
          )}
        </div>
      )}
    </section>
  );
}
