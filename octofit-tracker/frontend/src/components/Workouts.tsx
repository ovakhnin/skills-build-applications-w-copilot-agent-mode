import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type WorkoutSuggestion = {
  title: string;
  focus?: string;
  minutes?: number;
  difficulty?: string;
  reason: string;
};
type WorkoutResponse = { suggestions: WorkoutSuggestion[] };
const demoUserEmail = 'mona@example.com';

export default function Workouts() {
  const path = `/api/workouts/suggestions/${encodeURIComponent(demoUserEmail)}`;
  const [data, setData] = useState<WorkoutResponse>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    getJson<WorkoutResponse>(path)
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
  }, [path]);

  return (
    <section className="card">
      <div className="card-body">
        <h2 className="h4">Workout suggestions</h2>
        <p>Recommend workouts from activity patterns.</p>
        {loading && <p role="status">Loading workout suggestions...</p>}
        {error && <p role="alert">Unable to load workout suggestions: {error}</p>}
        {!loading && !error && data?.suggestions.length === 0 && <p>No workout suggestions yet.</p>}
        {!loading && !error && data && data.suggestions.length > 0 && (
          <ul className="list-group">
            {data.suggestions.map((workout, index) => {
              const details = [workout.focus, workout.minutes ? `${workout.minutes} minutes` : undefined, workout.difficulty]
                .filter(Boolean)
                .join(' - ');
              return (
                <li className="list-group-item" key={`${workout.title}-${index}`}>
                  <h3 className="h6">{workout.title}</h3>
                  {details && <p>{details}</p>}
                  <p className="mb-0">{workout.reason}</p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
