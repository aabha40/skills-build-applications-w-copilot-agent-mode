import { Activity, Team, User, Workout } from '../models/index.js';
import { isValidObjectId } from 'mongoose';

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(_input: unknown) {
  if (!_input || typeof _input !== 'object' || Array.isArray(_input)) {
    throw Object.assign(new Error('Activity input is required'), { status: 400 });
  }

  const input = _input as Record<string, unknown>;
  const { userId, teamId, type, minutes } = input;

  if (
    typeof userId !== 'string' ||
    typeof teamId !== 'string' ||
    typeof type !== 'string' ||
    type.trim().length === 0 ||
    typeof minutes !== 'number'
  ) {
    throw Object.assign(new Error('userId, teamId, type, and minutes are required'), { status: 400 });
  }

  if (!isValidObjectId(userId) || !isValidObjectId(teamId)) {
    throw Object.assign(new Error('userId and teamId must be valid ObjectIds'), { status: 400 });
  }

  if (!Number.isFinite(minutes) || minutes <= 0) {
    throw Object.assign(new Error('minutes must be a positive number'), { status: 400 });
  }

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);

  if (!user) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }
  if (!team) {
    throw Object.assign(new Error('Team not found'), { status: 404 });
  }

  return Activity.create({
    user: userId,
    team: teamId,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(_input: unknown) {
  if (!_input || typeof _input !== 'object' || Array.isArray(_input)) {
    throw Object.assign(new Error('Team input is required'), { status: 400 });
  }

  const input = _input as Record<string, unknown>;
  const { name, mascot, members } = input;

  if (
    typeof name !== 'string' ||
    name.trim().length === 0 ||
    typeof mascot !== 'string' ||
    mascot.trim().length === 0
  ) {
    throw Object.assign(new Error('name and mascot are required'), { status: 400 });
  }

  if (members !== undefined && !Array.isArray(members)) {
    throw Object.assign(new Error('members must be an array'), { status: 400 });
  }

  const memberIds = members === undefined ? [] : members;
  if (memberIds.some((memberId) => typeof memberId !== 'string' || !isValidObjectId(memberId))) {
    throw Object.assign(new Error('members must contain valid ObjectIds'), { status: 400 });
  }

  const referencedUsers = await Promise.all(
    (memberIds as string[]).map((memberId) => User.findById(memberId).lean()),
  );
  if (referencedUsers.some((user) => !user)) {
    throw Object.assign(new Error('One or more team users were not found'), { status: 404 });
  }

  return Team.create({
    name: name.trim(),
    mascot: mascot.trim(),
    members: memberIds,
  });
}

export async function getLeaderboard() {
  const [teams, activities] = await Promise.all([
    Team.find().lean(),
    Activity.find().lean(),
  ]);

  const pointsByTeam = new Map<string, number>();
  for (const activity of activities) {
    const teamId = activity.team.toString();
    pointsByTeam.set(teamId, (pointsByTeam.get(teamId) ?? 0) + activity.points);
  }

  return teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: pointsByTeam.get(team._id.toString()) ?? 0,
      rank: 0,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((entry, index) => ({
      ...entry,
      rank: index + 1,
    }));
}

export async function suggestWorkouts(_userEmail: string) {
  const user = await User.findOne({ email: _userEmail }).lean();
  if (!user) {
    throw Object.assign(new Error('User not found'), { status: 404 });
  }

  const [activities, workouts] = await Promise.all([
    Activity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(10).lean(),
    Workout.find().lean(),
  ]);
  const activityFocus = new Set(
    activities.map(({ type }) => {
      const normalizedType = type.toLowerCase();
      if (['run', 'running', 'cycle', 'cycling', 'walk', 'walking'].includes(normalizedType)) {
        return 'endurance';
      }
      if (['strength', 'weights', 'weight training'].includes(normalizedType)) {
        return 'strength';
      }
      if (['yoga', 'stretch', 'stretching', 'mobility'].includes(normalizedType)) {
        return 'mobility';
      }
      return normalizedType;
    }),
  );
  const fitnessGoal = user.fitnessGoal.toLowerCase();

  return workouts
    .map((workout) => {
      const matchesGoal = workout.focus.toLowerCase() === fitnessGoal;
      const matchesActivity = activityFocus.has(workout.focus.toLowerCase());
      return { workout, matchesGoal, matchesActivity };
    })
    .filter(({ matchesGoal, matchesActivity }) => matchesGoal || matchesActivity)
    .map(({ workout, matchesGoal, matchesActivity }) => ({
      title: workout.title,
      focus: workout.focus,
      minutes: workout.minutes,
      difficulty: workout.difficulty,
      reason: matchesGoal && matchesActivity
        ? `Matches your ${fitnessGoal} goal and recent activity.`
        : matchesGoal
          ? `Matches your ${fitnessGoal} fitness goal.`
          : `Matches your recent ${workout.focus} activity pattern.`,
    }));
}

export { User };
