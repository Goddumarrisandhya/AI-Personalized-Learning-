import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import type { DifficultyLevel, QuestionReviewEntry, SkillBreakdownEntry } from '../types.ts';
import { db } from '../utils/store.ts';

export async function listAssessments(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const userResults = db.assessmentResults.filter((r) => r.userId === userId);

  const enriched = db.assessments.map((a) => {
    const attempts = userResults.filter((r) => r.assessmentId === a.id);
    const bestScore = attempts.length > 0 ? Math.max(...attempts.map((t) => t.percentage)) : null;
    const role = a.careerRoleId ? db.careerRoles.find((r) => r.id === a.careerRoleId) : null;
    const skillNames = a.skillIds
      .map((id) => db.skills.find((s) => s.id === id)?.name)
      .filter(Boolean);
    return {
      ...a,
      careerRoleTitle: role?.title || 'General Track',
      skillNames,
      attemptsCount: attempts.length,
      bestScore,
    };
  });

  return res.json({ assessments: enriched });
}

// Start assessment: NEVER return correctAnswerIndex or explanation before submission!
export async function startAssessment(req: AuthenticatedRequest, res: Response) {
  const { id } = req.params;
  const difficulty = req.query.difficulty as DifficultyLevel | undefined;
  const assessment = db.assessments.find((a) => a.id === id);
  if (!assessment) {
    return res.status(404).json({ error: 'Assessment not found.' });
  }

  let pool = db.questions.filter((q) => assessment.skillIds.includes(q.skillId));
  if (difficulty && ['Easy', 'Medium', 'Hard'].includes(difficulty)) {
    const exactDiff = pool.filter((q) => q.difficulty === difficulty);
    if (exactDiff.length >= 3) {
      pool = exactDiff;
    }
  }

  // Fallback if fewer questions exist in filtered pool
  if (pool.length === 0) {
    pool = [...db.questions];
  }

  const selected = pool.slice(0, assessment.questionCount);
  const safeQuestions = selected.map((q) => ({
    id: q.id,
    skillId: q.skillId,
    skillName: q.skillName,
    difficulty: q.difficulty,
    questionText: q.questionText,
    options: q.options,
    points: q.points,
  }));

  return res.json({
    assessment: {
      id: assessment.id,
      title: assessment.title,
      description: assessment.description,
      difficulty: difficulty || assessment.difficulty,
      durationMinutes: assessment.durationMinutes,
      totalQuestions: safeQuestions.length,
    },
    questions: safeQuestions,
  });
}

