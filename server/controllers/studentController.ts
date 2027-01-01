import type { Request, Response } from 'express';
import { sanitizeUrl, type AuthenticatedRequest } from '../middleware/auth.ts';
import { computeSkillGapAnalysis } from '../utils/skillGapEngine.ts';
import { db } from '../utils/store.ts';

export async function getPublicCatalog(_req: Request, res: Response) {
  return res.json({
    careerRoles: db.careerRoles,
    skills: db.skills,
    stats: {
      careerRoleCount: db.careerRoles.length,
      skillCount: db.skills.length,
      assessmentCount: db.assessments.length,
      resourceCount: db.learningResources.length,
      questionCount: db.questions.length,
    },
  });
}

export async function getProfile(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const user = db.users.find((u) => u.id === userId)!;
  let profile = db.studentProfiles.find((p) => p.userId === userId);
  if (!profile) {
    profile = db.createDefaultStudentProfile(userId, user.fullName, user.email, false);
  }
  return res.json({ profile });
}

export async function updateProfile(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const user = db.users.find((u) => u.id === userId)!;
  let profile = db.studentProfiles.find((p) => p.userId === userId);
  if (!profile) {
    profile = db.createDefaultStudentProfile(userId, user.fullName, user.email, false);
  }

  const body = req.body;
  if (typeof body.fullName === 'string' && body.fullName.trim()) {
    profile.fullName = body.fullName.trim();
    user.fullName = body.fullName.trim();
  }
  if (typeof body.educationLevel === 'string') profile.educationLevel = body.educationLevel.trim();
  if (typeof body.collegeName === 'string') profile.collegeName = body.collegeName.trim();
  if (typeof body.graduationYear === 'string') profile.graduationYear = body.graduationYear.trim();
  if (body.experienceLevel && ['Beginner', 'Intermediate', 'Advanced'].includes(body.experienceLevel)) {
    profile.experienceLevel = body.experienceLevel;
  }
  if (typeof body.availableHoursPerDay === 'number') {
    profile.availableHoursPerDay = Math.max(0.5, Math.min(12, body.availableHoursPerDay));
  }
  if (Array.isArray(body.programmingLanguages)) {
    profile.programmingLanguages = body.programmingLanguages.map((x: unknown) => String(x).trim()).filter(Boolean);
  }
  if (Array.isArray(body.frameworks)) {
    profile.frameworks = body.frameworks.map((x: unknown) => String(x).trim()).filter(Boolean);
  }
  if (Array.isArray(body.databaseKnowledge)) {
    profile.databaseKnowledge = body.databaseKnowledge.map((x: unknown) => String(x).trim()).filter(Boolean);
  }
  if (Array.isArray(body.careerInterests)) {
    profile.careerInterests = body.careerInterests.map((x: unknown) => String(x).trim()).filter(Boolean);
  }
  if (typeof body.bio === 'string') profile.bio = body.bio.trim().slice(0, 600);
  if (typeof body.githubUrl === 'string') {
    profile.githubUrl = body.githubUrl.trim() ? sanitizeUrl(body.githubUrl) : undefined;
  }
  if (typeof body.portfolioUrl === 'string') {
    profile.portfolioUrl = body.portfolioUrl.trim() ? sanitizeUrl(body.portfolioUrl) : undefined;
  }
  if (typeof body.weeklyDigestEnabled === 'boolean') {
    profile.weeklyDigestEnabled = body.weeklyDigestEnabled;
  }
  if (typeof body.streakRemindersEnabled === 'boolean') {
    profile.streakRemindersEnabled = body.streakRemindersEnabled;
  }
  if (Array.isArray(body.certifications)) {
    profile.certifications = body.certifications.map((c: { id?: string; name: string; issuer: string; year: string }) => ({
      id: c.id || db.newId('cert'),
      name: String(c.name || '').trim(),
      issuer: String(c.issuer || '').trim(),
      year: String(c.year || '').trim(),
    })).filter((c: { name: string }) => c.name);
  }
  if (Array.isArray(body.projects)) {
    profile.projects = body.projects.map(
      (p: { id?: string; title: string; description: string; techStack: string[]; repoUrl?: string }) => ({
        id: p.id || db.newId('prj'),
        title: String(p.title || '').trim(),
        description: String(p.description || '').trim(),
        techStack: Array.isArray(p.techStack) ? p.techStack.map((t) => String(t).trim()).filter(Boolean) : [],
        repoUrl: sanitizeUrl(p.repoUrl),
      })
    ).filter((p: { title: string }) => p.title);
  }

  profile.updatedAt = new Date().toISOString();
  return res.json({ profile });
}

