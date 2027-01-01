import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import {
  generateAssistantReply,
  generatePersonalizedRoadmap,
  generateSkillGapExplanation,
} from '../services/aiService.ts';
import { computeSkillGapAnalysis } from '../utils/skillGapEngine.ts';
import { db } from '../utils/store.ts';

function getStudentContext(userId: string) {
  const user = db.users.find((u) => u.id === userId)!;
  let profile = db.studentProfiles.find((p) => p.userId === userId);
  if (!profile) {
    profile = db.createDefaultStudentProfile(userId, user.fullName, user.email, false);
  }
  const role =
    db.careerRoles.find((r) => r.id === profile!.selectedCareerRoleId) || db.careerRoles[0];
  const results = db.assessmentResults.filter((r) => r.userId === userId);
  const gap = computeSkillGapAnalysis(profile, role, results, db.getCategoryMap());
  return { user, profile, role, results, gap };
}

// Skill Gap Analysis
export async function getSkillGap(req: AuthenticatedRequest, res: Response) {
  const { profile, role, gap } = getStudentContext(req.auth!.userId);
  return res.json({
    analysis: gap,
    careerRole: role,
    experienceLevel: profile.experienceLevel,
    availableHoursPerDay: profile.availableHoursPerDay,
  });
}

export async function explainSkillGapAI(req: AuthenticatedRequest, res: Response) {
  const { profile, gap } = getStudentContext(req.auth!.userId);
  const aiResult = await generateSkillGapExplanation(profile, gap);
  return res.json(aiResult);
}