export async function submitAssessment(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const { id } = req.params;
  const { answers, timeTakenSeconds, difficulty } = req.body as {
    answers: Array<{ questionId: string; selectedIndex: number }>;
    timeTakenSeconds?: number;
    difficulty?: DifficultyLevel;
  };

  const assessment = db.assessments.find((a) => a.id === id);
  if (!assessment) {
    return res.status(404).json({ error: 'Assessment not found.' });
  }

  const questionMap = new Map(db.questions.map((q) => [q.id, q]));
  const answerMap = new Map(answers.map((a) => [a.questionId, a.selectedIndex]));

  const questionIds = answers.map((a) => a.questionId).filter((qid) => questionMap.has(qid));
  if (questionIds.length === 0) {
    return res.status(400).json({ error: 'Please answer at least one valid question before submitting.' });
  }

  let correctCount = 0;
  let earnedPoints = 0;
  let totalPoints = 0;
  const skillStats = new Map<string, { skillId: string; skillName: string; correct: number; total: number }>();
  const reviews: QuestionReviewEntry[] = [];

  for (const qid of questionIds) {
    const q = questionMap.get(qid)!;
    const selectedIndex = answerMap.get(qid) ?? -1;
    const isCorrect = selectedIndex === q.correctAnswerIndex;
    totalPoints += q.points;
    if (isCorrect) {
      correctCount++;
      earnedPoints += q.points;
    }

    const st = skillStats.get(q.skillId) || {
      skillId: q.skillId,
      skillName: q.skillName,
      correct: 0,
      total: 0,
    };
    st.total += 1;
    if (isCorrect) st.correct += 1;
    skillStats.set(q.skillId, st);

    reviews.push({
      questionId: q.id,
      questionText: q.questionText,
      skillName: q.skillName,
      options: q.options,
      selectedIndex,
      correctAnswerIndex: q.correctAnswerIndex,
      isCorrect,
      explanation: q.explanation,
    });
  }

  const skillBreakdown: SkillBreakdownEntry[] = Array.from(skillStats.values()).map((s) => ({
    ...s,
    percentage: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
  }));

  const percentage = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  const now = new Date().toISOString();

  const result = {
    id: db.newId('res'),
    userId,
    assessmentId: assessment.id,
    assessmentTitle: assessment.title,
    score: earnedPoints,
    totalQuestions: questionIds.length,
    correctAnswers: correctCount,
    percentage,
    timeTakenSeconds: Math.max(0, Math.round(timeTakenSeconds || 0)),
    difficulty: difficulty || assessment.difficulty,
    skillBreakdown,
    questionReviews: reviews,
    completedAt: now,
  };
  db.assessmentResults.push(result);

  // Sync verified assessment signal into student profile skills
  const profile = db.studentProfiles.find((p) => p.userId === userId);
  if (profile) {
    for (const br of skillBreakdown) {
      const existing = profile.skills.find((s) => s.skillId === br.skillId);
      const skillDef = db.skills.find((s) => s.id === br.skillId);
      if (existing) {
        existing.proficiency = Math.round(existing.proficiency * 0.4 + br.percentage * 0.6);
        existing.source = 'blended';
        existing.lastUpdated = now;
      } else if (skillDef) {
        profile.skills.push({
          skillId: skillDef.id,
          skillName: skillDef.name,
          category: skillDef.category,
          proficiency: br.percentage,
          source: 'assessment',
          lastUpdated: now,
        });
      }
    }
    profile.updatedAt = now;
  }

  // Log learning activity time
  const progress = db.ensureProgress(userId);
  const mins = Math.max(5, Math.round((timeTakenSeconds || 300) / 60));
  const todayStr = now.slice(0, 10);
  const todayLog = progress.dailyLogs.find((l) => l.date === todayStr);
  if (todayLog) {
    todayLog.minutesLearned += mins;
    todayLog.note = `${todayLog.note}; Completed ${assessment.title}`;
  } else {
    progress.dailyLogs.push({
      id: db.newId('log'),
      date: todayStr,
      minutesLearned: mins,
      topicsCompleted: 0,
      note: `Completed assessment: ${assessment.title} (${percentage}%)`,
    });
  }
  progress.totalMinutesLearned += mins;
  progress.updatedAt = now;

  return res.status(201).json({ result });
}

export async function getAssessmentHistory(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const results = db.assessmentResults
    .filter((r) => r.userId === userId)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));
  return res.json({ results });
}

export async function getAssessmentResultDetail(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const { resultId } = req.params;
  const result = db.assessmentResults.find((r) => r.id === resultId);
  if (!result) {
    return res.status(404).json({ error: 'Assessment result not found.' });
  }
  // Strict ownership check
  if (result.userId !== userId && req.auth!.role !== 'admin') {
    return res.status(403).json({ error: 'You do not have permission to view this result.' });
  }
  return res.json({ result });
}

// Point 4A: Adaptive Assessment Stepper
function nextAdaptiveDifficulty(current: DifficultyLevel, wasCorrect: boolean): DifficultyLevel {
  if (wasCorrect) {
    return current === 'Easy' ? 'Medium' : 'Hard';
  }
  return current === 'Hard' ? 'Medium' : 'Easy';
}

export async function startAdaptiveAssessment(req: AuthenticatedRequest, res: Response) {
  const { id } = req.params;
  const assessment = db.assessments.find((a) => a.id === id);
  if (!assessment) return res.status(404).json({ error: 'Assessment not found.' });

  const pool = db.questions.filter((q) => assessment.skillIds.includes(q.skillId));
  const initialPool = pool.length > 0 ? pool : db.questions;
  const starter =
    initialPool.find((q) => q.difficulty === 'Medium') || initialPool[0];

  return res.json({
    assessment: {
      id: assessment.id,
      title: `${assessment.title} (Adaptive)`,
      totalTargetQuestions: Math.min(6, initialPool.length),
    },
    currentDifficulty: starter.difficulty,
    question: {
      id: starter.id,
      skillId: starter.skillId,
      skillName: starter.skillName,
      difficulty: starter.difficulty,
      questionText: starter.questionText,
      options: starter.options,
      points: starter.points,
    },
  });
}

