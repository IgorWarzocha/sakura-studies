import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';

import { defaultStudy, studies } from './studies';
import type { StudyId } from './studies';
import { StudyRail } from './study-rail';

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
        <div className="picker-toolbar">
          <h1>Sakura studies</h1>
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
              className="icon-link"
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              title="Open full view"
              aria-label="Open full view in a new tab"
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
                <path d="M13 4h7v7m0-7-9 9m8 0v7H4V5h7" />
              </svg>
            </a>
          </div>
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
          <StudyRail kind={study.kind} selected={selected} onChoose={choose} />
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
