import type { Request, Response } from 'express';
import { sanitizeUrl } from '../middleware/auth.ts';
import { db } from '../utils/store.ts';

export async function getAdminAnalytics(_req: Request, res: Response) {
  const students = db.users.filter((u) => u.role === 'student');
  const activeStudents = students.filter((u) => u.isActive).length;
  const totalAssessmentsTaken = db.assessmentResults.length;
  const avgScore =
    totalAssessmentsTaken > 0
      ? Math.round(
          db.assessmentResults.reduce((sum, r) => sum + r.percentage, 0) / totalAssessmentsTaken
        )
      : 0;

  // Popular career goals
  const goalCounts = new Map<string, number>();
  for (const p of db.studentProfiles) {
    const role = db.careerRoles.find((r) => r.id === p.selectedCareerRoleId);
    const label = role?.title || 'Unassigned';
    goalCounts.set(label, (goalCounts.get(label) || 0) + 1);
  }
  const careerDistribution = Array.from(goalCounts.entries()).map(([name, count]) => ({
    name,
    count,
  }));

  // Question distribution by difficulty
  const diffCounts = { Easy: 0, Medium: 0, Hard: 0 };
  for (const q of db.questions) {
    diffCounts[q.difficulty] = (diffCounts[q.difficulty] || 0) + 1;
  }

  return res.json({
    metrics: {
      totalStudents: students.length,
      activeStudents,
      totalCareerRoles: db.careerRoles.length,
      totalSkills: db.skills.length,
      totalQuestions: db.questions.length,
      totalResources: db.learningResources.length,
      totalRoadmaps: db.learningRoadmaps.length,
      totalAssessmentsTaken,
      avgAssessmentScore: avgScore,
    },
    careerDistribution,
    questionDistribution: [
      { difficulty: 'Easy', count: diffCounts.Easy },
      { difficulty: 'Medium', count: diffCounts.Medium },
      { difficulty: 'Hard', count: diffCounts.Hard },
    ],
  });
}

export async function listStudents(_req: Request, res: Response) {
  const students = db.users
    .filter((u) => u.role === 'student')
    .map((u) => {
      const profile = db.studentProfiles.find((p) => p.userId === u.id);
      const role = profile?.selectedCareerRoleId
        ? db.careerRoles.find((r) => r.id === profile.selectedCareerRoleId)
        : null;
      const resultsCount = db.assessmentResults.filter((r) => r.userId === u.id).length;
      const roadmapsCount = db.learningRoadmaps.filter((rm) => rm.userId === u.id).length;
      return {
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        isActive: u.isActive,
        createdAt: u.createdAt,
        collegeName: profile?.collegeName || '—',
        careerGoal: role?.title || 'Not Selected',
        skillsCount: profile?.skills.length || 0,
        resultsCount,
        roadmapsCount,
      };
    });
  return res.json({ students });
}

export async function toggleStudentStatus(req: Request, res: Response) {
  const { userId } = req.params;
  const user = db.users.find((u) => u.id === userId && u.role === 'student');
  if (!user) return res.status(404).json({ error: 'Student account not found.' });
  user.isActive = !user.isActive;
  user.updatedAt = new Date().toISOString();
  return res.json({ id: user.id, isActive: user.isActive });
}

// Career Roles CRUD
export async function createCareerRole(req: Request, res: Response) {
  const { title, description, averageSalaryRange, demandLevel, estimatedWeeks, requiredSkills } = req.body;
  const slug = String(title).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (db.careerRoles.some((r) => r.slug === slug)) {
    return res.status(409).json({ error: 'A career role with this title already exists.' });
  }
  const role = {
    id: db.newId('role'),
    title: String(title).trim(),
    slug,
    description: String(description).trim(),
    averageSalaryRange: String(averageSalaryRange || '$75k – $135k').trim(),
    demandLevel: (['High', 'Very High', 'Growing'].includes(demandLevel) ? demandLevel : 'High') as
      | 'High'
      | 'Very High'
      | 'Growing',
    estimatedWeeks: Math.max(4, Math.min(52, Number(estimatedWeeks) || 14)),
    requiredSkills: Array.isArray(requiredSkills) ? requiredSkills : [],
    createdAt: new Date().toISOString(),
  };
  db.careerRoles.push(role);
  return res.status(201).json({ careerRole: role });
}