// Learning Roadmaps
export async function listRoadmaps(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const roadmaps = db.learningRoadmaps
    .filter((rm) => rm.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return res.json({ roadmaps });
}

export async function createOrRegenerateRoadmap(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const { hoursPerDay, focusNote, replaceExisting } = req.body as {
    hoursPerDay?: number;
    focusNote?: string;
    replaceExisting?: boolean;
  };
  const { profile, role, gap } = getStudentContext(userId);
  if (hoursPerDay) {
    profile.availableHoursPerDay = Math.max(0.5, Math.min(12, hoursPerDay));
  }

  const roadmap = await generatePersonalizedRoadmap(
    userId,
    profile,
    role,
    gap,
    hoursPerDay,
    focusNote
  );

  if (replaceExisting) {
    db.learningRoadmaps = db.learningRoadmaps.filter(
      (rm) => !(rm.userId === userId && rm.careerRoleId === role.id)
    );
  }
  db.learningRoadmaps.push(roadmap);
  return res.status(201).json({ roadmap });
}

function recalcRoadmapCompletion(roadmap: (typeof db.learningRoadmaps)[number]) {
  const allTopics = roadmap.phases.flatMap((p) => p.topics);
  if (allTopics.length === 0) {
    roadmap.completionPercentage = 0;
    return;
  }
  const done = allTopics.filter((t) => t.completed).length;
  roadmap.completionPercentage = Math.round((done / allTopics.length) * 100);
}

export async function toggleRoadmapTopic(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const { roadmapId, topicId } = req.params;
  const roadmap = db.learningRoadmaps.find((rm) => rm.id === roadmapId);
  if (!roadmap) return res.status(404).json({ error: 'Roadmap not found.' });
  if (roadmap.userId !== userId && req.auth!.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden.' });
  }

  let toggled = false;
  let nowCompleted = false;
  let topicTitle = '';

  for (const phase of roadmap.phases) {
    const topic = phase.topics.find((t) => t.id === topicId);
    if (topic) {
      topic.completed = !topic.completed;
      topic.completedAt = topic.completed ? new Date().toISOString() : undefined;
      nowCompleted = topic.completed;
      topicTitle = topic.title;
      toggled = true;
      break;
    }
  }
  if (!toggled) return res.status(404).json({ error: 'Topic not found.' });

  recalcRoadmapCompletion(roadmap);
  roadmap.updatedAt = new Date().toISOString();

  // Update progress log
  if (nowCompleted) {
    const progress = db.ensureProgress(userId);
    const todayStr = new Date().toISOString().slice(0, 10);
    const existingLog = progress.dailyLogs.find((l) => l.date === todayStr);
    if (existingLog) {
      existingLog.topicsCompleted += 1;
      existingLog.minutesLearned += 30;
      existingLog.note = `${existingLog.note}; Completed topic: ${topicTitle}`;
    } else {
      progress.dailyLogs.push({
        id: db.newId('log'),
        date: todayStr,
        minutesLearned: 30,
        topicsCompleted: 1,
        note: `Completed topic: ${topicTitle}`,
      });
    }
    progress.totalMinutesLearned += 30;
    progress.currentStreakDays = Math.max(progress.currentStreakDays, 1);
    progress.longestStreakDays = Math.max(progress.longestStreakDays, progress.currentStreakDays);
    progress.updatedAt = new Date().toISOString();
  }

  return res.json({ roadmap });
}

export async function addCustomRoadmapTopic(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const { roadmapId, phaseId } = req.params;
  const { title, description, skillName, estimatedHours, assignment } = req.body;

  const roadmap = db.learningRoadmaps.find((rm) => rm.id === roadmapId);
  if (!roadmap) return res.status(404).json({ error: 'Roadmap not found.' });
  if (roadmap.userId !== userId) return res.status(403).json({ error: 'Forbidden.' });

  const phase = roadmap.phases.find((p) => p.id === phaseId);
  if (!phase) return res.status(404).json({ error: 'Phase not found.' });

  phase.topics.push({
    id: db.newId('top'),
    title: String(title).trim(),
    description: String(description || 'Custom learning topic added to your roadmap.').trim(),
    skillName: String(skillName || 'General').trim(),
    estimatedHours: Math.max(1, Number(estimatedHours) || 4),
    resources: [],
    assignment: String(assignment || 'Document key takeaways and build a small demo.').trim(),
    completed: false,
  });

  recalcRoadmapCompletion(roadmap);
  roadmap.updatedAt = new Date().toISOString();
  return res.status(201).json({ roadmap });
}

export async function deleteRoadmapTopic(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const { roadmapId, topicId } = req.params;
  const roadmap = db.learningRoadmaps.find((rm) => rm.id === roadmapId);
  if (!roadmap) return res.status(404).json({ error: 'Roadmap not found.' });
  if (roadmap.userId !== userId) return res.status(403).json({ error: 'Forbidden.' });

  for (const phase of roadmap.phases) {
    phase.topics = phase.topics.filter((t) => t.id !== topicId);
  }
  recalcRoadmapCompletion(roadmap);
  roadmap.updatedAt = new Date().toISOString();
  return res.json({ roadmap });
}

export async function deleteRoadmap(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const { roadmapId } = req.params;
  const roadmap = db.learningRoadmaps.find((rm) => rm.id === roadmapId);
  if (!roadmap) return res.status(404).json({ error: 'Roadmap not found.' });
  if (roadmap.userId !== userId) return res.status(403).json({ error: 'Forbidden.' });
  db.learningRoadmaps = db.learningRoadmaps.filter((rm) => rm.id !== roadmapId);
  return res.json({ message: 'Roadmap deleted.' });
}

// Progress Tracking
export async function getProgress(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const progress = db.ensureProgress(userId);
  const roadmaps = db.learningRoadmaps.filter((rm) => rm.userId === userId);

  const allTopics = roadmaps.flatMap((rm) =>
    rm.phases.flatMap((ph) =>
      ph.topics.map((t) => ({
        ...t,
        roadmapTitle: rm.title,
        phaseTitle: ph.title,
      }))
    )
  );
  const completedTopics = allTopics.filter((t) => t.completed);
  const pendingTopics = allTopics.filter((t) => !t.completed);
  const overallRoadmapCompletion =
    allTopics.length > 0 ? Math.round((completedTopics.length / allTopics.length) * 100) : 0;

  // Build weekly chart (last 7 days)
  const weeklySeries = [];
  const today = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const log = progress.dailyLogs.find((l) => l.date === key);
    weeklySeries.push({
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      date: key,
      minutes: log?.minutesLearned || 0,
      topics: log?.topicsCompleted || 0,
    });
  }

  // Monthly aggregate (last 4 weeks)
  const monthlySeries = [0, 1, 2, 3].reverse().map((wIdx) => {
    let minutes = 0;
    let topics = 0;
    for (let day = wIdx * 7; day < (wIdx + 1) * 7; day++) {
      const d = new Date(today);
      d.setDate(today.getDate() - day);
      const key = d.toISOString().slice(0, 10);
      const log = progress.dailyLogs.find((l) => l.date === key);
      if (log) {
        minutes += log.minutesLearned;
        topics += log.topicsCompleted;
      }
    }
    return {
      label: `Week ${4 - wIdx}`,
      minutes,
      hours: Math.round((minutes / 60) * 10) / 10,
      topics,
    };
  });

  return res.json({
    progress: {
      ...progress,
      dailyLogs: [...progress.dailyLogs].sort((a, b) => b.date.localeCompare(a.date)),
    },
    weeklySeries,
    monthlySeries,
    completedCount: completedTopics.length,
    pendingCount: pendingTopics.length,
    completedTopics: completedTopics.slice(0, 12),
    pendingTopics: pendingTopics.slice(0, 12),
    overallRoadmapCompletion,
  });
}

