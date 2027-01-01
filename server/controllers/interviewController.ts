import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { evaluateInterviewAnswer, generateInterviewQuestion } from '../services/aiService.ts';
import type { DifficultyLevel } from '../types.ts';
import { computeSkillGapAnalysis } from '../utils/skillGapEngine.ts';
import { db } from '../utils/store.ts';

export interface InterviewTurn {
  id: string;
  question: string;
  focusArea: string;
  answer?: string;
  score?: number;
  strengths?: string[];
  improvements?: string[];
  sampleStrongAnswer?: string;
  aiMode?: 'live' | 'fallback';
}

export interface MockInterviewSession {
  id: string;
  userId: string;
  careerRoleTitle: string;
  interviewType: 'Technical' | 'Behavioral' | 'Mixed';
  difficulty: DifficultyLevel;
  turns: InterviewTurn[];
  averageScore: number | null;
  status: 'active' | 'completed';
  createdAt: string;
  updatedAt: string;
}

const interviewSessions: MockInterviewSession[] = [];

export async function listInterviewHistory(req: AuthenticatedRequest, res: Response) {
  const mine = interviewSessions
    .filter((s) => s.userId === req.auth!.userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return res.json({ sessions: mine });
}

export async function startMockInterview(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const { interviewType = 'Mixed', difficulty = 'Medium' } = req.body as {
    interviewType?: 'Technical' | 'Behavioral' | 'Mixed';
    difficulty?: DifficultyLevel;
  };

  const user = db.users.find((u) => u.id === userId)!;
  const profile =
    db.studentProfiles.find((p) => p.userId === userId) ||
    db.createDefaultStudentProfile(userId, user.fullName, user.email, false);
  const role = db.careerRoles.find((r) => r.id === profile.selectedCareerRoleId) || db.careerRoles[0];
  const results = db.assessmentResults.filter((r) => r.userId === userId);
  const gap = computeSkillGapAnalysis(profile, role, results, db.getCategoryMap());

  // Target the student's weakest/missing skills first
  const prioritySkills = [
    ...gap.weakSkills.map((s) => s.skillName),
    ...gap.missingSkills.map((s) => s.skillName),
    ...gap.needsImprovementSkills.map((s) => s.skillName),
  ];
  const targetSkill = prioritySkills[0] || role.requiredSkills[0]?.skillName || 'System Fundamentals';

  const generated = await generateInterviewQuestion({
    careerRoleTitle: role.title,
    targetSkill,
    interviewType,
    difficulty,
    previousQuestions: [],
  });

  const now = new Date().toISOString();
  const session: MockInterviewSession = {
    id: db.newId('int'),
    userId,
    careerRoleTitle: role.title,
    interviewType,
    difficulty,
    turns: [
      {
        id: db.newId('turn'),
        question: generated.question,
        focusArea: generated.focusArea,
        aiMode: generated.aiMode,
      },
    ],
    averageScore: null,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
  interviewSessions.push(session);

  return res.status(201).json({ session });
}

export async function submitMockInterviewAnswer(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const { sessionId } = req.params;
  const { answer, finishAfter } = req.body as { answer: string; finishAfter?: boolean };

  const session = interviewSessions.find((s) => s.id === sessionId);
  if (!session) return res.status(404).json({ error: 'Interview session not found.' });
  if (session.userId !== userId) return res.status(403).json({ error: 'Forbidden.' });

  const currentTurn = session.turns[session.turns.length - 1];
  if (!currentTurn || currentTurn.answer) {
    return res.status(400).json({ error: 'No pending question to answer in this session.' });
  }

  const evalResult = await evaluateInterviewAnswer({
    careerRoleTitle: session.careerRoleTitle,
    targetSkill: currentTurn.focusArea,
    question: currentTurn.question,
    answer: answer.trim(),
    difficulty: session.difficulty,
  });

  currentTurn.answer = answer.trim();
  currentTurn.score = evalResult.score;
  currentTurn.strengths = evalResult.strengths;
  currentTurn.improvements = evalResult.improvements;
  currentTurn.sampleStrongAnswer = evalResult.sampleStrongAnswer;
  currentTurn.aiMode = evalResult.aiMode;

  const scoredTurns = session.turns.filter((t) => typeof t.score === 'number');
  session.averageScore = Math.round(
    scoredTurns.reduce((sum, t) => sum + (t.score || 0), 0) / Math.max(1, scoredTurns.length)
  );

  // Stop after 4 questions or explicit finish
  if (finishAfter || session.turns.length >= 4) {
    session.status = 'completed';
    const progress = db.ensureProgress(userId);
    progress.totalMinutesLearned += 15;
    progress.updatedAt = new Date().toISOString();
  } else {
    const profile = db.studentProfiles.find((p) => p.userId === userId);
    const role = db.careerRoles.find((r) => r.title === session.careerRoleTitle) || db.careerRoles[0];
    const results = db.assessmentResults.filter((r) => r.userId === userId);
    const gap = profile
      ? computeSkillGapAnalysis(profile, role, results, db.getCategoryMap())
      : null;

    const pool = gap
      ? [
          ...gap.missingSkills.map((s) => s.skillName),
          ...gap.weakSkills.map((s) => s.skillName),
          ...role.requiredSkills.map((s) => s.skillName),
        ]
      : role.requiredSkills.map((s) => s.skillName);

    const uniquePool = Array.from(new Set(pool));
    const nextSkill = uniquePool[session.turns.length % uniquePool.length] || currentTurn.focusArea;

    const nextQ = await generateInterviewQuestion({
      careerRoleTitle: session.careerRoleTitle,
      targetSkill: nextSkill,
      interviewType: session.interviewType,
      difficulty: session.difficulty,
      previousQuestions: session.turns.map((t) => t.question),
    });

    session.turns.push({
      id: db.newId('turn'),
      question: nextQ.question,
      focusArea: nextQ.focusArea,
      aiMode: nextQ.aiMode,
    });
  }

  session.updatedAt = new Date().toISOString();
  return res.json({ session });
}
