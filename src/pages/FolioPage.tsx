import { useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpenText,
  Boxes,
  Check,
  Clock3,
  Crown,
  Download,
  Flag,
  Heart,
  LayoutGrid,
  LibraryBig,
  Lock,
  Route,
  Send,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
  Wind,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { GameArtwork } from '../components/GameArtwork';
import { ACHIEVEMENTS, ACHIEVEMENT_COUNT } from '../lib/achievements';
import { THEMES } from '../lib/themes';
import { progressStore, useProgress } from '../lib/store';
import { formatBest, formatMinutes } from '../lib/format';
import { usePageTitle, useSfx } from '../lib/hooks';
import '../styles/folio.css';
import { GAME_BY_ID, GAME_IDS } from '../games/catalog';

const FIELD_META: Record<string, { icon: typeof Award; accent: string }> = {
  Play: { icon: Sparkles, accent: 'coral' },
  'Paper Match': { icon: Shuffle, accent: 'coral' },
  'Paper Blocks': { icon: LayoutGrid, accent: 'sky' },
  'Paper Dash': { icon: Wind, accent: 'honey' },
  'Paper Flight': { icon: Send, accent: 'sky' },
  'Paper Maze': { icon: Route, accent: 'sage' },
  'Paper Stack': { icon: Boxes, accent: 'honey' },
  'Paper Chess': { icon: Crown, accent: 'ink' },
  'Paper Golf': { icon: Flag, accent: 'sage' },
  Collection: { icon: LibraryBig, accent: 'coral' },
};

function formatEarnedDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function FolioPage() {
  usePageTitle('Your folio');
  const state = useProgress();
  const sfx = useSfx();
  const fileRef = useRef<HTMLInputElement>(null);
  const [dataMessage, setDataMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const earnedCount = Object.keys(state.achievements).length;
  const playedCount = GAME_IDS.filter((id) => (state.games[id]?.plays ?? 0) > 0).length;
  const totalPlays = state.stats.totalPlays;

  const handleExport = () => {
    const blob = new Blob([progressStore.exportData()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `paperplay-folio-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    sfx('page');
    setDataMessage({ tone: 'ok', text: 'Backup downloaded. Keep the JSON file somewhere safe.' });
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 400_000) {
      setDataMessage({ tone: 'error', text: 'That file is too large to be a PaperPlay backup.' });
      return;
    }
    try {
      const text = await file.text();
      const result = progressStore.importData(text);
      if (result.ok) {
        sfx('match');
        setDataMessage({ tone: 'ok', text: 'Folio restored. Scores, favourites and achievements are back on the table.' });
      } else {
        sfx('wrong');
        setDataMessage({ tone: 'error', text: result.error });
      }
    } catch {
      sfx('wrong');
      setDataMessage({ tone: 'error', text: 'The backup could not be read. Check the file and try again.' });
    }
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    progressStore.reset();
    setConfirmReset(false);
    setDataMessage({ tone: 'ok', text: 'The table is clear. A fresh folio has been laid out.' });
    sfx('page');
  };

  return (
    <div className="folio-page" data-accent="coral">
      <SiteHeader />
      <main id="main" className="folio container">
        <header className="folio-head">
          <div className="folio-head__copy">
            <span className="eyebrow">Your folio · Kept only on this device</span>
            <h1>
              A record of <em>your afternoons.</em>
            </h1>
            <p>
              Every game played, sheet unlocked and mark earned — gathered here like pressings in a
              notebook. No account, no cloud; export a backup whenever you like.
            </p>
          </div>
          <div className="folio-head__card sheet" aria-hidden="true">
            <span className="tape" style={{ top: '-11px', left: '50%', transform: 'translateX(-50%) rotate(2deg)' }} />
            <span className="folio-head__card-label">Folio No.</span>
            <span className="folio-head__card-num">{String(Math.max(1, totalPlays)).padStart(3, '0')}</span>
            <span className="folio-head__card-line" />
            <span className="folio-head__card-foot">PaperPlay · local edition</span>
          </div>
        </header>

        <section className="folio-stats" aria-label="Your totals">
          <div className="folio-stat">
            <span className="folio-stat__icon" aria-hidden="true">
              <BookOpenText size={19} />
            </span>
            <div>
              <span className="folio-stat__label">Sessions played</span>
              <strong>{totalPlays}</strong>
            </div>
          </div>
          <div className="folio-stat">
            <span className="folio-stat__icon" aria-hidden="true">
              <Clock3 size={19} />
            </span>
            <div>
              <span className="folio-stat__label">Time at the table</span>
              <strong>{state.stats.totalSeconds >= 60 ? formatMinutes(state.stats.totalSeconds) : state.stats.totalSeconds > 0 ? 'Under a minute' : '0 min'}</strong>
            </div>
          </div>
          <div className="folio-stat">
            <span className="folio-stat__icon" aria-hidden="true">
              <LayoutGrid size={19} />
            </span>
            <div>
              <span className="folio-stat__label">Games played</span>
              <strong>
                {playedCount} <small>of 8</small>
              </strong>
            </div>
          </div>
          <div className="folio-stat">
            <span className="folio-stat__icon" aria-hidden="true">
              <Award size={19} />
            </span>
            <div>
              <span className="folio-stat__label">Marks earned</span>
              <strong>
                {earnedCount} <small>of {ACHIEVEMENT_COUNT}</small>
              </strong>
            </div>
          </div>
        </section>

        <section className="folio-section" aria-labelledby="folio-achievements">
          <div className="folio-section__head">
            <div>
              <span className="eyebrow">Pressings · {earnedCount} of {ACHIEVEMENT_COUNT}</span>
              <h2 id="folio-achievements">
                Achievements, <em>pressed in ink.</em>
              </h2>
            </div>
            <div className="folio-progress" aria-hidden="true">
              <div className="folio-progress__track">
                <span style={{ width: `${(earnedCount / ACHIEVEMENT_COUNT) * 100}%` }} />
              </div>
              <span>{Math.round((earnedCount / ACHIEVEMENT_COUNT) * 100)}% of the sheet</span>
            </div>
          </div>

          <ul className="achievement-grid">
            {ACHIEVEMENTS.map((item) => {
              const at = state.achievements[item.id];
              const earned = typeof at === 'number';
              const meta = FIELD_META[item.field] ?? { icon: Award, accent: 'coral' };
              const Icon = meta.icon;
              return (
                <li
                  key={item.id}
                  className={`achievement-card ${earned ? 'achievement-card--earned' : ''}`}
                  data-accent={meta.accent}
                >
                  <span className="achievement-card__seal" aria-hidden="true">
                    <Icon size={21} strokeWidth={1.8} />
                  </span>
                  <div className="achievement-card__copy">
                    <span className="achievement-card__field">{item.field}</span>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                    <span className="achievement-card__status">
                      {earned ? (
                        <>
                          <Check size={13} aria-hidden="true" /> Pressed {formatEarnedDate(at)}
                        </>
                      ) : (
                        <>
                          <Lock size={12} aria-hidden="true" /> Not yet pressed
                        </>
                      )}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="folio-section" aria-labelledby="folio-themes">
          <div className="folio-section__head">
            <div>
              <span className="eyebrow">Paper stocks · {state.unlockedThemes.length} of {THEMES.length} unlocked</span>
              <h2 id="folio-themes">
                More paper, <em>as you play.</em>
              </h2>
            </div>
            <p className="folio-section__note">
              New stock is cut automatically when you play, finish or collect. Choose whichever suits
              the light.
            </p>
          </div>

          <div className="folio-themes">
            {THEMES.map((theme) => {
              const unlocked = state.unlockedThemes.includes(theme.id);
              const active = state.settings.theme === theme.id;
              return (
                <article
                  key={theme.id}
                  className={`folio-theme ${active ? 'folio-theme--active' : ''} ${!unlocked ? 'folio-theme--locked' : ''}`}
                  style={{ background: theme.swatches[0], color: theme.swatches[2] }}
                >
                  <div className="folio-theme__top">
                    <div className="folio-theme__folds" aria-hidden="true">
                      <span style={{ background: theme.swatches[0] }} />
                      <span style={{ background: theme.swatches[1] }} />
                      <span style={{ background: theme.swatches[2] }} />
                    </div>
                    <span className="folio-theme__tag">{unlocked ? (active ? 'In use' : 'Unlocked') : 'Locked'}</span>
                  </div>
                  <h3>{theme.name}</h3>
                  <p>{theme.blurb}</p>
                  <div className="folio-theme__foot">
                    <span className="folio-theme__how">{unlocked ? theme.howTo : theme.howTo}</span>
                    {unlocked ? (
                      <button
                        type="button"
                        className="btn btn--sm"
                        disabled={active}
                        onClick={() => {
                          progressStore.setSetting('theme', theme.id);
                          sfx('page');
                        }}
                        style={{ background: theme.swatches[2], color: theme.swatches[0], borderColor: theme.swatches[2] }}
                      >
                        {active ? 'On the table' : 'Use stock'}
                      </button>
                    ) : (
                      <span className="folio-theme__lock">
                        <Lock size={14} aria-hidden="true" /> Locked
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="folio-section" aria-labelledby="folio-shelf">
          <div className="folio-section__head">
            <div>
              <span className="eyebrow">Pinned games · {state.favorites.length} of 8</span>
              <h2 id="folio-shelf">
                Your <em>favourites.</em>
              </h2>
            </div>
            <Link to="/#collection" className="text-link">
              Browse the collection
            </Link>
          </div>

          {state.favorites.length === 0 ? (
            <div className="folio-empty sheet">
              <Heart size={20} aria-hidden="true" />
              <p>
                Nothing pinned yet. Tap the heart on any game card and it will wait for you here.
              </p>
              <Link to="/#collection" className="btn btn--paper btn--sm">
                Find a game
              </Link>
            </div>
          ) : (
            <div className="folio-fav-grid">
              {state.favorites.map((id) => {
                const game = GAME_BY_ID[id];
                const progress = state.games[id];
                return (
                  <article key={id} className="folio-fav sheet" data-accent={game.accent}>
                    <Link to={`/play/${id}`} className="folio-fav__art" aria-hidden="true" tabIndex={-1}>
                      <GameArtwork id={id} />
                    </Link>
                    <div className="folio-fav__body">
                      <span className="eyebrow eyebrow--plain" style={{ fontSize: '0.6rem' }}>
                        Plate {game.plate} · {game.category}
                      </span>
                      <h3>
                        <Link to={`/play/${id}`}>{game.title}</Link>
                      </h3>
                      <p>{game.tagline}</p>
                      <div className="folio-fav__foot">
                        <span>{progress ? `Best: ${formatBest(id, progress)}` : 'Not played yet'}</span>
                        <button
                          type="button"
                          className="icon-btn icon-btn--sm"
                          aria-label={`Remove ${game.title} from favourites`}
                          onClick={() => {
                            progressStore.toggleFavorite(id);
                            sfx('tap');
                          }}
                        >
                          <Heart size={15} fill="currentColor" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="folio-section" aria-labelledby="folio-data">
          <div className="folio-section__head">
            <div>
              <span className="eyebrow">Your data · Yours to keep</span>
              <h2 id="folio-data">
                Take your folio <em>with you.</em>
              </h2>
            </div>
            <p className="folio-section__note">
              Everything lives in this browser’s local storage. Export a backup before clearing your
              browser, or import one to move to another device.
            </p>
          </div>

          <div className="data-sheet sheet">
            <div className="data-sheet__item">
              <span className="data-sheet__icon" aria-hidden="true">
                <Download size={19} />
              </span>
              <div>
                <h3>Export backup</h3>
                <p>Download a single JSON file with every score, achievement and setting.</p>
              </div>
              <button type="button" className="btn btn--paper btn--sm" onClick={handleExport}>
                <Download size={15} aria-hidden="true" /> Download JSON
              </button>
            </div>
            <div className="data-sheet__item">
              <span className="data-sheet__icon" aria-hidden="true">
                <Upload size={19} />
              </span>
              <div>
                <h3>Import backup</h3>
                <p>Restore a PaperPlay JSON export. Invalid or unrelated files are rejected.</p>
              </div>
              <button type="button" className="btn btn--paper btn--sm" onClick={() => fileRef.current?.click()}>
                <Upload size={15} aria-hidden="true" /> Choose file
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                aria-label="Import PaperPlay backup file"
                onChange={handleImportFile}
              />
            </div>
            <div className="data-sheet__item data-sheet__item--danger">
              <span className="data-sheet__icon" aria-hidden="true">
                <Trash2 size={19} />
              </span>
              <div>
                <h3>Reset everything</h3>
                <p>Clear all scores, favourites, achievements and unlocked stocks on this device.</p>
              </div>
              {confirmReset ? (
                <div className="row row--wrap">
                  <button
                    type="button"
                    className="btn btn--coral btn--sm"
                    onClick={handleReset}
                    onBlur={() => setConfirmReset(false)}
                  >
                    Yes, clear it all
                  </button>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => setConfirmReset(false)}>
                    Keep my folio
                  </button>
                </div>
              ) : (
                <button type="button" className="btn btn--ghost btn--sm" onClick={handleReset}>
                  <Trash2 size={15} aria-hidden="true" /> Reset progress
                </button>
              )}
            </div>
          </div>

          {dataMessage ? (
            <p className={`data-message data-message--${dataMessage.tone}`} role="status">
              {dataMessage.tone === 'ok' ? <ShieldCheck size={16} aria-hidden="true" /> : null}
              {dataMessage.text}
            </p>
          ) : null}
        </section>
      </main>
      <Footer />
    </div>
  );
}
