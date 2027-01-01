import { Router } from 'express';
import { z } from 'zod';
import {
  claimFirstAdmin,
  forgotPassword,
  getMe,
  getMyEmailLogs,
  getSystemStatus,
  login,
  logout,
  registerStudent,
  resetPassword,
  sendDigestReminderPreview,
  startDemoStudentSession,
} from '../controllers/authController.ts';
import {
  addOrUpdateSkill,
  analyzeResume,
  applyExtractedResume,
  deleteSkill,
  getDashboardSummary,
  getProfile,
  getPublicCatalog,
  selectCareerGoal,
  updateProfile,
} from '../controllers/studentController.ts';
import {
  answerAdaptiveStep,
  evaluatePracticalChallenge,
  getAssessmentHistory,
  getAssessmentResultDetail,
  listAssessments,
  listPracticalChallenges,
  startAdaptiveAssessment,
  startAssessment,
  submitAssessment,
} from '../controllers/assessmentController.ts';
import {
  listInterviewHistory,
  startMockInterview,
  submitMockInterviewAnswer,
} from '../controllers/interviewController.ts';
import {
  addCustomRoadmapTopic,
  clearChatHistory,
  createOrRegenerateRoadmap,
  deleteRoadmap,
  deleteRoadmapTopic,
  explainSkillGapAI,
  getChatHistory,
  getProgress,
  getResources,
  getSkillGap,
  listRoadmaps,
  logLearningActivity,
  sendChatMessage,
  toggleRoadmapTopic,
} from '../controllers/learningController.ts';
import {
  createCareerRole,
  createQuestionAdmin,
  createResourceAdmin,
  createSkill,
  deleteCareerRole,
  deleteQuestionAdmin,
  deleteResourceAdmin,
  deleteSkillAdmin,
  getAdminAnalytics,
  listQuestionsAdmin,
  listStudents,
  toggleStudentStatus,
} from '../controllers/adminController.ts';
import { authLimiter, requireAuth, requireRole, validateBody } from '../middleware/auth.ts';

const router = Router();

// Public status & catalog
router.get('/system/status', getSystemStatus);
router.get('/catalog', getPublicCatalog);

// Auth routes
router.post(
  '/auth/register',
  authLimiter,
  validateBody(
    z.object({
      fullName: z.string().min(2).max(80),
      email: z.string().email(),
      password: z.string().min(6).max(128),
      collegeName: z.string().max(120).optional(),
      graduationYear: z.string().max(10).optional(),
      starterPreset: z.boolean().optional(),
    })
  ),
  registerStudent
);
router.post('/auth/demo-student', authLimiter, startDemoStudentSession);
router.post(
  '/auth/claim-admin',
  authLimiter,
  validateBody(
    z.object({
      fullName: z.string().min(2).max(80),
      email: z.string().email(),
      password: z.string().min(8).max(128),
    })
  ),
  claimFirstAdmin
);
router.post(
  '/auth/login',
  authLimiter,
  validateBody(z.object({ email: z.string().email(), password: z.string().min(1) })),
  login
);
router.post('/auth/logout', logout);
router.get('/auth/me', requireAuth, getMe);
router.post('/auth/forgot-password', authLimiter, validateBody(z.object({ email: z.string().email() })), forgotPassword);
router.post(
  '/auth/reset-password',
  authLimiter,
  validateBody(z.object({ email: z.string().email(), token: z.string().min(10), newPassword: z.string().min(6).max(128) })),
  resetPassword
);
router.post('/notifications/digest', requireAuth, sendDigestReminderPreview);
router.get('/notifications/logs', requireAuth, getMyEmailLogs);

