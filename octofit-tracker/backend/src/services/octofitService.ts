import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

type InputRecord = Record<string, unknown>;

function requestError(message: string, status = 400) {
  return Object.assign(new Error(message), { status });
}

function asRecord(input: unknown): InputRecord {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw requestError('Request body must be an object');
  }
  return input as InputRecord;
}

function requiredText(value: unknown, field: string) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw requestError(`${field} is required`);
  }
  return value.trim();
}

function objectId(value: unknown, field: string) {
  if (typeof value !== 'string' || !mongoose.Types.ObjectId.isValid(value)) {
    throw requestError(`${field} must be a valid ID`);
  }
  return new mongoose.Types.ObjectId(value);
}

function activityFocus(type: string) {
  const normalizedType = type.toLowerCase();
  if (normalizedType.includes('strength')) return 'strength';
  if (['run', 'running', 'cycle', 'cycling', 'bike', 'swim', 'swimming'].some((kind) => normalizedType.includes(kind))) return 'endurance';
  if (['walk', 'walking', 'yoga', 'stretch', 'mobility'].some((kind) => normalizedType.includes(kind))) return 'mobility';
  return undefined;
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  const body = asRecord(input);
  const userId = objectId(body.userId, 'userId');
  const teamId = objectId(body.teamId, 'teamId');
  const type = requiredText(body.type, 'type');
  const minutes = body.minutes;
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) {
    throw requestError('minutes must be a positive number');
  }

  const [user, team] = await Promise.all([User.findById(userId), Team.findById(teamId)]);
  if (!user) throw requestError('User not found', 404);
  if (!team) throw requestError('Team not found', 404);

  return Activity.create({ user: user._id, team: team._id, type, minutes, points: minutes, occurredAt: new Date() });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  const body = asRecord(input);
  const name = requiredText(body.name, 'name');
  const mascot = requiredText(body.mascot, 'mascot');
  const memberIds = body.members ?? [];
  if (!Array.isArray(memberIds)) throw requestError('members must be an array');
  const uniqueMemberIds = [...new Set(memberIds.map((id) => objectId(id, 'member ID').toString()))];
  const members = uniqueMemberIds.length > 0
    ? await User.find({ _id: { $in: uniqueMemberIds } }).select('_id').lean()
    : [];
  if (members.length !== uniqueMemberIds.length) throw requestError('One or more team members were not found', 404);

  return Team.create({ name, mascot, members: members.map((member) => member._id) });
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
    .map((team) => ({ teamName: team.name, totalPoints: pointsByTeam.get(team._id.toString()) ?? 0 }))
    .sort((left, right) => right.totalPoints - left.totalPoints)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail.trim().toLowerCase() }).lean();
  if (!user) throw requestError('User not found', 404);

  const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).select('type').lean();
  const recentFocus = recentActivity ? activityFocus(recentActivity.type) : undefined;
  const goalFocus = user.fitnessGoal.trim().toLowerCase();
  const workouts = await Workout.find().lean();
  const primaryFocus = recentFocus && workouts.some((workout) => workout.focus.toLowerCase() === recentFocus)
    ? recentFocus
    : goalFocus;
  return workouts
    .sort((left, right) => Number(right.focus.toLowerCase() === primaryFocus) - Number(left.focus.toLowerCase() === primaryFocus))
    .map((workout) => ({
      ...workout,
      reason: workout.focus.toLowerCase() === recentFocus && recentActivity
        ? `Recommended based on your recent ${recentActivity.type} activity.`
        : workout.focus.toLowerCase() === goalFocus
          ? `Recommended to support your ${user.fitnessGoal} fitness goal.`
          : `A varied workout to complement your ${user.fitnessGoal} fitness goal.`,
    }));
}

export { User };
