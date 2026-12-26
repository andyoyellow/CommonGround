"use client";

import { useState } from "react";

type Question = { id: string; label: string; anchor: string; kind: string };
type DriverView = { name: string; explanation: string; stances: string[]; questions: Question[] };

/**
 * Section 03. The reader picks the consideration that matters most to them and
 * sees how every position answers it, plus the open questions that bear on it.
 * It never recommends a position.
 */
export default function DriverExplorer({ drivers, positions }: { drivers: DriverView[]; positions: string[] }) {
  const [active, setActive] = useState<number | null>(null);
  const driver = active === null ? null : drivers[active];

  return (
    <div className="driver-explorer">
      <div className="driver-grid" role="group" aria-label="Which consideration matters most to you?">
        {drivers.map((item, index) => (
          <button type="button" key={item.name} aria-pressed={active === index} onClick={() => setActive(active === index ? null : index)}>
            <span>0{index + 1}</span>
            <h3>{item.name}</h3>
            <p>{item.explanation}</p>
            <em>{active === index ? "Showing how each position answers this" : "This matters most to me"}</em>
          </button>
        ))}
      </div>

      <div className="driver-answer" aria-live="polite">
        {driver ? (
          <>
            <h3>If <strong>{driver.name.toLowerCase()}</strong> matters most to you</h3>
            <p className="driver-note">Here is how each position answers it. None is marked as the right answer: that depends on how you weigh it.</p>
            <ol className="driver-stances">
              {driver.stances.map((stance, index) => (
                <li key={positions[index]}>
                  <a href={`#position-${String.fromCharCode(97 + index)}`}>Position {String.fromCharCode(65 + index)}: {positions[index]}</a>
                  <p>{stance}</p>
                </li>
              ))}
            </ol>
            <div className="driver-questions">
              <span>Open questions that would inform it</span>
              <ul>{driver.questions.map((question) => <li key={question.id}><a href={question.anchor}>{question.label}</a> <small>{question.kind}</small></li>)}</ul>
            </div>
          </>
        ) : (
          <p className="driver-note">Where do you weigh the tradeoff? Pick the consideration that matters most to you to see how each position answers it.</p>
        )}
      </div>
    </div>
  );
}
