import type { GameId } from '../games/catalog';
import type { GameProgress, ProgressState } from './types';

export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('en-IN');
}

export function formatScoreLabel(gameId: GameId, score: number): string {
  switch (gameId) {
    case 'dash':
      return `${formatNumber(score)} m`;
    case 'match':
    case 'blocks':
    case 'flight':
    case 'maze':
    case 'stack':
    case 'golf':
    case 'chess':
      return `${formatNumber(score)} pts`;
  }
}

export function formatBest(gameId: GameId, game?: GameProgress): string {
  if (!game || (game.bestScore <= 0 && !game.bestLabel)) return 'Not yet played';
  return game.bestLabel || formatScoreLabel(gameId, game.bestScore);
}

export function formatClock(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function formatMinutes(totalSeconds: number): string {
  if (totalSeconds < 60) return `${Math.round(totalSeconds)}s`;
  const minutes = Math.round(totalSeconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
}

export function timeAgo(timestamp: number, now = Date.now()): string {
  if (!timestamp) return 'Never';
  const diff = Math.max(0, now - timestamp);
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hr ago`;
  const days = Math.floor(hr / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function starred(n: number, max = 3): string {
  return '★'.repeat(Math.max(0, Math.min(max, n))) + '☆'.repeat(Math.max(0, max - n));
}

export function progressSummary(state: ProgressState): {
  played: number;
  favorites: number;
  achievements: number;
} {
  const played = Object.values(state.games).filter((g) => g && g.plays > 0).length;
  return { played, favorites: state.favorites.length, achievements: Object.keys(state.achievements).length };
}