export async function analyzeResume(req: AuthenticatedRequest, res: Response) {
  const { textContent, fileBase64, mimeType, fileName } = req.body as {
    textContent?: string;
    fileBase64?: string;
    mimeType?: string;
    fileName?: string;
  };

  if (!textContent?.trim() && !fileBase64) {
    return res.status(400).json({ error: 'Please upload a resume file or paste resume text.' });
  }

  if (fileBase64) {
    const allowedMime = ['application/pdf', 'text/plain', 'text/markdown'];
    if (!mimeType || !allowedMime.includes(mimeType)) {
      return res.status(400).json({ error: 'Supported resume formats: PDF, TXT, or Markdown (.md).' });
    }
    // Enforce ~2MB max decoded file size
    const estimatedBytes = Math.ceil((fileBase64.length * 3) / 4);
    if (estimatedBytes > 2 * 1024 * 1024) {
      return res.status(400).json({ error: 'Resume file exceeds the 2 MB upload limit.' });
    }
    if (fileName && /\.(exe|sh|js|bat|php|html)$/i.test(fileName)) {
      return res.status(400).json({ error: 'Invalid file extension.' });
    }
  }

  const { extractSkillsFromResume } = await import('../services/aiService.ts');
  const extraction = await extractSkillsFromResume({
    textContent: textContent?.trim(),
    fileBase64,
    mimeType,
    catalog: db.skills,
  });

  return res.json({ extraction });
}

export async function applyExtractedResume(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const user = db.users.find((u) => u.id === userId)!;
  let profile = db.studentProfiles.find((p) => p.userId === userId);
  if (!profile) {
    profile = db.createDefaultStudentProfile(userId, user.fullName, user.email, false);
  }

  const { extractedSkills, collegeName, graduationYear, certifications, projects } = req.body as {
    extractedSkills?: Array<{ skillId: string; estimatedProficiency: number }>;
    collegeName?: string;
    graduationYear?: string;
    certifications?: Array<{ name: string; issuer?: string; year?: string }>;
    projects?: Array<{ title: string; description: string; techStack?: string[] }>;
  };

  const now = new Date().toISOString();
  if (Array.isArray(extractedSkills)) {
    for (const item of extractedSkills) {
      const skillDef = db.skills.find((s) => s.id === item.skillId);
      if (!skillDef) continue;
      const prof = Math.max(20, Math.min(95, Math.round(item.estimatedProficiency || 60)));
      const existing = profile.skills.find((s) => s.skillId === skillDef.id);
      if (existing) {
        existing.proficiency = Math.max(existing.proficiency, prof);
        existing.lastUpdated = now;
      } else {
        profile.skills.push({
          skillId: skillDef.id,
          skillName: skillDef.name,
          category: skillDef.category,
          proficiency: prof,
          source: 'self',
          lastUpdated: now,
        });
      }
      if (skillDef.category === 'Language' && !profile.programmingLanguages.includes(skillDef.name)) {
        profile.programmingLanguages.push(skillDef.name);
      } else if (
        (skillDef.category === 'Frontend' || skillDef.category === 'Backend') &&
        !profile.frameworks.includes(skillDef.name)
      ) {
        profile.frameworks.push(skillDef.name);
      } else if (skillDef.category === 'Database' && !profile.databaseKnowledge.includes(skillDef.name)) {
        profile.databaseKnowledge.push(skillDef.name);
      }
    }
  }

  if (collegeName && !profile.collegeName) profile.collegeName = collegeName.trim();
  if (graduationYear && !profile.graduationYear) profile.graduationYear = graduationYear.trim();

  if (Array.isArray(certifications)) {
    for (const cert of certifications) {
      if (cert.name && !profile.certifications.some((c) => c.name.toLowerCase() === cert.name.toLowerCase())) {
        profile.certifications.push({
          id: db.newId('cert'),
          name: cert.name.trim(),
          issuer: (cert.issuer || 'Verified').trim(),
          year: (cert.year || '2026').trim(),
        });
      }
    }
  }

  if (Array.isArray(projects)) {
    for (const prj of projects) {
      if (prj.title && !profile.projects.some((p) => p.title.toLowerCase() === prj.title.toLowerCase())) {
        profile.projects.push({
          id: db.newId('prj'),
          title: prj.title.trim(),
          description: (prj.description || '').trim(),
          techStack: Array.isArray(prj.techStack) ? prj.techStack.map(String) : [],
        });
      }
    }
  }

  profile.updatedAt = now;
  return res.json({ profile });
}

