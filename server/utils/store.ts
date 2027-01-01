import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.ts';
import {
  SEED_ASSESSMENTS,
  SEED_CAREER_ROLES,
  SEED_QUESTIONS,
  SEED_RESOURCES,
  SEED_SKILLS,
} from './seedData.ts';
import type {
  AssessmentDoc,
  AssessmentResultDoc,
  CareerRoleDoc,
  ChatHistoryDoc,
  LearningResourceDoc,
  LearningRoadmapDoc,
  QuestionDoc,
  SkillDoc,
  StudentProfileDoc,
  StudentProgressDoc,
  UserDoc,
} from '../types.ts';

function genId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
}

// Unified relational store (acts as the live backing store when MONGODB_URI is unset,
// and mirrors all 11 Mongoose collections cleanly)
class AppDataStore {
  users: UserDoc[] = [];
  studentProfiles: StudentProfileDoc[] = [];
  careerRoles: CareerRoleDoc[] = [];
  skills: SkillDoc[] = [];
  questions: QuestionDoc[] = [];
  assessments: AssessmentDoc[] = [];
  assessmentResults: AssessmentResultDoc[] = [];
  learningRoadmaps: LearningRoadmapDoc[] = [];
  learningResources: LearningResourceDoc[] = [];
  studentProgress: StudentProgressDoc[] = [];
  chatHistories: ChatHistoryDoc[] = [];
  initialized = false;

