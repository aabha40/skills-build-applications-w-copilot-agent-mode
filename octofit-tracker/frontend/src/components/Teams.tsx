import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Team = {
  name: string;
  members?: Array<string | { name: string }>;
};

export default function Teams() {
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    getJson<{ teams: Team[] }>('/api/teams')
      .then(({ teams: fetchedTeams }) => {
        if (!cancelled) setTeams(fetchedTeams);
      })
      .catch((requestError: unknown) => {
        if (!cancelled) {
          setError(
            requestError instanceof Error
              ? `Unable to load teams: ${requestError.message}`
              : 'Unable to load teams.',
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
        <h2 className="h4">Teams</h2>
        {loading && <p role="status">Loading teams...</p>}
        {!loading && error && <p role="alert">{error}</p>}
        {!loading && !error && teams.length === 0 && <p>No teams yet.</p>}
        {!loading && !error && teams.length > 0 && (
          <ul className="list-group">
            {teams.map((team, index) => (
              <li className="list-group-item" key={`${team.name}-${index}`}>
                <h3 className="h5">{team.name}</h3>
                <p className="mb-0">
                  Members: {team.members?.length
                    ? team.members.map((member) => typeof member === 'string' ? member : member.name).join(', ')
                    : 'No members'}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
