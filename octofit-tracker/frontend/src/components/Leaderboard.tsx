import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type LeaderboardEntry = {
  teamName: string;
  totalPoints: number;
  rank: number;
};

export default function Leaderboard() {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    getJson<{ leaderboard: LeaderboardEntry[] }>('/api/leaderboard')
      .then(({ leaderboard: entries }) => {
        if (!cancelled) setLeaderboard(entries);
      })
      .catch((requestError: unknown) => {
        if (!cancelled) {
          setError(
            requestError instanceof Error
              ? `Unable to load leaderboard: ${requestError.message}`
              : 'Unable to load leaderboard.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section className="card">
      <div className="card-body">
        <h2 className="h4">Leaderboard</h2>
        {loading && <p role="status">Loading leaderboard...</p>}
        {!loading && error && <p role="alert">{error}</p>}
        {!loading && !error && leaderboard.length === 0 && <p>No leaderboard scores yet.</p>}
        {!loading && !error && leaderboard.length > 0 && (
          <ol className="list-group">
            {leaderboard.map((entry) => (
              <li className="list-group-item" key={`${entry.rank}-${entry.teamName}`}>
                Rank {entry.rank}: {entry.teamName} — {entry.totalPoints} points
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
