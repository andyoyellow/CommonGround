import type { ClaimText, Revision } from "./data";
import { formatDay } from "./record";

const LABELS = { automatic: "Automatic update", correction: "Correction" };

function ClaimVersion({ label, claim, missing }: { label: string; claim: ClaimText | null; missing: string }) {
  return (
    <div className="claim-version">
      <h4>{label}</h4>
      {claim
        ? <><p><strong>{claim.title}</strong>{claim.tier && <> · {claim.tier}</>}</p><p>{claim.text}</p></>
        : <p>{missing}</p>}
    </div>
  );
}

/** One entry in a change log. Entries from the updater open to show the evidence. */
export function RevisionBody({ revision }: { revision: Revision }) {
  return (
    <>
      {(revision.by || revision.tiers.length > 0) && (
        <div className="revision-tiers">
          {revision.by && <span className="revision-by">{LABELS[revision.by]}</span>}
          {revision.tiers.map((tier) => <span key={tier}>{tier}</span>)}
        </div>
      )}
      <p>{revision.summary}</p>
      {revision.changes?.map((change) => (
        <details className="revision-details" key={change.claimId}>
          <summary>{change.evidence.length > 0 ? "See the old text, new text and evidence" : "See the old and new text"}</summary>
          <ClaimVersion label="Before" claim={change.before} missing="New claim. Nothing was here before." />
          <ClaimVersion label="After" claim={change.after} missing="Removed from the record." />
          {change.evidence.length > 0 && (
            <div className="claim-version">
              <h4>Evidence</h4>
              {change.evidence.map(({ url, publisher, passage }) => (
                <figure key={url + passage}>
                  <blockquote>“{passage}”</blockquote>
                  <figcaption><a href={url} target="_blank" rel="noopener noreferrer">{publisher}<span className="sr-only"> (opens in a new tab)</span></a></figcaption>
                </figure>
              ))}
            </div>
          )}
        </details>
      ))}
    </>
  );
}

/** Shown on a claim that newer evidence calls into question. */
export function ClaimFlag({ flag }: { flag?: { since: string; reason: string } }) {
  if (!flag) return null;
  return <p className="claim-flag"><strong>May be out of date</strong> {flag.reason} Marked {formatDay(flag.since)}.</p>;
}
