export type UserRole = 'student' | 'admin';
export type DifficultyLevel = 'Easy' | 'Medium' | 'Hard';
export type ExperienceLevel = 'Beginner' | 'Intermediate' | 'Advanced';
export type SkillCategory =
  | 'Language'
  | 'Frontend'
  | 'Backend'
  | 'Database'
  | 'Cloud & DevOps'
  | 'Data & AI'
  | 'Testing'
  | 'Core CS';

export type ResourceType =
  | 'Documentation'
  | 'YouTube Tutorial'
  | 'Free Course'
  | 'Practice Website'
  | 'Coding Platform'
  | 'Project Tutorial';

export interface UserDoc {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  avatarUrl?: string;
  resetTokenHash?: string;
  resetTokenExpires?: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudentSkillEntry {
  skillId: string;
  skillName: string;
  category: SkillCategory;
  proficiency: number; // 0-100
  source: 'self' | 'assessment' | 'blended';
  lastUpdated: string;
}

export interface CertificationEntry {
  id: string;
  name: string;
  issuer: string;
  year: string;
}

export interface ProjectEntry {
  id: string;
  title: string;
  description: string;
  techStack: string[];
  repoUrl?: string;
}

export interface StudentProfileDoc {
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
  skills: StudentSkillEntry[];
  certifications: CertificationEntry[];
  projects: ProjectEntry[];
  githubUrl?: string;
  portfolioUrl?: string;
  weeklyDigestEnabled?: boolean;
  streakRemindersEnabled?: boolean;
  bio?: string;
  updatedAt: string;
}

export interface RequiredSkillEntry {
  skillId: string;
  skillName: string;
  requiredProficiency: number; // 0-100
  priority: 'Core' | 'Important' | 'Recommended';
}

export interface CareerRoleDoc {
  id: string;
  title: string;
  slug: string;
  description: string;
  averageSalaryRange: string;
  demandLevel: 'High' | 'Very High' | 'Growing';
  estimatedWeeks: number;
  requiredSkills: RequiredSkillEntry[];
  createdAt: string;
}

export interface SkillDoc {
  id: string;
  name: string;
  category: SkillCategory;
  description: string;
  difficulty: DifficultyLevel;
  prerequisites: string[]; // skill names
}

export interface QuestionDoc {
  id: string;
  skillId: string;
  skillName: string;
  careerRoleSlug?: string;
  difficulty: DifficultyLevel;
  questionText: string;
  options: string[];
  correctAnswerIndex: number; // NEVER exposed before submission
  explanation: string;
  points: number;
}

export interface AssessmentDoc {
  id: string;
  title: string;
  description: string;
  careerRoleId?: string;
  skillIds: string[];
  difficulty: DifficultyLevel;
  durationMinutes: number;
  questionCount: number;
  createdAt: string;
}

export interface SkillBreakdownEntry {
  skillId: string;
  skillName: string;
  correct: number;
  total: number;
  percentage: number;
}

export interface QuestionReviewEntry {
  questionId: string;
  questionText: string;
  skillName: string;
  options: string[];
  selectedIndex: number;
  correctAnswerIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export interface AssessmentResultDoc {
  id: string;
  userId: string;
  assessmentId: string;
  assessmentTitle: string;
  score: number;
  totalQuestions: number;
  correctAnswers: number;
  percentage: number;
  timeTakenSeconds: number;
  difficulty: DifficultyLevel;
  skillBreakdown: SkillBreakdownEntry[];
  questionReviews: QuestionReviewEntry[];
  completedAt: string;
}

export interface RoadmapTopic {
  id: string;
  title: string;
  description: string;
  skillName: string;
  estimatedHours: number;
  resources: { title: string; url: string; type: ResourceType }[];
  assignment: string;
  completed: boolean;
  completedAt?: string;
  notes?: string;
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

export interface WeeklyScheduleItem {
  week: number;
  focus: string;
  hoursTarget: number;
  milestones: string[];
}

export interface LearningRoadmapDoc {
  id: string;
  userId: string;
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
  weeklySchedule: WeeklyScheduleItem[];
  completionPercentage: number;
  createdAt: string;
  updatedAt: string;
}

export interface LearningResourceDoc {
  id: string;
  title: string;
  url: string;
  provider: string;
  type: ResourceType;
  skillId: string;
  skillName: string;
  difficulty: DifficultyLevel;
  isFree: boolean;
  description: string;
  createdAt: string;
}

export interface DailyActivityLog {
  id: string;
  date: string; // YYYY-MM-DD
  minutesLearned: number;
  topicsCompleted: number;
  note: string;
}

export interface StudentProgressDoc {
  id: string;
  userId: string;
  totalMinutesLearned: number;
  currentStreakDays: number;
  longestStreakDays: number;
  dailyLogs: DailyActivityLog[];
  updatedAt: string;
}

export interface ChatMessageEntry {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  aiMode?: 'live' | 'fallback';
  createdAt: string;
}

export interface ChatHistoryDoc {
  id: string;
  userId: string;
  messages: ChatMessageEntry[];
  updatedAt: string;
}
