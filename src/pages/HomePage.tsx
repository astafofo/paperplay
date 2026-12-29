import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpenText,
  Clock3,
  Heart,
  Play,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { SiteHeader } from '../components/SiteHeader';
import { Footer } from '../components/Footer';
import { OrigamiHero } from '../components/OrigamiHero';
import { GameArtwork } from '../components/GameArtwork';
import {
  GAME_BY_ID,
  GAME_CATALOG,
  GAME_IDS,
  type CatalogGame,
  type GameCategory,
  type GameId,
} from '../games/catalog';
import { progressStore, useProgress } from '../lib/store';
import { ACHIEVEMENT_COUNT } from '../lib/achievements';
import { THEMES } from '../lib/themes';
import { formatBest, formatMinutes, timeAgo } from '../lib/format';
import { useEffectiveReducedMotion, usePageTitle, useSfx } from '../lib/hooks';
import '../styles/home.css';

type Filter = 'All' | GameCategory;
const FILTERS: Filter[] = ['All', 'Puzzle', 'Arcade', 'Strategy'];

const CARD_CLASS: Record<GameId, string> = {
  match: 'game-card--match',
  blocks: 'game-card--blocks',
  dash: 'game-card--dash',
  flight: 'game-card--flight',
  maze: 'game-card--maze',
  stack: 'game-card--stack',
  chess: 'game-card--chess',
  golf: 'game-card--golf',
};

function EmptyTable() {
  return (
    <svg viewBox="0 0 300 176" className="empty-table" aria-hidden="true">
      <ellipse cx="150" cy="154" rx="126" ry="12" fill="var(--ink)" opacity="0.08" />
      <g transform="rotate(-4 150 94)">
        <rect x="58" y="30" width="184" height="120" rx="6" fill="var(--paper-soft)" stroke="var(--ink)" strokeWidth="2" strokeDasharray="7 6" opacity="0.85" />
        <polygon points="202,30 242,30 242,68" fill="var(--c-honey)" stroke="var(--ink)" strokeWidth="1.8" strokeLinejoin="round" />
        <polygon points="202,30 242,68 202,68" fill="var(--paper-deep)" opacity="0.7" />
      </g>
      <g transform="translate(108 58) rotate(-8)">
        <polygon points="10,28 20,20 58,52 48,60" fill="var(--coral)" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
        <polygon points="48,60 58,52 66,60 54,66" fill="var(--c-honey)" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
      </g>
      <g transform="translate(168 82)">
        <polygon points="0,20 18,0 44,12 28,32" fill="var(--c-sage)" stroke="var(--ink)" strokeWidth="2" strokeLinejoin="round" />
        <polygon points="18,0 44,12 30,14 16,10" fill="var(--c-sage-light, var(--sage-soft))" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
      </g>
      <path d="M86 128 q20 -10 42 -2 M188 126 q18 8 34 -2" fill="none" stroke="var(--ink)" strokeWidth="1.7" strokeLinecap="round" opacity="0.3" />
    </svg>
  );
}