// Student Profile, Resume Extraction & Dashboard
router.get('/dashboard/summary', requireAuth, getDashboardSummary);
router.get('/profile', requireAuth, getProfile);
router.put('/profile', requireAuth, updateProfile);
router.post(
  '/profile/resume-analyze',
  requireAuth,
  validateBody(
    z.object({
      textContent: z.string().max(30000).optional(),
      fileBase64: z.string().max(3000000).optional(),
      mimeType: z.string().max(80).optional(),
      fileName: z.string().max(160).optional(),
    })
  ),
  analyzeResume
);
router.post('/profile/resume-apply', requireAuth, applyExtractedResume);
router.post(
  '/profile/skills',
  requireAuth,
  validateBody(z.object({ skillId: z.string().min(1), proficiency: z.number().min(0).max(100) })),
  addOrUpdateSkill
);
router.delete('/profile/skills/:skillId', requireAuth, deleteSkill);
router.post(
  '/profile/career-goal',
  requireAuth,
  validateBody(z.object({ careerRoleId: z.string().min(1) })),
  selectCareerGoal
);

// Assessments (Standard, Adaptive, and Practical Coding Challenges)
router.get('/assessments', requireAuth, listAssessments);
router.get('/assessments/history', requireAuth, getAssessmentHistory);
router.get('/assessments/challenges', requireAuth, listPracticalChallenges);
router.post(
  '/assessments/challenges/:challengeId/evaluate',
  requireAuth,
  validateBody(z.object({ answer: z.string().min(1).max(3000) })),
  evaluatePracticalChallenge
);
router.get('/assessments/results/:resultId', requireAuth, getAssessmentResultDetail);
router.get('/assessments/:id/start', requireAuth, startAssessment);
router.get('/assessments/:id/adaptive/start', requireAuth, startAdaptiveAssessment);
router.post(
  '/assessments/:id/adaptive/answer',
  requireAuth,
  validateBody(
    z.object({
      questionId: z.string().min(1),
      selectedIndex: z.number().int().min(-1).max(3),
      askedIds: z.array(z.string()),
      targetCount: z.number().int().min(3).max(10).optional(),
      correctSoFar: z.number().int().min(0).optional(),
    })
  ),
  answerAdaptiveStep
);
router.post(
  '/assessments/:id/submit',
  requireAuth,
  validateBody(
    z.object({
      answers: z.array(z.object({ questionId: z.string().min(1), selectedIndex: z.number().int().min(-1).max(3) })).min(1),
      timeTakenSeconds: z.number().min(0).optional(),
      difficulty: z.enum(['Easy', 'Medium', 'Hard']).optional(),
    })
  ),
  submitAssessment
);

// Mock Interview Simulator
router.get('/interviews', requireAuth, listInterviewHistory);
router.post(
  '/interviews/start',
  requireAuth,
  validateBody(
    z.object({
      interviewType: z.enum(['Technical', 'Behavioral', 'Mixed']).optional(),
      difficulty: z.enum(['Easy', 'Medium', 'Hard']).optional(),
    })
  ),
  startMockInterview
);
router.post(
  '/interviews/:sessionId/answer',
  requireAuth,
  validateBody(
    z.object({
      answer: z.string().min(5).max(4000),
      finishAfter: z.boolean().optional(),
    })
  ),
  submitMockInterviewAnswer
);

// Skill Gap Analysis
router.get('/skill-gap', requireAuth, getSkillGap);
router.post('/skill-gap/explain', requireAuth, explainSkillGapAI);

// Personalized Learning Roadmaps
router.get('/roadmaps', requireAuth, listRoadmaps);
router.post(
  '/roadmaps/generate',
  requireAuth,
  validateBody(
    z.object({
      hoursPerDay: z.number().min(0.5).max(12).optional(),
      focusNote: z.string().max(400).optional(),
      replaceExisting: z.boolean().optional(),
    })
  ),
  createOrRegenerateRoadmap
);
router.patch('/roadmaps/:roadmapId/topics/:topicId/toggle', requireAuth, toggleRoadmapTopic);
router.post(
  '/roadmaps/:roadmapId/phases/:phaseId/topics',
  requireAuth,
  validateBody(
    z.object({
      title: z.string().min(2).max(140),
      description: z.string().max(500).optional(),
      skillName: z.string().max(80).optional(),
      estimatedHours: z.number().min(1).max(100).optional(),
      assignment: z.string().max(500).optional(),
    })
  ),
  addCustomRoadmapTopic
);
router.delete('/roadmaps/:roadmapId/topics/:topicId', requireAuth, deleteRoadmapTopic);
router.delete('/roadmaps/:roadmapId', requireAuth, deleteRoadmap);