export async function logLearningActivity(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const { date, minutesLearned, topicsCompleted, note } = req.body as {
    date?: string;
    minutesLearned: number;
    topicsCompleted?: number;
    note: string;
  };
  const progress = db.ensureProgress(userId);
  const targetDate = date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : new Date().toISOString().slice(0, 10);

  const existing = progress.dailyLogs.find((l) => l.date === targetDate);
  const mins = Math.max(5, Math.min(720, Math.round(minutesLearned)));
  const tops = Math.max(0, Math.min(20, Math.round(topicsCompleted || 0)));

  if (existing) {
    existing.minutesLearned += mins;
    existing.topicsCompleted += tops;
    existing.note = note.trim();
  } else {
    progress.dailyLogs.push({
      id: db.newId('log'),
      date: targetDate,
      minutesLearned: mins,
      topicsCompleted: tops,
      note: note.trim(),
    });
  }
  progress.totalMinutesLearned += mins;

  // Recalculate streak
  const sortedDates = new Set(progress.dailyLogs.filter((l) => l.minutesLearned > 0).map((l) => l.date));
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 60; i++) {
    const key = cursor.toISOString().slice(0, 10);
    if (sortedDates.has(key)) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else if (i === 0) {
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  progress.currentStreakDays = streak;
  progress.longestStreakDays = Math.max(progress.longestStreakDays, streak);
  progress.updatedAt = new Date().toISOString();

  return res.status(201).json({ progress });
}

// Resources
export async function getResources(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const { skillId, type, onlyGaps, search } = req.query;
  const { gap } = getStudentContext(userId);
  const gapSkillIds = new Set(
    [...gap.missingSkills, ...gap.weakSkills, ...gap.needsImprovementSkills].map((s) => s.skillId)
  );

  let items = db.learningResources.map((r) => ({
    ...r,
    matchesGap: gapSkillIds.has(r.skillId),
  }));

  if (typeof skillId === 'string' && skillId) {
    items = items.filter((r) => r.skillId === skillId);
  }
  if (typeof type === 'string' && type && type !== 'All') {
    items = items.filter((r) => r.type === type);
  }
  if (onlyGaps === 'true') {
    items = items.filter((r) => r.matchesGap);
  }
  if (typeof search === 'string' && search.trim()) {
    const q = search.trim().toLowerCase();
    items = items.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.skillName.toLowerCase().includes(q) ||
        r.provider.toLowerCase().includes(q)
    );
  }

  // Prioritize gap-matching resources first
  items.sort((a, b) => Number(b.matchesGap) - Number(a.matchesGap));

  return res.json({ resources: items, gapSkillCount: gapSkillIds.size });
}

// AI Assistant Chat
export async function getChatHistory(req: AuthenticatedRequest, res: Response) {
  const chat = db.ensureChatHistory(req.auth!.userId);
  return res.json({ messages: chat.messages });
}

export async function sendChatMessage(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const { message } = req.body as { message: string };
  const { profile, role, gap } = getStudentContext(userId);
  const chat = db.ensureChatHistory(userId);

  const userEntry = {
    id: db.newId('msg'),
    role: 'user' as const,
    content: message.trim(),
    createdAt: new Date().toISOString(),
  };
  chat.messages.push(userEntry);

  const gapSummary = `Readiness ${gap.overallReadinessPercentage}%. Missing: ${gap.missingSkills.map((s) => s.skillName).join(', ') || 'none'}. Weak: ${gap.weakSkills.map((s) => s.skillName).join(', ') || 'none'}.`;
  const aiResp = await generateAssistantReply(message.trim(), profile, chat.messages.slice(0, -1), role.title, gapSummary);

  const assistantEntry = {
    id: db.newId('msg'),
    role: 'assistant' as const,
    content: aiResp.content,
    aiMode: aiResp.aiMode,
    createdAt: new Date().toISOString(),
  };
  chat.messages.push(assistantEntry);
  chat.updatedAt = new Date().toISOString();

  return res.json({
    reply: assistantEntry,
    messages: chat.messages,
  });
}

export async function clearChatHistory(req: AuthenticatedRequest, res: Response) {
  const chat = db.ensureChatHistory(req.auth!.userId);
  chat.messages = [];
  chat.updatedAt = new Date().toISOString();
  return res.json({ messages: [] });
}
