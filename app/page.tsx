'use client';

import { useEffect, useState } from 'react';

const gardens = [
  { id: 'astra', name: 'Astra', number: '01', title: 'Komorebi' },
  { id: 'sol', name: 'Sol', number: '02', title: 'Hanami' },
  { id: 'luna', name: 'Luna', number: '03', title: 'Hana no Shima' },
  { id: 'sol-6-1', name: 'Sol 6.1', number: '04', title: 'Hanami' },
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
          <p className="eyebrow">Sakura studies / Full environment</p>
          <h1>Four gardens. One idea.</h1>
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
        <span>Four interpretations of a sakura diorama</span>
        <details>
          <summary>How this was made</summary>
          <div className="method">
            <p>The original GPT-6 trio ran at high reasoning in the normal Pi environment, with extensions, skills, and context files enabled. They received the same creative brief:</p>
            <blockquote>Create a 3d high quality pixel art (modern, not pixelated, voxels). diorama of a sakura tree with additional elements suitable to japanese culture. use html css js with any cdn libraries you want.</blockquote>
            <p>Their opening messages also assigned distinct preview ports and asked them to avoid blocking server checks. Each then received: “is that the best you can do?” Sol 6.1 was added from a separate run. These are the resulting pages, not a controlled ranking.</p>
          </div>
        </details>
        <span>Drag to explore each scene</span>
      </footer>
    </main>
  );
}
