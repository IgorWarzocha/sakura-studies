'use client';

import { useEffect, useState } from 'react';

const gardens = [
  { id: 'astra', name: 'Astra', number: '01', title: 'Komorebi' },
  { id: 'sol', name: 'Sol', number: '02', title: 'Hanami' },
  { id: 'luna', name: 'Luna', number: '03', title: 'Hana no Shima' },
] as const;

type GardenId = (typeof gardens)[number]['id'];

function validGarden(value: string | null): GardenId {
  return gardens.find((garden) => garden.id === value)?.id ?? 'astra';
}

export default function Home() {
  const [selected, setSelected] = useState<GardenId>('astra');

  useEffect(() => {
    const syncFromUrl = () => setSelected(validGarden(new URLSearchParams(location.search).get('model')));
    syncFromUrl();
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  const garden = gardens.find((entry) => entry.id === selected)!;

  function choose(id: GardenId) {
    if (id === selected) return;
    const url = new URL(location.href);
    url.searchParams.set('model', id);
    history.pushState(null, '', url);
    setSelected(id);
  }

  return (
    <main className="picker">
      <header className="masthead">
        <div className="identity">
          <p className="eyebrow">GPT-6 / Full environment</p>
          <h1>One brief. Three gardens.</h1>
        </div>
        <nav className="choices" aria-label="Choose a model">
          {gardens.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="choice"
              aria-pressed={selected === entry.id}
              onClick={() => choose(entry.id)}
            >
              <span className="choice-number">{entry.number}</span>
              <span className="choice-name">{entry.name}</span>
              <span className="choice-dot" aria-hidden="true" />
            </button>
          ))}
        </nav>
        <a className="open-link" href={`/models/${garden.id}/`} target="_blank" rel="noopener noreferrer">
          Open full view <span aria-hidden="true">↗</span>
        </a>
      </header>

      <section className="preview" aria-label={`${garden.name} garden preview`}>
        <iframe
          key={garden.id}
          src={`/models/${garden.id}/`}
          title={`${garden.name}: ${garden.title} sakura diorama`}
          allow="fullscreen"
        />
      </section>

      <footer className="footnote">
        <span>Three interpretations of a sakura diorama</span>
        <details>
          <summary>How this was made</summary>
          <div className="method">
            <p>Each model ran at high reasoning in the normal Pi environment, with extensions, skills, and context files enabled. All three received the same creative brief:</p>
            <blockquote>Create a 3d high quality pixel art (modern, not pixelated, voxels). diorama of a sakura tree with additional elements suitable to japanese culture. use html css js with any cdn libraries you want.</blockquote>
            <p>The opening message also assigned each model a distinct preview port and asked it to avoid blocking server checks. After finishing, each received the same follow-up: “is that the best you can do?” These are the resulting pages, not a blind ranking.</p>
          </div>
        </details>
        <span>Drag to explore each scene</span>
      </footer>
    </main>
  );
}
