import { useApiData } from '../hooks/useApiData.js';

type Activity = { type: string; minutes: number; points: number };
type ActivityResponse = { activities: Activity[] };

export default function Activities() {
  const { data, loading, error } = useApiData<ActivityResponse>('/api/activities');

  return (
    <section className="card">
      <div className="card-body">
        <h2 className="h4">Activities</h2>
        <p>Track student activity minutes and points.</p>
        {loading && <p role="status">Loading activities...</p>}
        {error && <p role="alert">Unable to load activities: {error}</p>}
        {!loading && !error && data?.activities.length === 0 && <p>No activities yet.</p>}
        {!loading && !error && data && data.activities.length > 0 && (
          <ul className="list-group">
            {data.activities.map((activity, index) => (
              <li className="list-group-item" key={`${activity.type}-${activity.minutes}-${index}`}>
                {activity.type}: {activity.minutes} minutes, {activity.points} points
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