// Progress Tracking
router.get('/progress', requireAuth, getProgress);
router.post(
  '/progress/log',
  requireAuth,
  validateBody(
    z.object({
      date: z.string().optional(),
      minutesLearned: z.number().min(5).max(720),
      topicsCompleted: z.number().min(0).max(20).optional(),
      note: z.string().min(2).max(300),
    })
  ),
  logLearningActivity
);

// Resources
router.get('/resources', requireAuth, getResources);

// AI Assistant Chat
router.get('/chat', requireAuth, getChatHistory);
router.post(
  '/chat',
  requireAuth,
  validateBody(z.object({ message: z.string().min(1).max(1200) })),
  sendChatMessage
);
router.delete('/chat', requireAuth, clearChatHistory);

// Admin Routes (RBAC Protected)
router.get('/admin/analytics', requireAuth, requireRole('admin'), getAdminAnalytics);
router.get('/admin/students', requireAuth, requireRole('admin'), listStudents);
router.patch('/admin/students/:userId/toggle', requireAuth, requireRole('admin'), toggleStudentStatus);
router.post(
  '/admin/career-roles',
  requireAuth,
  requireRole('admin'),
  validateBody(
    z.object({
      title: z.string().min(2).max(80),
      description: z.string().min(10).max(500),
      averageSalaryRange: z.string().max(40).optional(),
      demandLevel: z.enum(['High', 'Very High', 'Growing']).optional(),
      estimatedWeeks: z.number().min(4).max(52).optional(),
      requiredSkills: z
        .array(
          z.object({
            skillId: z.string(),
            skillName: z.string(),
            requiredProficiency: z.number().min(0).max(100),
            priority: z.enum(['Core', 'Important', 'Recommended']),
          })
        )
        .optional(),
    })
  ),
  createCareerRole
);
router.delete('/admin/career-roles/:roleId', requireAuth, requireRole('admin'), deleteCareerRole);
router.post(
  '/admin/skills',
  requireAuth,
  requireRole('admin'),
  validateBody(
    z.object({
      name: z.string().min(1).max(60),
      category: z.enum(['Language', 'Frontend', 'Backend', 'Database', 'Cloud & DevOps', 'Data & AI', 'Testing', 'Core CS']),
      description: z.string().min(4).max(300),
      difficulty: z.enum(['Easy', 'Medium', 'Hard']),
      prerequisites: z.array(z.string()).optional(),
    })
  ),
  createSkill
);
router.delete('/admin/skills/:skillId', requireAuth, requireRole('admin'), deleteSkillAdmin);
router.get('/admin/questions', requireAuth, requireRole('admin'), listQuestionsAdmin);
router.post(
  '/admin/questions',
  requireAuth,
  requireRole('admin'),
  validateBody(
    z.object({
      skillId: z.string().min(1),
      difficulty: z.enum(['Easy', 'Medium', 'Hard']),
      questionText: z.string().min(8).max(500),
      options: z.array(z.string().min(1).max(200)).min(2).max(4),
      correctAnswerIndex: z.number().int().min(0).max(3),
      explanation: z.string().min(5).max(500),
      points: z.number().min(5).max(50).optional(),
    })
  ),
  createQuestionAdmin
);
router.delete('/admin/questions/:questionId', requireAuth, requireRole('admin'), deleteQuestionAdmin);
router.post(
  '/admin/resources',
  requireAuth,
  requireRole('admin'),
  validateBody(
    z.object({
      title: z.string().min(3).max(160),
      url: z.string().url(),
      provider: z.string().min(2).max(80),
      type: z.enum([
        'Documentation',
        'YouTube Tutorial',
        'Free Course',
        'Practice Website',
        'Coding Platform',
        'Project Tutorial',
      ]),
      skillId: z.string().min(1),
      difficulty: z.enum(['Easy', 'Medium', 'Hard']),
      isFree: z.boolean().default(true),
      description: z.string().max(400).optional(),
    })
  ),
  createResourceAdmin
);
router.delete('/admin/resources/:resourceId', requireAuth, requireRole('admin'), deleteResourceAdmin);

export default router;
