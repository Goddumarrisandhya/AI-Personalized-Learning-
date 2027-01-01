export type UserRole = 'student' | 'admin';
export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';
export type ExperienceLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  avatarUrl?: string;
  createdAt: string;
}

export interface StudentSkill {
  skillId: string;
  skillName: string;
  category: string;
  proficiency: number;
  source: 'self' | 'assessment' | 'blended';
  lastUpdated: string;
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  year: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  description: string;
  techStack: string[];
  repoUrl?: string;
}

export interface StudentProfile {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  educationLevel: string;
  collegeName: string;
  graduationYear: string;
  experienceLevel: ExperienceLevel;
  availableHoursPerDay: number;
  programmingLanguages: string[];
  frameworks: string[];
  databaseKnowledge: string[];
  careerInterests: string[];
  selectedCareerRoleId?: string;
  skills: StudentSkill[];
  certifications: CertificationItem[];
  projects: ProjectItem[];
  githubUrl?: string;
  portfolioUrl?: string;
  weeklyDigestEnabled?: boolean;
  streakRemindersEnabled?: boolean;
  bio?: string;
  updatedAt: string;
}

export interface RequiredSkill {
  skillId: string;
  skillName: string;
  requiredProficiency: number;
  priority: 'Core' | 'Important' | 'Recommended';
}

export interface CareerRole {
  id: string;
  title: string;
  slug: string;
  description: string;
  averageSalaryRange: string;
  demandLevel: 'High' | 'Very High' | 'Growing';
  estimatedWeeks: number;
  requiredSkills: RequiredSkill[];
}

export interface SkillCatalogItem {
  id: string;
  name: string;
  category: string;
  description: string;
  difficulty: DifficultyLevel;
  prerequisites: string[];
}

export interface AssessmentItem {
  id: string;
  title: string;
  description: string;
  careerRoleId?: string;
  careerRoleTitle: string;
  skillIds: string[];
  skillNames: string[];
  difficulty: DifficultyLevel;
  durationMinutes: number;
  questionCount: number;
  attemptsCount: number;
  bestScore: number | null;
}

export interface SafeQuestion {
  id: string;
  skillId: string;
  skillName: string;
  difficulty: DifficultyLevel;
  questionText: string;
  options: string[];
  points: number;
}

export interface SkillBreakdown {
  skillId: string;
  skillName: string;
  correct: number;
  total: number;
  percentage: number;
}

export interface QuestionReview {
  questionId: string;
  questionText: string;
  skillName: string;
  options: string[];
  selectedIndex: number;
  correctAnswerIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export interface AssessmentResult {
  id: string;
  assessmentId: string;
  assessmentTitle: string;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  percentage: number;
  timeTakenSeconds: number;
  difficulty: DifficultyLevel;
  skillBreakdown: SkillBreakdown[];
  questionReviews: QuestionReview[];
  completedAt: string;
}

export interface SkillGapItem {
  skillId: string;
  skillName: string;
  category: string;
  priority: 'Core' | 'Important' | 'Recommended';
  currentProficiency: number;
  selfProficiency: number;
  assessmentScore: number | null;
  requiredProficiency: number;
  gap: number;
  status: 'Strong' | 'Needs Improvement' | 'Weak' | 'Missing';
  suggestion: string;
}

export interface SkillGapAnalysis {
  careerRoleId: string;
  careerRoleTitle: string;
  overallReadinessPercentage: number;
  overallGapPercentage: number;
  totalRequiredSkills: number;
  strongSkills: SkillGapItem[];
  needsImprovementSkills: SkillGapItem[];
  weakSkills: SkillGapItem[];
  missingSkills: SkillGapItem[];
  allSkillsComparison: SkillGapItem[];
  recommendations: string[];
}

export interface RoadmapTopic {
  id: string;
  title: string;
  description: string;
  skillName: string;
  estimatedHours: number;
  resources: { title: string; url: string; type: string }[];
  assignment: string;
  completed: boolean;
  completedAt?: string;
}

export interface RoadmapPhase {
  id: string;
  phaseNumber: number;
  title: string;
  objective: string;
  estimatedWeeks: number;
  topics: RoadmapTopic[];
  miniProject: {
    title: string;
    description: string;
    deliverables: string[];
  };
}

export interface LearningRoadmap {
  id: string;
  careerRoleId: string;
  careerRoleTitle: string;
  title: string;
  summary: string;
  aiMode: 'live' | 'fallback';
  aiNote?: string;
  hoursPerDay: number;
  experienceLevel: ExperienceLevel;
  totalEstimatedWeeks: number;
  phases: RoadmapPhase[];
  majorProject: {
    title: string;
    description: string;
    techStack: string[];
    features: string[];
  };
  weeklySchedule: Array<{
    week: number;
    focus: string;
    hoursTarget: number;
    milestones: string[];
  }>;
  completionPercentage: number;
  createdAt: string;
  updatedAt: string;
}

export interface LearningResource {
  id: string;
  title: string;
  url: string;
  provider: string;
  type: string;
  skillId: string;
  skillName: string;
  difficulty: DifficultyLevel;
  isFree: boolean;
  description: string;
  matchesGap?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  aiMode?: 'live' | 'fallback';
  createdAt: string;
}

export interface DailyLog {
  id: string;
  date: string;
  minutesLearned: number;
  topicsCompleted: number;
  note: string;
}
