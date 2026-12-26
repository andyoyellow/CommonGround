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
  return (
    <div className="driver-explorer">
      <p className="driver-note">Choose a consideration to see how each position approaches it.</p>
      {drivers.map((driver, index) => (
        <div className="driver" key={driver.name}>
          <h3>
            <button type="button" aria-expanded={active === index} aria-controls={`driver-${index}`}
              onClick={() => setActive(active === index ? null : index)}>
              <span>0{index + 1}</span>{driver.name}
              <span aria-hidden="true">{active === index ? "−" : "+"}</span>
            </button>
          </h3>
          <p>{driver.explanation}</p>
          <div className="driver-answer" hidden={active !== index} id={`driver-${index}`}>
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
          </div>
        </div>
      ))}
    </div>
  );
}