export async function answerAdaptiveStep(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const { id } = req.params;
  const { questionId, selectedIndex, askedIds, targetCount, correctSoFar } = req.body as {
    questionId: string;
    selectedIndex: number;
    askedIds: string[];
    targetCount?: number;
    correctSoFar?: number;
  };

  const assessment = db.assessments.find((a) => a.id === id);
  if (!assessment) return res.status(404).json({ error: 'Assessment not found.' });

  const currentQ = db.questions.find((q) => q.id === questionId);
  if (!currentQ) return res.status(404).json({ error: 'Question not found.' });

  const isCorrect = selectedIndex === currentQ.correctAnswerIndex;
  const nextDifficulty = nextAdaptiveDifficulty(currentQ.difficulty, isCorrect);
  const nextCorrectCount = (correctSoFar || 0) + (isCorrect ? 1 : 0);
  const used = new Set([...askedIds, currentQ.id]);
  const limit = Math.max(3, Math.min(10, targetCount || 6));

  let finished = used.size >= limit;
  let nextQuestion = null;

  if (!finished) {
    const pool = db.questions.filter(
      (q) => assessment.skillIds.includes(q.skillId) && !used.has(q.id)
    );
    const fallbackPool = db.questions.filter((q) => !used.has(q.id));
    const candidates = pool.length > 0 ? pool : fallbackPool;

    if (candidates.length === 0) {
      finished = true;
    } else {
      const exact = candidates.find((q) => q.difficulty === nextDifficulty) || candidates[0];
      nextQuestion = {
        id: exact.id,
        skillId: exact.skillId,
        skillName: exact.skillName,
        difficulty: exact.difficulty,
        questionText: exact.questionText,
        options: exact.options,
        points: exact.points,
      };
    }
  }

  let savedSummary = null;
  if (finished) {
    const total = used.size;
    const pct = total > 0 ? Math.round((nextCorrectCount / total) * 100) : 0;
    const now = new Date().toISOString();
    const resDoc = {
      id: db.newId('res'),
      userId,
      assessmentId: assessment.id,
      assessmentTitle: `${assessment.title} (Adaptive)`,
      score: nextCorrectCount * 10,
      totalQuestions: total,
      correctAnswers: nextCorrectCount,
      percentage: pct,
      timeTakenSeconds: 180,
      difficulty: nextDifficulty,
      skillBreakdown: [
        {
          skillId: currentQ.skillId,
          skillName: currentQ.skillName,
          correct: isCorrect ? 1 : 0,
          total: 1,
          percentage: isCorrect ? 100 : 0,
        },
      ],
      questionReviews: [],
      completedAt: now,
    };
    db.assessmentResults.push(resDoc);
    savedSummary = {
      id: resDoc.id,
      percentage: pct,
      correctAnswers: nextCorrectCount,
      totalQuestions: total,
      finalDifficulty: nextDifficulty,
    };
  }

  return res.json({
    evaluation: {
      isCorrect,
      correctAnswerIndex: currentQ.correctAnswerIndex,
      explanation: currentQ.explanation,
      nextDifficulty,
    },
    finished,
    nextQuestion,
    summary: savedSummary,
  });
}

// Point 4B: Practical Code-Output & Mini Debugging Challenges
export async function listPracticalChallenges(_req: AuthenticatedRequest, res: Response) {
  const { PRACTICAL_CHALLENGES } = await import('../utils/challengesData.ts');
  // Never expose modelSolution or expectedKeywords before submission
  const safe = PRACTICAL_CHALLENGES.map((ch) => ({
    id: ch.id,
    title: ch.title,
    skillName: ch.skillName,
    difficulty: ch.difficulty,
    language: ch.language,
    prompt: ch.prompt,
    codeSnippet: ch.codeSnippet,
    points: ch.points,
  }));
  return res.json({ challenges: safe });
}

export async function evaluatePracticalChallenge(req: AuthenticatedRequest, res: Response) {
  const { challengeId } = req.params;
  const { answer } = req.body as { answer: string };
  const { PRACTICAL_CHALLENGES } = await import('../utils/challengesData.ts');
  const challenge = PRACTICAL_CHALLENGES.find((c) => c.id === challengeId);
  if (!challenge) return res.status(404).json({ error: 'Challenge not found.' });

  const { evaluateCodingChallengeAnswer } = await import('../services/aiService.ts');
  const evaluation = await evaluateCodingChallengeAnswer(challenge, answer.trim());

  // Log learning time
  const progress = db.ensureProgress(req.auth!.userId);
  progress.totalMinutesLearned += 10;
  progress.updatedAt = new Date().toISOString();

  return res.json({ evaluation });
}
