import mongoose, { Schema } from 'mongoose';

// 1. Users
const UserSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['student', 'admin'], default: 'student' },
    isActive: { type: Boolean, default: true },
    avatarUrl: { type: String },
    resetTokenHash: { type: String },
    resetTokenExpires: { type: Number },
  },
  { timestamps: true }
);

// 2. Skills
const SkillSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    category: {
      type: String,
      enum: ['Language', 'Frontend', 'Backend', 'Database', 'Cloud & DevOps', 'Data & AI', 'Testing', 'Core CS'],
      required: true,
    },
    description: { type: String, required: true },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
    prerequisites: [{ type: String }],
  },
  { timestamps: true }
);

// 3. CareerRoles
const CareerRoleSchema = new Schema(
  {
    title: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true },
    averageSalaryRange: { type: String, default: '$70k - $130k' },
    demandLevel: { type: String, enum: ['High', 'Very High', 'Growing'], default: 'High' },
    estimatedWeeks: { type: Number, default: 16 },
    requiredSkills: [
      {
        skillId: { type: String, required: true },
        skillName: { type: String, required: true },
        requiredProficiency: { type: Number, min: 0, max: 100, required: true },
        priority: { type: String, enum: ['Core', 'Important', 'Recommended'], default: 'Core' },
      },
    ],
  },
  { timestamps: true }
);

// 4. StudentProfiles
const StudentProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    fullName: { type: String, required: true },
    email: { type: String, required: true },
    educationLevel: { type: String, default: "Bachelor's Degree" },
    collegeName: { type: String, default: '' },
    graduationYear: { type: String, default: '2027' },
    experienceLevel: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], default: 'Beginner' },
    availableHoursPerDay: { type: Number, default: 2, min: 0.5, max: 12 },
    programmingLanguages: [{ type: String }],
    frameworks: [{ type: String }],
    databaseKnowledge: [{ type: String }],
    careerInterests: [{ type: String }],
    selectedCareerRoleId: { type: String },
    skills: [
      {
        skillId: { type: String, required: true },
        skillName: { type: String, required: true },
        category: { type: String, required: true },
        proficiency: { type: Number, min: 0, max: 100, default: 30 },
        source: { type: String, enum: ['self', 'assessment', 'blended'], default: 'self' },
        lastUpdated: { type: String },
      },
    ],
    certifications: [
      {
        id: String,
        name: String,
        issuer: String,
        year: String,
      },
    ],
    projects: [
      {
        id: String,
        title: String,
        description: String,
        techStack: [String],
        repoUrl: String,
      },
    ],
    githubUrl: { type: String, default: '' },
    portfolioUrl: { type: String, default: '' },
    weeklyDigestEnabled: { type: Boolean, default: true },
    streakRemindersEnabled: { type: Boolean, default: true },
    bio: { type: String, default: '' },
  },
  { timestamps: true }
);

// 5. Questions
const QuestionSchema = new Schema(
  {
    skillId: { type: String, required: true, index: true },
    skillName: { type: String, required: true },
    careerRoleSlug: { type: String },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], required: true },
    questionText: { type: String, required: true },
    options: [{ type: String, required: true }],
    correctAnswerIndex: { type: Number, required: true, min: 0, max: 3 },
    explanation: { type: String, required: true },
    points: { type: Number, default: 10 },
  },
  { timestamps: true }
);

// 6. Assessments
const AssessmentSchema = new Schema(
  {
    title: { type: String, required: true },
    description: { type: String, required: true },
    careerRoleId: { type: String },
    skillIds: [{ type: String }],
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
    durationMinutes: { type: Number, default: 15 },
    questionCount: { type: Number, default: 8 },
  },
  { timestamps: true }
);

