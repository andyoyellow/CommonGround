"use client";

import { useState } from "react";
import { CORRECTIONS_EMAIL } from "./constants";

const REASONS = ["Challenge a claim", "Flag a missing perspective", "Suggest a source", "Suggest a topic"] as const;

// Optional form backend (any service that accepts a JSON POST, e.g. Formspree).
// Without one, the form opens the reader's email app with the message filled in.
const endpoint = process.env.NEXT_PUBLIC_FEEDBACK_ENDPOINT ?? "";

export default function FeedbackForm({ dossier }: { dossier?: string }) {
  const [reason, setReason] = useState<string>(dossier ? REASONS[0] : "Suggest a topic");
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  const subject = `${reason}${dossier ? ` — ${dossier}` : ""}`;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!message.trim()) return;
    if (!endpoint) {
      const body = `${message.trim()}\n\n${reply ? `Reply to: ${reply}\n` : ""}${dossier ? `Dossier: ${dossier}\nPage: ${window.location.href.split("#")[0]}\n` : ""}`;
      window.location.href = `mailto:${CORRECTIONS_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      return;
    }
    setStatus("sending");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ reason, dossier: dossier ?? "", page: window.location.href.split("#")[0], message: message.trim(), email: reply, _subject: subject }),
      });
      setStatus(response.ok ? "sent" : "failed");
      if (response.ok) setMessage("");
    } catch {
      setStatus("failed");
    }
  }

  if (status === "sent") {
    return <div className="feedback-form" role="status"><strong>Thank you.</strong> An editor reads every note. If it changes the record, you’ll see it in the revision log.</div>;
  }

  return (
    <form className="feedback-form" onSubmit={submit}>
      <fieldset>
        <legend>What would you like to tell the editors?</legend>
        <div className="feedback-reasons">
          {REASONS.map((item) => (
            <label key={item}><input type="radio" name="reason" value={item} checked={reason === item} onChange={() => setReason(item)} />{item}</label>
          ))}
        </div>
      </fieldset>
      <label className="feedback-field">
        <span>Details{reason === "Challenge a claim" ? " — which claim, and what evidence?" : ""}</span>
        <textarea required rows={4} value={message} onChange={(event) => setMessage(event.target.value)} />
      </label>
      <label className="feedback-field">
        <span>Email for a reply (optional)</span>
        <input type="email" autoComplete="email" value={reply} onChange={(event) => setReply(event.target.value)} />
      </label>
      <div className="feedback-actions">
        <button type="submit" disabled={status === "sending"}>{status === "sending" ? "Sending…" : endpoint ? "Send to the editors" : "Write to the editors"}</button>
        {!endpoint && <small>Opens your email app, addressed to {CORRECTIONS_EMAIL}.</small>}
        {status === "failed" && <small role="alert">That didn’t send. Please email <a href={`mailto:${CORRECTIONS_EMAIL}`}>{CORRECTIONS_EMAIL}</a>.</small>}
      </div>
    </form>
  );
}