function FeaturedGame() {
  const state = useProgress();
  const reduced = useEffectiveReducedMotion();
  const game = GAME_BY_ID.match;
  const progress = state.games[game.id];
  const best = formatBest(game.id, progress);

  return (
    <section id="featured" className="featured container" data-accent="coral" aria-labelledby="featured-title">
      <div className="section-head">
        <div>
          <span className="eyebrow">On the table · Featured game</span>
          <h2 id="featured-title" className="section-head__title">
            This week’s sheet
          </h2>
        </div>
        <p className="section-head__note">
          One game laid out like a magazine spread — rules, mood and all. No tutorial screens, just
          start playing.
        </p>
      </div>

      <motion.article
        className="feature-sheet"
        initial={reduced ? false : { opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.7, ease: [0.22, 0.8, 0.28, 1] }}
      >
        <div className="feature-sheet__art">
          <Link to={`/play/${game.id}`} className="feature-sheet__art-link" aria-label={`Play ${game.title}`}>
            <GameArtwork id={game.id} />
            <span className="feature-sheet__more">
              Open the table <ArrowUpRight size={16} aria-hidden="true" />
            </span>
          </Link>
          <span className="feature-sheet__plate">Plate {game.plate}</span>
          <span className="feature-sheet__tape tape" aria-hidden="true" style={{ top: '-12px', left: '38px', transform: 'rotate(-5deg)' }} />
          <div className="feature-sheet__caption">
            <span>Fig. 01</span> Folded animals, waiting to be paired.
          </div>
        </div>

        <div className="feature-sheet__body">
          <div className="feature-sheet__stamp stamp">Play</div>
          <span className="eyebrow">{game.category} · {game.duration} · {game.players}</span>
          <h3 className="feature-sheet__title">{game.title}</h3>
          <p className="feature-sheet__tagline">{game.tagline}</p>
          <p className="feature-sheet__desc">{game.description}</p>

          <ol className="feature-steps">
            {game.instructions.map((step, index) => (
              <li key={step}>
                <span className="feature-steps__num">{String(index + 1).padStart(2, '0')}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>

          <div className="feature-sheet__meta">
            <span>
              <Clock3 size={15} aria-hidden="true" /> {game.duration}
            </span>
            <span>
              <Sparkles size={15} aria-hidden="true" /> Three table sizes
            </span>
            <span>
              <Trophy size={15} aria-hidden="true" /> {progress?.plays ? `Best: ${best}` : 'No best yet'}
            </span>
          </div>

          <div className="feature-sheet__actions">
            <Link to={`/play/${game.id}`} className="btn btn--coral btn--lg">
              <Play size={18} fill="currentColor" aria-hidden="true" /> Play Paper Match
            </Link>
            <Link to="/folio" className="btn btn--ghost">
              See your folio <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </motion.article>
    </section>
  );
}

function GameCard({
  game,
  index,
  favorite,
  best,
  played,
  reduced,
}: {
  game: CatalogGame;
  index: number;
  favorite: boolean;
  best: string;
  played: boolean;
  reduced: boolean;
}) {
  const sfx = useSfx();
  const tilt = index % 2 === 0 ? '-0.35deg' : '0.3deg';

  return (
    <motion.article
      layout
      className={`game-card ${CARD_CLASS[game.id]}`}
      data-accent={game.accent}
      style={{ ['--tilt' as string]: tilt }}
      initial={reduced ? false : { opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      exit={reduced ? undefined : { opacity: 0, scale: 0.96, transition: { duration: 0.16 } }}
      transition={{ duration: 0.55, ease: [0.22, 0.8, 0.28, 1], delay: Math.min(index * 0.045, 0.28) }}
    >
      <div className="game-card__sheet">
        <Link to={`/play/${game.id}`} className="game-card__art-link" aria-label={`Play ${game.title}`}>
          <div className="game-card__art">
            <GameArtwork id={game.id} />
          </div>
          <span className="game-card__plate">Plate {game.plate}</span>
          <span className="game-card__fold" aria-hidden="true" />
        </Link>
        <button
          type="button"
          className={`game-card__fav ${favorite ? 'game-card__fav--on' : ''}`}
          aria-label={favorite ? `Remove ${game.title} from favourites` : `Add ${game.title} to favourites`}
          aria-pressed={favorite}
          onClick={() => {
            sfx(favorite ? 'tap' : 'select');
            progressStore.toggleFavorite(game.id);
          }}
        >
          <Heart size={17} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
        <div className="game-card__body">
          <div className="game-card__meta">
            <span>{game.category}</span>
            <span className="game-card__dot" aria-hidden="true" />
            <span>{game.duration}</span>
          </div>
          <h3 className="game-card__title">
            <Link to={`/play/${game.id}`}>{game.title}</Link>
          </h3>
          <p className="game-card__tagline">{game.tagline}</p>
          <div className="game-card__foot">
            <span className="game-card__best">
              {played ? (
                <>
                  <Trophy size={13} aria-hidden="true" /> Best <strong>{best}</strong>
                </>
              ) : (
                <>{game.players}</>
              )}
            </span>
            <span className="game-card__play">
              Play <ArrowUpRight size={16} aria-hidden="true" />
            </span>
          </div>
        </div>
      </div>
    </motion.article>
  );
}

function Collection() {
  const state = useProgress();
  const reduced = useEffectiveReducedMotion();
  const [filter, setFilter] = useState<Filter>('All');

  const counts = useMemo(() => {
    const map: Record<Filter, number> = { All: GAME_CATALOG.length, Puzzle: 0, Arcade: 0, Strategy: 0 };
    for (const game of GAME_CATALOG) map[game.category] += 1;
    return map;
  }, []);

  const visible = useMemo(
    () => (filter === 'All' ? GAME_CATALOG : GAME_CATALOG.filter((g) => g.category === filter)),
    [filter],
  );

  return (
    <section id="collection" className="collection container" aria-labelledby="collection-title">
      <div className="section-head section-head--collection">
        <div>
          <span className="eyebrow">The collection · Plates 01–08</span>
          <h2 id="collection-title" className="section-head__title">
            Eight sheets. <em>Pick one.</em>
          </h2>
        </div>
        <div className="collection__controls">
          <p className="section-head__note">
            Every game is its own little world, printed on the same paper. Filter by mood or browse
            the full stack.
          </p>
          <div className="seg collection__filters" role="group" aria-label="Filter games by category">
            {FILTERS.map((item) => (
              <button
                key={item}
                type="button"
                className="seg__item"
                aria-pressed={filter === item}
                onClick={() => setFilter(item)}
              >
                {item} <span className="collection__count">{counts[item]}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <motion.div layout className="gallery">
        <AnimatePresence mode="popLayout" initial={false}>
          {visible.map((game, index) => (
            <GameCard
              key={game.id}
              game={game}
              index={index}
              favorite={state.favorites.includes(game.id)}
              best={formatBest(game.id, state.games[game.id])}
              played={(state.games[game.id]?.plays ?? 0) > 0}
              reduced={reduced}
            />
          ))}
        </AnimatePresence>
      </motion.div>
    </section>
  );
}

function Shelf() {
  const state = useProgress();
  const sfx = useSfx();
  const playedCount = GAME_IDS.filter((id) => (state.games[id]?.plays ?? 0) > 0).length;
  const achievementCount = Object.keys(state.achievements).length;
  const unlockedThemes = state.unlockedThemes.length;
  const recent = state.recent.slice(0, 3);

  return (
    <section id="shelf" className="shelf container" aria-labelledby="shelf-title">
      <div className="section-head">
        <div>
          <span className="eyebrow">Your shelf · Kept in this browser</span>
          <h2 id="shelf-title" className="section-head__title">
            Come back to <em>your table.</em>
          </h2>
        </div>
        <p className="section-head__note">
          No sign-in, no cloud. High scores, favourites, achievements and paper stocks live quietly
          on this device.
        </p>
      </div>

      <div className="shelf__grid">
        <div className="shelf-panel sheet">
          <div className="shelf-panel__head">
            <h3>Recently played</h3>
            {state.recent.length > 0 ? (
              <Link to="/folio" className="text-link" style={{ fontSize: '0.82rem' }}>
                Full history <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            ) : null}
          </div>

          {recent.length === 0 ? (
            <div className="shelf-empty">
              <EmptyTable />
              <div>
                <h4>The table is set, nothing played yet.</h4>
                <p>Start with a quick game and it will appear here for your next visit.</p>
                <div className="row row--wrap">
                  <Link to="/play/match" className="btn btn--coral btn--sm" onClick={() => sfx('page')}>
                    <Play size={15} fill="currentColor" aria-hidden="true" /> Play Paper Match
                  </Link>
                  <Link to="/play/dash" className="btn btn--paper btn--sm">
                    Try Paper Dash
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <ul className="recent-list">
              {recent.map((entry) => {
                const game = GAME_BY_ID[entry.gameId];
                const progress = state.games[entry.gameId];
                return (
                  <li key={entry.gameId} className="recent-item" data-accent={game.accent}>
                    <Link to={`/play/${game.id}`} className="recent-item__thumb" tabIndex={-1} aria-hidden="true">
                      <GameArtwork id={game.id} />
                    </Link>
                    <div className="recent-item__info">
                      <span className="eyebrow eyebrow--plain" style={{ fontSize: '0.62rem' }}>
                        {game.category} · {timeAgo(entry.at)}
                      </span>
                      <h4>
                        <Link to={`/play/${game.id}`}>{game.title}</Link>
                      </h4>
                      <p>
                        {progress?.lastLabel || formatBest(game.id, progress)}
                        {progress?.bestScore ? ` · Best ${formatBest(game.id, progress)}` : ''}
                      </p>
                    </div>
                    <Link to={`/play/${game.id}`} className="btn btn--paper btn--sm recent-item__btn">
                      Play <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          {state.favorites.length > 0 ? (
            <div className="shelf-favourites">
              <span className="eyebrow eyebrow--plain" style={{ fontSize: '0.62rem' }}>
                Pinned to your shelf
              </span>
              <div className="row row--wrap" style={{ marginTop: '0.55rem' }}>
                {state.favorites.map((id) => {
                  const game = GAME_BY_ID[id];
                  return (
                    <Link
                      key={id}
                      to={`/play/${id}`}
                      className="favourite-pin"
                      data-accent={game.accent}
                      onClick={() => sfx('page')}
                    >
                      <Heart size={12} fill="currentColor" aria-hidden="true" />
                      {game.title}
                      <span className="favourite-pin__art" aria-hidden="true">
                        <GameArtwork id={id} />
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        <aside className="shelf-aside sheet" aria-label="Your progress at a glance">
          <div className="shelf-panel__head">
            <h3>At a glance</h3>
            <span className="stamp" style={{ '--stamp-color': 'var(--c-sage-deep)' } as CSSProperties}>
              Folio
            </span>
          </div>

          <dl className="stat-grid">
            <div>
              <dt>Games played</dt>
              <dd>
                {playedCount}
                <span>/ 8</span>
              </dd>
            </div>
            <div>
              <dt>Achievements</dt>
              <dd>
                {achievementCount}
                <span>/ {ACHIEVEMENT_COUNT}</span>
              </dd>
            </div>
            <div>
              <dt>At the table</dt>
              <dd className="stat-grid__time">
                {state.stats.totalSeconds >= 60 ? formatMinutes(state.stats.totalSeconds) : 'Just starting'}
              </dd>
            </div>
            <div>
              <dt>Paper stocks</dt>
              <dd>
                {unlockedThemes}
                <span>/ {THEMES.length}</span>
              </dd>
            </div>
          </dl>

          <div className="meter-list">
            <div className="meter">
              <div className="meter__row">
                <span>The collection</span>
                <span>{playedCount} of 8 played</span>
              </div>
              <div className="meter__track" role="progressbar" aria-valuemin={0} aria-valuemax={8} aria-valuenow={playedCount} aria-label="Games played">
                <span style={{ width: `${(playedCount / 8) * 100}%` }} />
              </div>
            </div>
            <div className="meter">
              <div className="meter__row">
                <span>Achievement press</span>
                <span>{achievementCount} of {ACHIEVEMENT_COUNT}</span>
              </div>
              <div className="meter__track" role="progressbar" aria-valuemin={0} aria-valuemax={ACHIEVEMENT_COUNT} aria-valuenow={achievementCount} aria-label="Achievements earned">
                <span style={{ width: `${(achievementCount / ACHIEVEMENT_COUNT) * 100}%` }} />
              </div>
            </div>
          </div>

          <div className="shelf-aside__foot">
            <Link to="/folio" className="btn btn--block">
              <BookOpenText size={17} aria-hidden="true" /> Open your folio
            </Link>
            <p>
              {state.favorites.length === 0
                ? 'Tap the heart on any game to pin it to your shelf.'
                : `${state.favorites.length} pinned ${state.favorites.length === 1 ? 'favourite' : 'favourites'} on your shelf.`}
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}

function Ticker() {
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker__track">
        {[0, 1].map((copy) => (
          <div className="ticker__group" key={copy}>
            <span>Eight original games</span>
            <i />
            <span>No accounts</span>
            <i />
            <span>No adverts</span>
            <i />
            <span>Free to play</span>
            <i />
            <span>Progress kept on this device</span>
            <i />
            <span>Puzzle · Arcade · Strategy</span>
            <i />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function HomePage() {
  usePageTitle('');
  return (
    <div className="home" data-accent="coral">
      <SiteHeader />
      <main id="main">
        <section className="hero container" aria-labelledby="hero-title">
          <motion.div
            className="hero__copy"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 0.8, 0.28, 1] }}
          >
            <div className="hero__kicker">
              <span className="eyebrow">PaperPlay · A folded game collection</span>
            </div>
            <h1 id="hero-title" className="hero__title">
              <span>Small games,</span>
              <span>
                <em>beautifully</em>
              </span>
              <span>folded.</span>
            </h1>
            <p className="hero__lede">
              Eight handcrafted browser games, cut from the same paper universe. Run a dusk valley,
              build a leaning tower, outwit a folded king — no downloads, no accounts, no noise.
            </p>
            <div className="hero__actions">
              <Link to="/play/match" className="btn btn--coral btn--lg">
                <Play size={19} fill="currentColor" aria-hidden="true" /> Play the featured game
              </Link>
              <a href="#collection" className="btn btn--paper btn--lg">
                Browse the collection <ArrowDown size={18} aria-hidden="true" />
              </a>
            </div>
            <dl className="hero__facts">
              <div>
                <dt>08</dt>
                <dd>original games</dd>
              </div>
              <div>
                <dt>06</dt>
                <dd>paper stocks</dd>
              </div>
              <div>
                <dt>00</dt>
                <dd>accounts needed</dd>
              </div>
            </dl>
          </motion.div>

          <motion.div
            className="hero__art"
            initial={{ opacity: 0, scale: 0.96, rotate: 1.5 }}
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            transition={{ duration: 0.9, ease: [0.22, 0.8, 0.28, 1], delay: 0.08 }}
          >
            <OrigamiHero />
            <div className="hero__caption">
              <span className="hero__caption-fig">Fig. 01</span>
              <span>The table, mid-fold</span>
            </div>
            <div className="hero__stamp">
              <span>8 games</span>
              <span>1 sheet</span>
            </div>
          </motion.div>
        </section>

        <Ticker />

        <FeaturedGame />
        <Collection />
        <Shelf />
      </main>
      <Footer />
    </div>
  );
}