export async function addOrUpdateSkill(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const user = db.users.find((u) => u.id === userId)!;
  let profile = db.studentProfiles.find((p) => p.userId === userId);
  if (!profile) {
    profile = db.createDefaultStudentProfile(userId, user.fullName, user.email, false);
  }

  const { skillId, proficiency } = req.body as { skillId: string; proficiency: number };
  const skillDef = db.skills.find((s) => s.id === skillId);
  if (!skillDef) {
    return res.status(404).json({ error: 'Skill not found.' });
  }

  const clamped = Math.max(0, Math.min(100, Math.round(proficiency)));
  const existing = profile.skills.find((s) => s.skillId === skillId);
  const now = new Date().toISOString();

  if (existing) {
    existing.proficiency = clamped;
    existing.source = existing.source === 'assessment' ? 'blended' : 'self';
    existing.lastUpdated = now;
  } else {
    profile.skills.push({
      skillId: skillDef.id,
      skillName: skillDef.name,
      category: skillDef.category,
      proficiency: clamped,
      source: 'self',
      lastUpdated: now,
    });
  }
  profile.updatedAt = now;
  return res.json({ profile });
}

export async function deleteSkill(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const { skillId } = req.params;
  const profile = db.studentProfiles.find((p) => p.userId === userId);
  if (!profile) {
    return res.status(404).json({ error: 'Profile not found.' });
  }
  profile.skills = profile.skills.filter((s) => s.skillId !== skillId);
  profile.updatedAt = new Date().toISOString();
  return res.json({ profile });
}

export async function selectCareerGoal(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const user = db.users.find((u) => u.id === userId)!;
  let profile = db.studentProfiles.find((p) => p.userId === userId);
  if (!profile) {
    profile = db.createDefaultStudentProfile(userId, user.fullName, user.email, false);
  }

  const { careerRoleId } = req.body as { careerRoleId: string };
  const role = db.careerRoles.find((r) => r.id === careerRoleId);
  if (!role) {
    return res.status(404).json({ error: 'Career role not found.' });
  }
  profile.selectedCareerRoleId = role.id;
  profile.updatedAt = new Date().toISOString();

  return res.json({ profile, careerRole: role });
}

export async function getDashboardSummary(req: AuthenticatedRequest, res: Response) {
  const userId = req.auth!.userId;
  const user = db.users.find((u) => u.id === userId)!;
  let profile = db.studentProfiles.find((p) => p.userId === userId);
  if (!profile) {
    profile = db.createDefaultStudentProfile(userId, user.fullName, user.email, false);
  }
  const role =
    db.careerRoles.find((r) => r.id === profile!.selectedCareerRoleId) || db.careerRoles[0];
  const results = db.assessmentResults
    .filter((r) => r.userId === userId)
    .sort((a, b) => b.completedAt.localeCompare(a.completedAt));

  const gap = computeSkillGapAnalysis(profile, role, results, db.getCategoryMap());
  const roadmaps = db.learningRoadmaps
    .filter((rm) => rm.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const activeRoadmap = roadmaps[0] || null;
  const progress = db.ensureProgress(userId);

  const pendingTopics = activeRoadmap
    ? activeRoadmap.phases
        .flatMap((ph) => ph.topics.map((t) => ({ ...t, phaseTitle: ph.title, phaseNumber: ph.phaseNumber })))
        .filter((t) => !t.completed)
        .slice(0, 5)
    : [];

  return res.json({
    profile,
    careerRole: role,
    readinessPercentage: gap.overallReadinessPercentage,
    gapPercentage: gap.overallGapPercentage,
    totalSkills: profile.skills.length,
    strongSkillsCount: gap.strongSkills.length,
    skillsToImproveCount:
      gap.needsImprovementSkills.length + gap.weakSkills.length + gap.missingSkills.length,
    roadmapCompletionPercentage: activeRoadmap ? activeRoadmap.completionPercentage : 0,
    activeRoadmapSummary: activeRoadmap
      ? {
          id: activeRoadmap.id,
          title: activeRoadmap.title,
          totalEstimatedWeeks: activeRoadmap.totalEstimatedWeeks,
          completionPercentage: activeRoadmap.completionPercentage,
          aiMode: activeRoadmap.aiMode,
        }
      : null,
    recentScores: results.slice(0, 5),
    skillChartData: gap.allSkillsComparison.slice(0, 8),
    upcomingTasks: pendingTopics,
    recommendations: gap.recommendations,
    streakDays: progress.currentStreakDays,
    totalHoursLearned: Math.round((progress.totalMinutesLearned / 60) * 10) / 10,
    weeklyLogs: progress.dailyLogs.slice(-7),
  });
}
