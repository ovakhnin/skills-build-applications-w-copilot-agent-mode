import { useApiData } from '../hooks/useApiData.js';

type Team = { name: string; mascot?: string; members?: string[] };
type TeamResponse = { teams: Team[] };

export default function Teams() {
  const { data, loading, error } = useApiData<TeamResponse>('/api/teams');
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
