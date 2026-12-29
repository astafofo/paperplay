import { Link } from 'react-router-dom';
import { Check, Lock, Volume2, Music2, Wind, ArrowUpRight } from 'lucide-react';
import { Modal } from './Modal';
import { progressStore, useProgress } from '../lib/store';
import { THEMES } from '../lib/themes';
import { audioEngine } from '../lib/audio';

interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
}

function ToggleRow({
  icon,
  label,
  hint,
  checked,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="setting-row">
      <span className="setting-row__icon" aria-hidden="true">
        {icon}
      </span>
      <div className="setting-row__copy">
        <div className="setting-row__label">{label}</div>
        <div className="setting-row__hint">{hint}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className={`switch ${checked ? 'switch--on' : ''}`}
        onClick={() => {
          onChange(!checked);
          if (label === 'Sound effects') audioEngine.playSfx('tap');
        }}
      >
        <span className="switch__thumb" />
      </button>
    </div>
  );
}

export function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const state = useProgress();
  const { settings } = state;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Settings"
      subtitle="Tune the table to your liking. Every choice is remembered on this device."
      size="wide"
    >
      <div className="settings-grid">
        <section className="settings-section" aria-labelledby="settings-sound">
          <h3 id="settings-sound" className="settings-section__title">
            Sound &amp; motion
          </h3>
          <div className="settings-card">
            <ToggleRow
              icon={<Volume2 size={19} />}
              label="Sound effects"
              hint="Paper flips, soft thuds and small chimes."
              checked={settings.sound}
              onChange={(v) => progressStore.setSetting('sound', v)}
            />
            <ToggleRow
              icon={<Music2 size={19} />}
              label="Background music"
              hint="A quiet generative paper-harp loop."
              checked={settings.music}
              onChange={(v) => progressStore.setSetting('music', v)}
            />
            <div className="setting-row setting-row--stack">
              <div className="row" style={{ gap: '0.75rem' }}>
                <span className="setting-row__icon" aria-hidden="true">
                  <Wind size={19} />
                </span>
                <div className="setting-row__copy">
                  <div className="setting-row__label">Motion</div>
                  <div className="setting-row__hint">Reduce floating sheets, particles and screen shake.</div>
                </div>
              </div>
              <div className="seg" role="group" aria-label="Motion preference">
                {(
                  [
                    ['system', 'Match device'],
                    ['reduce', 'Reduce'],
                    ['off', 'Full'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className="seg__item"
                    aria-pressed={settings.reducedMotion === value}
                    onClick={() => progressStore.setSetting('reducedMotion', value)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="settings-section" aria-labelledby="settings-themes">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.7rem' }}>
            <h3 id="settings-themes" className="settings-section__title" style={{ margin: 0 }}>
              Paper stock
            </h3>
            <span className="faint" style={{ fontSize: '0.78rem' }}>
              {state.unlockedThemes.length} of {THEMES.length} unlocked
            </span>
          </div>
          <div className="theme-grid" role="radiogroup" aria-label="Paper stock theme">
            {THEMES.map((theme) => {
              const unlocked = state.unlockedThemes.includes(theme.id);
              const active = settings.theme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={!unlocked}
                  className={`theme-tile ${active ? 'theme-tile--active' : ''} ${!unlocked ? 'theme-tile--locked' : ''}`}
                  onClick={() => {
                    if (!unlocked) return;
                    progressStore.setSetting('theme', theme.id);
                    audioEngine.playSfx('page');
                  }}
                  title={unlocked ? theme.blurb : theme.howTo}
                >
                  <span className="theme-tile__swatches" aria-hidden="true">
                    {theme.swatches.map((hex, i) => (
                      <span key={i} style={{ background: hex }} />
                    ))}
                  </span>
                  <span className="theme-tile__name">
                    {theme.name}
                    {active ? <Check size={14} aria-hidden="true" /> : null}
                    {!unlocked ? <Lock size={13} aria-hidden="true" /> : null}
                  </span>
                  <span className="theme-tile__hint">{unlocked ? theme.blurb : theme.howTo}</span>
                </button>
              );
            })}
          </div>
        </section>
      </div>
      <div className="settings-foot">
        <p>
          Progress, scores and themes are stored only in this browser. Nothing is uploaded.
        </p>
        <Link to="/folio" className="btn btn--paper btn--sm" onClick={onClose}>
          Open your folio <ArrowUpRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </Modal>
  );
}
