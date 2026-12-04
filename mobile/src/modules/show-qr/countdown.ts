export function formatCountdown(expiresAt: string, now: number): string {
  const ms = new Date(expiresAt).getTime() - now;
  if (ms <= 0) return 'Expired';
  // Tokens are capped at 10 years server-side; anything beyond ~5 years
  // effectively never expires for the user.
  const FIVE_YEARS_MS = 5 * 365 * 24 * 60 * 60 * 1000;
  if (ms >= FIVE_YEARS_MS) return 'Permanent';
  const minutes = Math.floor(ms / 60000);
  if (minutes >= 1440) {
    const days = Math.round(minutes / 1440);
    return `${days} day${days === 1 ? '' : 's'} left`;
  }
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours >= 1) {
    return `${hours}h ${String(remainingMinutes).padStart(2, '0')}m left`;
  }
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${String(remainingMinutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')} left`;
}
