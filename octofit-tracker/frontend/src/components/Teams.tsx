import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type Team = { name: string; mascot?: string; members?: string[] };
type TeamResponse = { teams: Team[] };

export default function Teams() {
  const [data, setData] = useState<TeamResponse>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    getJson<TeamResponse>('/api/teams')
      .then((result) => {
        if (active) setData(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Unexpected API error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="card">
      <div className="card-body">
        <h2 className="h4">Teams</h2>
        <p>Manage teams and members.</p>
        {loading && <p role="status">Loading teams...</p>}
        {error && <p role="alert">Unable to load teams: {error}</p>}
        {!loading && !error && data?.teams.length === 0 && <p>No teams yet.</p>}
        {!loading && !error && data && data.teams.length > 0 && (
          <ul className="list-group">
            {data.teams.map((team, index) => (
              <li className="list-group-item" key={`${team.name}-${index}`}>
                {team.name}{team.mascot ? ` (${team.mascot})` : ''} - {team.members?.length ?? 0} members
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
