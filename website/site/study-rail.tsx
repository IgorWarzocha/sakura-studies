import type { TargetedKeyboardEvent } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { studies } from './studies';
import type { StudyId, StudyKind } from './studies';
import { usd } from './study-usage';

type Props = {
  kind: StudyKind;
  selected: StudyId;
  onChoose: (id: StudyId) => void;
};

function reveal(rail: HTMLElement, choice: HTMLElement) {
  const viewport = rail.getBoundingClientRect();
  const item = choice.getBoundingClientRect();
  if (item.left < viewport.left) rail.scrollBy(item.left - viewport.left, 0);
  else if (item.right > viewport.right)
    rail.scrollBy(item.right - viewport.right, 0);
}

export function StudyRail({ kind, selected, onChoose }: Props) {
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  function syncEdges(rail: HTMLDivElement) {
    const start = rail.scrollLeft <= 1;
    const end = rail.scrollWidth - rail.clientWidth - rail.scrollLeft <= 1;
    setEdges((old) =>
      old.start === start && old.end === end ? old : { start, end },
    );
  }

  useLayoutEffect(() => {
    const rail = viewport.current;
    const content = track.current;
    if (!rail || !content) return;

    const observer = new ResizeObserver(() => {
      const focused = document.activeElement;
      const choice =
        focused instanceof HTMLButtonElement && content.contains(focused)
          ? focused
          : content.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      if (choice) reveal(rail, choice);
      syncEdges(rail);
    });
    observer.observe(rail);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const rail = viewport.current;
    const picked = track.current?.querySelector<HTMLButtonElement>(
      '[aria-pressed="true"]',
    );
    if (!rail || !picked) return;
    reveal(rail, picked);
    syncEdges(rail);
  }, [selected]);

  function page(direction: -1 | 1) {
    const rail = viewport.current;
    if (!rail || (direction < 0 ? edges.start : edges.end)) return;
    rail.scrollBy(direction * rail.clientWidth * 0.8, 0);
  }

  function browse(event: TargetedKeyboardEvent<HTMLButtonElement>) {
    const rail = viewport.current;
    if (!rail || event.altKey || event.ctrlKey || event.metaKey) return;
    const choice = event.currentTarget;
    const target = {
      ArrowLeft: choice.previousElementSibling,
      ArrowRight: choice.nextElementSibling,
      Home: choice.parentElement?.firstElementChild,
      End: choice.parentElement?.lastElementChild,
    }[event.key];
    if (!(target instanceof HTMLButtonElement)) return;
    event.preventDefault();
    target.focus({ preventScroll: true });
    reveal(rail, target);
  }

  return (
    <nav className="study-rail" aria-label="Choose a model">
      <button
        type="button"
        className="rail-arrow"
        aria-label="Scroll models left"
        aria-disabled={edges.start}
        title="Scroll models left"
        onClick={() => page(-1)}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          aria-hidden="true"
        >
          <path d="m15 5-7 7 7 7" />
        </svg>
      </button>
      <div
        className="rail-viewport"
        ref={viewport}
        onScroll={(event) => syncEdges(event.currentTarget)}
      >
        <div className="choices" ref={track}>
          {studies
            .filter((entry) => entry.kind === kind)
            .map((entry) => {
              const active = selected === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  className="choice"
                  aria-pressed={active}
                  aria-label={`${entry.name}, estimated study cost ${usd.format(entry.run.estimatedCostUsd)}`}
                  onKeyDown={browse}
                  onClick={() => onChoose(entry.id)}
                >
                  <span className="choice-name">{entry.name}</span>
                  <span className="choice-cost" aria-hidden="true">
                    ~{usd.format(entry.run.estimatedCostUsd)}
                  </span>
                </button>
              );
            })}
        </div>
      </div>
      <button
        type="button"
        className="rail-arrow"
        aria-label="Scroll models right"
        aria-disabled={edges.end}
        title="Scroll models right"
        onClick={() => page(1)}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          aria-hidden="true"
        >
          <path d="m9 5 7 7-7 7" />
        </svg>
      </button>
    </nav>
  );
}