export async function deleteCareerRole(req: Request, res: Response) {
  const { roleId } = req.params;
  if (!db.careerRoles.some((r) => r.id === roleId)) {
    return res.status(404).json({ error: 'Career role not found.' });
  }
  db.careerRoles = db.careerRoles.filter((r) => r.id !== roleId);
  return res.json({ message: 'Career role removed.' });
}

// Skills CRUD
export async function createSkill(req: Request, res: Response) {
  const { name, category, description, difficulty, prerequisites } = req.body;
  if (db.skills.some((s) => s.name.toLowerCase() === String(name).trim().toLowerCase())) {
    return res.status(409).json({ error: 'Skill already exists.' });
  }
  const skill = {
    id: db.newId('sk'),
    name: String(name).trim(),
    category,
    description: String(description).trim(),
    difficulty,
    prerequisites: Array.isArray(prerequisites) ? prerequisites.map((x: unknown) => String(x).trim()).filter(Boolean) : [],
  };
  db.skills.push(skill);
  return res.status(201).json({ skill });
}

export async function deleteSkillAdmin(req: Request, res: Response) {
  const { skillId } = req.params;
  db.skills = db.skills.filter((s) => s.id !== skillId);
  return res.json({ message: 'Skill deleted.' });
}

// Questions CRUD
export async function listQuestionsAdmin(_req: Request, res: Response) {
  return res.json({ questions: db.questions });
}

export async function createQuestionAdmin(req: Request, res: Response) {
  const { skillId, difficulty, questionText, options, correctAnswerIndex, explanation, points } = req.body;
  const skill = db.skills.find((s) => s.id === skillId);
  if (!skill) return res.status(404).json({ error: 'Referenced skill not found.' });
  if (!Array.isArray(options) || options.length < 2) {
    return res.status(400).json({ error: 'Provide at least 2 answer options.' });
  }

  const question = {
    id: db.newId('q'),
    skillId: skill.id,
    skillName: skill.name,
    difficulty,
    questionText: String(questionText).trim(),
    options: options.map((o: unknown) => String(o).trim()),
    correctAnswerIndex: Math.max(0, Math.min(options.length - 1, Number(correctAnswerIndex))),
    explanation: String(explanation).trim(),
    points: Math.max(5, Math.min(50, Number(points) || 10)),
  };
  db.questions.push(question);
  return res.status(201).json({ question });
}

export async function deleteQuestionAdmin(req: Request, res: Response) {
  const { questionId } = req.params;
  db.questions = db.questions.filter((q) => q.id !== questionId);
  return res.json({ message: 'Question deleted.' });
}

// Learning Resources CRUD
export async function createResourceAdmin(req: Request, res: Response) {
  const { title, url, provider, type, skillId, difficulty, isFree, description } = req.body;
  const safeUrl = sanitizeUrl(url);
  if (!safeUrl) {
    return res.status(400).json({ error: 'Please provide a valid http:// or https:// resource URL.' });
  }
  const skill = db.skills.find((s) => s.id === skillId);
  if (!skill) return res.status(404).json({ error: 'Referenced skill not found.' });

  const resource = {
    id: db.newId('res'),
    title: String(title).trim(),
    url: safeUrl,
    provider: String(provider).trim(),
    type,
    skillId: skill.id,
    skillName: skill.name,
    difficulty,
    isFree: Boolean(isFree),
    description: String(description || '').trim(),
    createdAt: new Date().toISOString(),
  };
  db.learningResources.push(resource);
  return res.status(201).json({ resource });
}

export async function deleteResourceAdmin(req: Request, res: Response) {
  const { resourceId } = req.params;
  db.learningResources = db.learningResources.filter((r) => r.id !== resourceId);
  return res.json({ message: 'Resource deleted.' });
}
