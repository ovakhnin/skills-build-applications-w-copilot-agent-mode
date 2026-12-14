import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function badRequest(message: string, status = 400) {
  return Object.assign(new Error(message), { status });
}

function isRequestBody(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function storedText(value: unknown, field: string) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Stored ${field} must be a non-empty string`);
  }
  return value.trim();
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRequestBody(input)) throw badRequest('Request body must be an object');

  const { userId, teamId, type, minutes } = input;
  if (typeof userId !== 'string' || !mongoose.Types.ObjectId.isValid(userId)) {
    throw badRequest('userId must be a valid ID');
  }
  if (typeof teamId !== 'string' || !mongoose.Types.ObjectId.isValid(teamId)) {
    throw badRequest('teamId must be a valid ID');
  }
  if (typeof type !== 'string' || type.trim().length === 0) {
    throw badRequest('type is required');
  }
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes <= 0) {
    throw badRequest('minutes must be a positive number');
  }

  const [user, team] = await Promise.all([
    User.findById(userId).select('_id'),
    Team.findById(teamId).select('_id'),
  ]);
  if (!user) throw badRequest('User not found', 404);
  if (!team) throw badRequest('Team not found', 404);

  return Activity.create({
    user: user._id,
    team: team._id,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!isRequestBody(input)) throw badRequest('Request body must be an object');
  const { name, mascot } = input;
  if (typeof name !== 'string' || name.trim().length === 0) {
    throw badRequest('name is required');
  }
  if (mascot !== undefined && (typeof mascot !== 'string' || mascot.trim().length === 0)) {
    throw badRequest('mascot must be a non-empty string');
  }

  const submittedMembers = input.members ?? [];
  if (!Array.isArray(submittedMembers)) throw badRequest('members must be an array');
  const memberIds = submittedMembers.map((memberId) => {
    if (typeof memberId !== 'string' || !mongoose.Types.ObjectId.isValid(memberId)) {
      throw badRequest('Every member must have a valid ID');
    }
    return memberId;
  });
  const uniqueMemberIds = [...new Set(memberIds)];
  const members = uniqueMemberIds.length > 0
    ? await User.find({ _id: { $in: uniqueMemberIds } }).select('_id').lean()
    : [];
  if (members.length !== uniqueMemberIds.length) throw badRequest('One or more team members were not found', 404);

  return Team.create({
    name: name.trim(),
    ...(mascot === undefined ? {} : { mascot: mascot.trim() }),
    members: members.map((member) => member._id),
  });
}

export async function getLeaderboard() {
  const [teams, pointTotals] = await Promise.all([
    Team.find().select('name').lean(),
    Activity.aggregate<{ _id: mongoose.Types.ObjectId; totalPoints: number }>([
      { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    ]),
  ]);
  const pointsByTeam = new Map(pointTotals.map(({ _id, totalPoints }) => [_id.toString(), totalPoints]));
  return teams
    .map((team) => ({
      teamName: storedText(team.name, 'team name'),
      totalPoints: pointsByTeam.get(team._id.toString()) ?? 0,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

function focusForActivity(type: string) {
  const normalizedType = type.toLowerCase();
  if (['run', 'running', 'cycle', 'cycling', 'bike', 'swim', 'swimming'].some((kind) => normalizedType.includes(kind))) return 'endurance';
  if (['strength', 'resistance', 'weight'].some((kind) => normalizedType.includes(kind))) return 'strength';
  if (['walk', 'walking', 'yoga', 'stretch', 'mobility'].some((kind) => normalizedType.includes(kind))) return 'mobility';
  return undefined;
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail.trim().toLowerCase() }).lean();
  if (!user) throw badRequest('User not found', 404);

  const [recentActivity, workouts] = await Promise.all([
    Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).select('type').lean(),
    Workout.find().lean(),
  ]);
  const recentActivityType = typeof recentActivity?.type === 'string' ? recentActivity.type : undefined;
  const recentFocus = recentActivityType ? focusForActivity(recentActivityType) : undefined;
  const fitnessGoal = typeof user.fitnessGoal === 'string' ? user.fitnessGoal.trim() : '';
  const goalFocus = fitnessGoal.toLowerCase() || undefined;
  const suggestions = workouts.map((workout) => ({
    workout,
    focus: storedText(workout.focus, 'workout focus').toLowerCase(),
  }));
  const hasRecentMatch = recentFocus && suggestions.some(({ focus }) => focus === recentFocus);
  const preferredFocus = hasRecentMatch ? recentFocus : goalFocus;

  return suggestions
    .sort((left, right) =>
      Number(right.focus === preferredFocus) - Number(left.focus === preferredFocus),
    )
    .map(({ workout, focus }) => ({
      ...workout,
      reason: focus === recentFocus && recentActivityType
        ? `Recommended based on your recent ${recentActivityType} activity.`
        : focus === goalFocus && fitnessGoal
          ? `Recommended to support your ${fitnessGoal} fitness goal.`
          : `A varied workout to complement your ${fitnessGoal || 'fitness'} goal.`,
    }));
}

export { User };