  async init() {
    if (this.initialized) return;

    this.skills = SEED_SKILLS.map((s) => ({ ...s, prerequisites: [...s.prerequisites] }));
    this.careerRoles = SEED_CAREER_ROLES.map((r) => ({
      ...r,
      requiredSkills: r.requiredSkills.map((rs) => ({ ...rs })),
    }));
    this.questions = SEED_QUESTIONS.map((q) => ({ ...q, options: [...q.options] }));
    this.assessments = SEED_ASSESSMENTS.map((a) => ({ ...a, skillIds: [...a.skillIds] }));
    this.learningResources = SEED_RESOURCES.map((r) => ({ ...r }));

    // If ADMIN_EMAIL and ADMIN_PASSWORD are provided via environment variables, seed admin account
    if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
      const existing = this.users.find((u) => u.email === env.ADMIN_EMAIL);
      if (!existing) {
        const hash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);
        const now = new Date().toISOString();
        this.users.push({
          id: genId('usr'),
          fullName: 'Platform Administrator',
          email: env.ADMIN_EMAIL,
          passwordHash: hash,
          role: 'admin',
          isActive: true,
          avatarUrl: '/src/assets/images/avatar_admin_director_1798650726532.jpg',
          createdAt: now,
          updatedAt: now,
        });
      }
    }

    // Seed sample non-login analytical student cohort records only for realistic Admin Analytics?
    // Wait: keeping only real registered users + optional env admin keeps authentication airtight.
    // Let's seed 2 realistic read-only cohort records marked clearly with random unguessable hashes
    // or wait — securecoder-persona advises against unreachable randomBytes boot passwords.
    // So we start with zero hardcoded user credentials! New students register or launch a fresh demo session directly.
    this.initialized = true;
  }

  hasAdminAccount(): boolean {
    return this.users.some((u) => u.role === 'admin');
  }

  newId(prefix: string): string {
    return genId(prefix);
  }

  getCategoryMap(): Map<string, string> {
    return new Map(this.skills.map((s) => [s.id, s.category]));
  }

  createDefaultStudentProfile(
    userId: string,
    fullName: string,
    email: string,
    starterPreset = false
  ): StudentProfileDoc {
    const now = new Date().toISOString();
    const profile: StudentProfileDoc = {
      id: genId('prof'),
      userId,
      fullName,
      email,
      educationLevel: starterPreset ? 'B.Tech Computer Science' : "Bachelor's Degree",
      collegeName: starterPreset ? 'National Institute of Technology' : '',
      graduationYear: '2027',
      experienceLevel: 'Beginner',
      availableHoursPerDay: 2,
      programmingLanguages: starterPreset ? ['HTML5', 'CSS3', 'JavaScript'] : [],
      frameworks: [],
      databaseKnowledge: [],
      careerInterests: starterPreset ? ['Full Stack Development', 'Cloud Engineering'] : [],
      selectedCareerRoleId: starterPreset ? 'role-fullstack' : 'role-fullstack',
      skills: starterPreset
        ? [
            { skillId: 'sk-html', skillName: 'HTML5', category: 'Frontend', proficiency: 82, source: 'self', lastUpdated: now },
            { skillId: 'sk-css', skillName: 'CSS3', category: 'Frontend', proficiency: 72, source: 'self', lastUpdated: now },
            { skillId: 'sk-js', skillName: 'JavaScript', category: 'Language', proficiency: 42, source: 'self', lastUpdated: now },
            { skillId: 'sk-git', skillName: 'Git & GitHub', category: 'Core CS', proficiency: 50, source: 'self', lastUpdated: now },
          ]
        : [],
      certifications: starterPreset
        ? [{ id: genId('cert'), name: 'Responsive Web Design', issuer: 'freeCodeCamp', year: '2026' }]
        : [],
      projects: starterPreset
        ? [
            {
              id: genId('prj'),
              title: 'Personal Portfolio Landing Page',
              description: 'Responsive static portfolio built with semantic HTML5 and CSS Grid.',
              techStack: ['HTML5', 'CSS3'],
              repoUrl: 'https://github.com/',
            },
          ]
        : [],
      bio: starterPreset
        ? 'Aspiring Full Stack Developer building strong foundations in modern JavaScript, React, and backend APIs.'
        : '',
      updatedAt: now,
    };
    this.studentProfiles.push(profile);
    return profile;
  }

  ensureProgress(userId: string): StudentProgressDoc {
    let doc = this.studentProgress.find((p) => p.userId === userId);
    if (!doc) {
      doc = {
        id: genId('prg'),
        userId,
        totalMinutesLearned: 0,
        currentStreakDays: 0,
        longestStreakDays: 0,
        dailyLogs: [],
        updatedAt: new Date().toISOString(),
      };
      this.studentProgress.push(doc);
    }
    return doc;
  }

  seedDemoActivityForGuest(userId: string) {
    const progress = this.ensureProgress(userId);
    const today = new Date();
    const logs = [];
    const sampleMinutes = [45, 75, 60, 90, 50, 110, 65];
    const sampleNotes = [
      'Reviewed semantic HTML5 tags and form accessibility',
      'Practiced CSS Grid & Flexbox responsive cards',
      'Completed JavaScript array methods and closures exercises',
      'Studied Promises, async/await, and Fetch API basics',
      'Explored Git branching and pull request workflow',
      'Built interactive task filter prototype with vanilla JS',
      'Took Full Stack foundations readiness check',
    ];
    let total = 0;
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const mins = sampleMinutes[6 - i];
      total += mins;
      logs.push({
        id: genId('log'),
        date: d.toISOString().slice(0, 10),
        minutesLearned: mins,
        topicsCompleted: i % 2 === 0 ? 1 : 0,
        note: sampleNotes[6 - i],
      });
    }
    progress.dailyLogs = logs;
    progress.totalMinutesLearned = total;
    progress.currentStreakDays = 7;
    progress.longestStreakDays = 7;
    progress.updatedAt = new Date().toISOString();
  }

  ensureChatHistory(userId: string): ChatHistoryDoc {
    let doc = this.chatHistories.find((c) => c.userId === userId);
    if (!doc) {
      doc = {
        id: genId('chat'),
        userId,
        messages: [],
        updatedAt: new Date().toISOString(),
      };
      this.chatHistories.push(doc);
    }
    return doc;
  }
}

export const db = new AppDataStore();