// 7. AssessmentResults
const AssessmentResultSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assessmentId: { type: String, required: true },
    assessmentTitle: { type: String, required: true },
    score: { type: Number, required: true },
    totalQuestions: { type: Number, required: true },
    correctAnswers: { type: Number, required: true },
    percentage: { type: Number, required: true },
    timeTakenSeconds: { type: Number, default: 0 },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Medium' },
    skillBreakdown: [
      {
        skillId: String,
        skillName: String,
        correct: Number,
        total: Number,
        percentage: Number,
      },
    ],
    questionReviews: [
      {
        questionId: String,
        questionText: String,
        skillName: String,
        options: [String],
        selectedIndex: Number,
        correctAnswerIndex: Number,
        isCorrect: Boolean,
        explanation: String,
      },
    ],
    completedAt: { type: String, required: true },
  },
  { timestamps: true }
);

// 8. LearningRoadmaps
const LearningRoadmapSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    careerRoleId: { type: String, required: true },
    careerRoleTitle: { type: String, required: true },
    title: { type: String, required: true },
    summary: { type: String, required: true },
    aiMode: { type: String, enum: ['live', 'fallback'], default: 'fallback' },
    aiNote: { type: String },
    hoursPerDay: { type: Number, default: 2 },
    experienceLevel: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'], default: 'Beginner' },
    totalEstimatedWeeks: { type: Number, default: 12 },
    phases: [Schema.Types.Mixed],
    majorProject: Schema.Types.Mixed,
    weeklySchedule: [Schema.Types.Mixed],
    completionPercentage: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// 9. LearningResources
const LearningResourceSchema = new Schema(
  {
    title: { type: String, required: true },
    url: { type: String, required: true },
    provider: { type: String, required: true },
    type: {
      type: String,
      enum: [
        'Documentation',
        'YouTube Tutorial',
        'Free Course',
        'Practice Website',
        'Coding Platform',
        'Project Tutorial',
      ],
      required: true,
    },
    skillId: { type: String, required: true, index: true },
    skillName: { type: String, required: true },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], default: 'Easy' },
    isFree: { type: Boolean, default: true },
    description: { type: String, default: '' },
  },
  { timestamps: true }
);

// 10. StudentProgress
const StudentProgressSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    totalMinutesLearned: { type: Number, default: 0 },
    currentStreakDays: { type: Number, default: 0 },
    longestStreakDays: { type: Number, default: 0 },
    dailyLogs: [
      {
        id: String,
        date: String,
        minutesLearned: Number,
        topicsCompleted: Number,
        note: String,
      },
    ],
  },
  { timestamps: true }
);

// 11. ChatHistory
const ChatHistorySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
    messages: [
      {
        id: String,
        role: { type: String, enum: ['user', 'assistant'] },
        content: String,
        aiMode: { type: String, enum: ['live', 'fallback'] },
        createdAt: String,
      },
    ],
  },
  { timestamps: true }
);

export const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
export const SkillModel = mongoose.models.Skill || mongoose.model('Skill', SkillSchema);
export const CareerRoleModel = mongoose.models.CareerRole || mongoose.model('CareerRole', CareerRoleSchema);
export const StudentProfileModel =
  mongoose.models.StudentProfile || mongoose.model('StudentProfile', StudentProfileSchema);
export const QuestionModel = mongoose.models.Question || mongoose.model('Question', QuestionSchema);
export const AssessmentModel = mongoose.models.Assessment || mongoose.model('Assessment', AssessmentSchema);
export const AssessmentResultModel =
  mongoose.models.AssessmentResult || mongoose.model('AssessmentResult', AssessmentResultSchema);
export const LearningRoadmapModel =
  mongoose.models.LearningRoadmap || mongoose.model('LearningRoadmap', LearningRoadmapSchema);
export const LearningResourceModel =
  mongoose.models.LearningResource || mongoose.model('LearningResource', LearningResourceSchema);
export const StudentProgressModel =
  mongoose.models.StudentProgress || mongoose.model('StudentProgress', StudentProgressSchema);
export const ChatHistoryModel = mongoose.models.ChatHistory || mongoose.model('ChatHistory', ChatHistorySchema);
