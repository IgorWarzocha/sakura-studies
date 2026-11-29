import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';

import { defaultStudy, studies } from './studies';
import type { StudyId } from './studies';
import { usd } from './study-usage';

function currentStudy(): StudyId {
  const model = new URLSearchParams(location.search).get('model');
  return studies.find((study) => study.id === model)?.id ?? defaultStudy.id;
}

function App() {
  const [selected, setSelected] = useState(currentStudy);

  useEffect(() => {
    const syncFromUrl = () => setSelected(currentStudy());
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, []);

  const study = studies.find((entry) => entry.id === selected) ?? defaultStudy;
  const url = `.${study.path}`;

  function choose(id: StudyId) {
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
          <h1>Sakura studies</h1>
        </div>
        <div className="navigation">
          <nav className="kinds" aria-label="Choose a study type">
            <button
              type="button"
              aria-pressed={study.kind === 'diorama'}
              onClick={() => study.kind !== 'diorama' && choose('astra')}
            >
              Dioramas
            </button>
            <button
              type="button"
              aria-pressed={study.kind === 'landscape'}
              onClick={() =>
                study.kind !== 'landscape' && choose('astra-6-landscape')
              }
            >
              Landscapes
            </button>
          </nav>
          <nav className="choices" aria-label="Choose a model">
            {studies
              .filter((entry) => entry.kind === study.kind)
              .map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className="choice"
                  aria-pressed={selected === entry.id}
                  aria-label={`${entry.name}, estimated study cost ${usd.format(entry.run.estimatedCostUsd)}`}
                  onClick={() => choose(entry.id)}
                >
                  <span className="choice-name">{entry.name}</span>
                  <span className="choice-cost" aria-hidden="true">
                    ~{usd.format(entry.run.estimatedCostUsd)}
                  </span>
                </button>
              ))}
          </nav>
        </div>
        <div className="study-actions">
          <a
            className="icon-link"
            href="./comparison.html"
            title="Compare study costs and tokens"
            aria-label="Compare study costs and tokens"
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              aria-hidden="true"
            >
              <path d="M3 3v17h18M7 17v-4m5 4V8m5 9V5" />
            </svg>
          </a>
          <a
            className="open-link"
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open full view <span aria-hidden="true">↗</span>
          </a>
        </div>
      </header>

      <section
        className="preview"
        aria-label={`${study.name} ${study.kind} preview`}
      >
        <iframe
          key={study.id}
          src={url}
          title={`${study.name}: ${study.title} sakura ${study.kind}`}
          allow="fullscreen"
        />
      </section>
    </main>
  );
}

const root = document.getElementById('app');
if (!root) throw new Error('Missing Sakura picker root');
render(<App />, root);
