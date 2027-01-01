import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.ts';
import type {
  CareerRoleDoc,
  ChatMessageEntry,
  DifficultyLevel,
  LearningResourceDoc,
  LearningRoadmapDoc,
  RoadmapPhase,
  SkillDoc,
  StudentProfileDoc,
  WeeklyScheduleItem,
} from '../types.ts';
import type { CodingChallengeItem } from '../utils/challengesData.ts';
import type { SkillGapAnalysisResult } from '../utils/skillGapEngine.ts';
import { db } from '../utils/store.ts';

let clientInstance: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  if (!env.GEMINI_API_KEY) return null;
  if (!clientInstance) {
    clientInstance = new GoogleGenAI({
      apiKey: env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return clientInstance;
}

function pickVerifiedResources(skillName: string, catalog: LearningResourceDoc[]) {
  const normalized = skillName.toLowerCase();
  const direct = catalog.filter((r) => r.skillName.toLowerCase() === normalized);
  if (direct.length > 0) {
    return direct.slice(0, 2).map((r) => ({ title: r.title, url: r.url, type: r.type }));
  }
  const fuzzy = catalog.filter(
    (r) => r.skillName.toLowerCase().includes(normalized) || normalized.includes(r.skillName.toLowerCase())
  );
  if (fuzzy.length > 0) {
    return fuzzy.slice(0, 2).map((r) => ({ title: r.title, url: r.url, type: r.type }));
  }
  return [{ title: 'Developer Roadmaps (roadmap.sh)', url: 'https://roadmap.sh/', type: 'Free Course' as const }];
}

function sortByPrerequisites(skillNames: string[], allSkills: SkillDoc[]): string[] {
  const skillMap = new Map(allSkills.map((s) => [s.name, s]));
  const visited = new Set<string>();
  const ordered: string[] = [];
  const targetSet = new Set(skillNames);

  function visit(name: string) {
    if (visited.has(name)) return;
    visited.add(name);
    const meta = skillMap.get(name);
    if (meta) {
      for (const pre of meta.prerequisites) {
        if (targetSet.has(pre)) visit(pre);
      }
    }
    ordered.push(name);
  }

  for (const name of skillNames) {
    visit(name);
  }
  return ordered;
}

export async function generateSkillGapExplanation(
  profile: StudentProfileDoc,
  gap: SkillGapAnalysisResult
): Promise<{ explanation: string; actionSteps: string[]; aiMode: 'live' | 'fallback'; aiNote?: string }> {
  const fallbackResult = () => {
    const missingNames = gap.missingSkills.map((s) => s.skillName);
    const weakNames = gap.weakSkills.map((s) => s.skillName);
    const strongNames = gap.strongSkills.map((s) => s.skillName);

    const parts: string[] = [];
    parts.push(
      `Your current readiness for ${gap.careerRoleTitle} is ${gap.overallReadinessPercentage}% (skill gap: ${gap.overallGapPercentage}%).`
    );
    if (strongNames.length > 0) {
      parts.push(
        `You already have a solid footing in ${strongNames.join(', ')}. Keep applying these skills inside real project work so they remain interview-ready.`
      );
    }
    if (missingNames.length > 0) {
      parts.push(
        `Your biggest opportunity comes from mastering missing role skills: ${missingNames.join(', ')}. Start with foundational prerequisites first so later frameworks feel intuitive instead of overwhelming.`
      );
    }
    if (weakNames.length > 0) {
      parts.push(
        `For skills marked as Weak (${weakNames.join(', ')}), focus on active coding practice rather than passive reading, then retake assessments to confirm improvement.`
      );
    }

    const actionSteps = [
      missingNames[0]
        ? `Week 1 Priority: Learn ${missingNames[0]} fundamentals and complete one mini coding exercise.`
        : `Week 1 Priority: Deepen architecture mastery on ${gap.needsImprovementSkills[0]?.skillName || gap.careerRoleTitle}.`,
      `Dedicate ${profile.availableHoursPerDay} hour(s) daily using structured phases inside your Learning Roadmap.`,
      `Complete one role-aligned assessment each week to validate measurable readiness gains.`,
    ];

    return {
      explanation: parts.join(' '),
      actionSteps,
      aiMode: 'fallback' as const,
      aiNote: 'Generated using rule-based analysis engine (fallback mode).',
    };
  };

  const ai = getGeminiClient();
  if (!ai) return fallbackResult();

  try {
    const summaryPrompt = `Explain this student's skill gap analysis in warm, clear, plain English suitable for a motivated learner.
Career Goal: ${gap.careerRoleTitle}
Experience Level: ${profile.experienceLevel}
Available Study Time: ${profile.availableHoursPerDay} hours/day
Overall Readiness: ${gap.overallReadinessPercentage}% (Gap: ${gap.overallGapPercentage}%)
Strong Skills: ${gap.strongSkills.map((s) => `${s.skillName} (${s.currentProficiency}%)`).join(', ') || 'None yet'}
Needs Improvement: ${gap.needsImprovementSkills.map((s) => `${s.skillName} (${s.currentProficiency}/${s.requiredProficiency}%)`).join(', ') || 'None'}
Weak Skills: ${gap.weakSkills.map((s) => `${s.skillName} (${s.currentProficiency}/${s.requiredProficiency}%)`).join(', ') || 'None'}
Missing Skills: ${gap.missingSkills.map((s) => `${s.skillName} (target ${s.requiredProficiency}%)`).join(', ') || 'None'}

Return JSON with:
- "explanation": 2 concise, encouraging paragraphs explaining what the gaps mean and the smartest prerequisite sequence to close them.
- "actionSteps": 3 to 4 crisp, practical next steps.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: summaryPrompt,
      system_instruction:
        'You are a senior software engineering mentor helping students interpret technical skill gap analyses clearly without jargon.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            explanation: { type: 'string' },
            actionSteps: { type: 'array', items: { type: 'string' } },
          },
          required: ['explanation', 'actionSteps'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) return fallbackResult();
    const parsed = JSON.parse(raw) as { explanation: string; actionSteps: string[] };
    if (!parsed.explanation || !Array.isArray(parsed.actionSteps)) return fallbackResult();
    return {
      explanation: parsed.explanation,
      actionSteps: parsed.actionSteps.slice(0, 5),
      aiMode: 'live',
    };
  } catch (err) {
    console.warn('[AI] Skill gap explanation fallback triggered:', err instanceof Error ? err.message : String(err));
    return fallbackResult();
  }
}

function buildRuleBasedRoadmap(
  userId: string,
  profile: StudentProfileDoc,
  role: CareerRoleDoc,
  gap: SkillGapAnalysisResult
): LearningRoadmapDoc {
  const skillsToLearn = [
    ...gap.missingSkills.map((s) => s.skillName),
    ...gap.weakSkills.map((s) => s.skillName),
    ...gap.needsImprovementSkills.map((s) => s.skillName),
  ];

  const targetSkillNames =
    skillsToLearn.length > 0 ? skillsToLearn : role.requiredSkills.slice(0, 6).map((s) => s.skillName);

  const orderedSkills = sortByPrerequisites(targetSkillNames, db.skills);
  const hoursPerDay = Math.max(0.5, profile.availableHoursPerDay || 2);
  const weeklyHours = Math.max(4, Math.round(hoursPerDay * 6));

  const phaseCount = Math.min(4, Math.max(2, Math.ceil(orderedSkills.length / 2)));
  const chunkSize = Math.ceil(orderedSkills.length / phaseCount);
  const phaseTitles = [
    'Foundations & Core Syntax',
    'Applied Frameworks & Architecture',
    'Integration, Data & Security',
    'Testing, Deployment & Portfolio Polish',
  ];

  const phases: RoadmapPhase[] = [];
  let totalWeeks = 0;

  for (let p = 0; p < phaseCount; p++) {
    const slice = orderedSkills.slice(p * chunkSize, (p + 1) * chunkSize);
    if (slice.length === 0) continue;

    const topics = slice.map((skillName) => {
      const gapItem = gap.allSkillsComparison.find((g) => g.skillName === skillName);
      const skillMeta = db.skills.find((s) => s.name === skillName);
      const estHours = gapItem?.status === 'Missing' ? 12 : gapItem?.status === 'Weak' ? 9 : 6;
      return {
        id: db.newId('top'),
        title: `Master ${skillName} Essentials`,
        description:
          skillMeta?.description ||
          `Build practical proficiency in ${skillName} aligned with ${role.title} production expectations.`,
        skillName,
        estimatedHours: estHours,
        resources: pickVerifiedResources(skillName, db.learningResources),
        assignment: `Complete a hands-on ${skillName} lab: implement core patterns, write clean documentation, and verify edge cases.`,
        completed: false,
      };
    });

    const phaseHours = topics.reduce((sum, t) => sum + t.estimatedHours, 0);
    const estWeeks = Math.max(1, Math.ceil(phaseHours / weeklyHours));
    totalWeeks += estWeeks;

    phases.push({
      id: db.newId('ph'),
      phaseNumber: p + 1,
      title: phaseTitles[p] || `Phase ${p + 1}: Advanced Practice`,
      objective: `Close key skill gaps in ${slice.join(', ')} through guided labs and a working mini project.`,
      estimatedWeeks: estWeeks,
      topics,
      miniProject: {
        title: `${slice[0]} Practical Mini Project`,
        description: `Build a small, deployable feature combining ${slice.join(' and ')} to demonstrate real competency.`,
        deliverables: [
          'Clean GitHub repository with setup README',
          'Working core feature with input validation',
          'Self-review checklist mapping concepts learned',
        ],
      },
    });
  }

  const weeklySchedule: WeeklyScheduleItem[] = [];
  let currentWeek = 1;
  for (const phase of phases) {
    for (let w = 0; w < phase.estimatedWeeks; w++) {
      weeklySchedule.push({
        week: currentWeek,
        focus: `${phase.title} — ${phase.topics.map((t) => t.skillName).join(', ')}`,
        hoursTarget: weeklyHours,
        milestones:
          w === phase.estimatedWeeks - 1
            ? [`Complete mini project: ${phase.miniProject.title}`, 'Take a role-aligned skill quiz']
            : [`Study ${phase.topics[0]?.skillName || role.title} core concepts`, 'Finish scheduled practical lab'],
      });
      currentWeek++;
    }
  }

  const now = new Date().toISOString();
  return {
    id: db.newId('rm'),
    userId,
    careerRoleId: role.id,
    careerRoleTitle: role.title,
    title: `${role.title} Personalized Roadmap`,
    summary: `A prerequisite-ordered ${totalWeeks}-week plan targeting ${orderedSkills.join(', ')} at ${hoursPerDay} hrs/day based on your ${profile.experienceLevel} level and current ${gap.overallReadinessPercentage}% readiness.`,
    aiMode: 'fallback',
    aiNote: 'Generated via rule-based curriculum builder (fallback mode).',
    hoursPerDay,
    experienceLevel: profile.experienceLevel,
    totalEstimatedWeeks: totalWeeks,
    phases,
    majorProject: {
      title: `Production-Ready ${role.title} Capstone`,
      description: `Design, test, and deploy an end-to-end portfolio project showcasing ${role.requiredSkills.slice(0, 5).map((r) => r.skillName).join(', ')}.`,
      techStack: role.requiredSkills.slice(0, 5).map((r) => r.skillName),
      features: [
        'Clean architecture with modular folders and environment configuration',
        'Role-aligned core workflows with robust validation and error handling',
        'Automated tests and public documentation suitable for technical interviews',
        'Live deployment link with architecture walkthrough notes',
      ],
    },
    weeklySchedule,
    completionPercentage: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export async function generatePersonalizedRoadmap(
  userId: string,
  profile: StudentProfileDoc,
  role: CareerRoleDoc,
  gap: SkillGapAnalysisResult,
  customHoursPerDay?: number,
  customFocusNote?: string
): Promise<LearningRoadmapDoc> {
  const effectiveProfile = {
    ...profile,
    availableHoursPerDay: customHoursPerDay || profile.availableHoursPerDay || 2,
  };

  const ai = getGeminiClient();
  if (!ai) return buildRuleBasedRoadmap(userId, effectiveProfile, role, gap);

  try {
    const prompt = `Create a structured, prerequisite-ordered learning roadmap for this student:
Target Career Role: ${role.title} (${role.description})
Experience Level: ${effectiveProfile.experienceLevel}
Available Study Hours Per Day: ${effectiveProfile.availableHoursPerDay}
Existing Strong Skills: ${gap.strongSkills.map((s) => `${s.skillName} (${s.currentProficiency}%)`).join(', ') || 'None yet'}
Skills Needing Improvement: ${gap.needsImprovementSkills.map((s) => `${s.skillName} (${s.currentProficiency}% vs ${s.requiredProficiency}%)`).join(', ') || 'None'}
Weak Skills: ${gap.weakSkills.map((s) => `${s.skillName} (${s.currentProficiency}% vs ${s.requiredProficiency}%)`).join(', ') || 'None'}
Missing Skills: ${gap.missingSkills.map((s) => s.skillName).join(', ') || 'None'}
${customFocusNote ? `Student Focus Note: ${customFocusNote}` : ''}

Rules:
- Order phases and topics strictly by prerequisite sequence.
- Do NOT include skills already mastered at Strong level unless briefly referenced in projects.
- Produce 3 to 4 logical learning phases, each with 2 to 3 concrete topics, estimated hours, practical assignment, and a miniProject.
- Include a portfolio-grade majorProject and a week-by-week weeklySchedule matching the hours per day.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are a Principal Engineering Curriculum Architect. Return clean, realistic JSON matching the requested schema. Do not include fake URLs.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            summary: { type: 'string' },
            totalEstimatedWeeks: { type: 'number' },
            phases: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  objective: { type: 'string' },
                  estimatedWeeks: { type: 'number' },
                  topics: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        title: { type: 'string' },
                        description: { type: 'string' },
                        skillName: { type: 'string' },
                        estimatedHours: { type: 'number' },
                        assignment: { type: 'string' },
                      },
                      required: ['title', 'description', 'skillName', 'estimatedHours', 'assignment'],
                    },
                  },
                  miniProject: {
                    type: 'object',
                    properties: {
                      title: { type: 'string' },
                      description: { type: 'string' },
                      deliverables: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['title', 'description', 'deliverables'],
                  },
                },
                required: ['title', 'objective', 'estimatedWeeks', 'topics', 'miniProject'],
              },
            },
            majorProject: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                description: { type: 'string' },
                techStack: { type: 'array', items: { type: 'string' } },
                features: { type: 'array', items: { type: 'string' } },
              },
              required: ['title', 'description', 'techStack', 'features'],
            },
            weeklySchedule: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  week: { type: 'number' },
                  focus: { type: 'string' },
                  hoursTarget: { type: 'number' },
                  milestones: { type: 'array', items: { type: 'string' } },
                },
                required: ['week', 'focus', 'hoursTarget', 'milestones'],
              },
            },
          },
          required: ['title', 'summary', 'totalEstimatedWeeks', 'phases', 'majorProject', 'weeklySchedule'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) return buildRuleBasedRoadmap(userId, effectiveProfile, role, gap);
    const parsed = JSON.parse(raw) as {
      title: string;
      summary: string;
      totalEstimatedWeeks: number;
      phases: Array<{
        title: string;
        objective: string;
        estimatedWeeks: number;
        topics: Array<{
          title: string;
          description: string;
          skillName: string;
          estimatedHours: number;
          assignment: string;
        }>;
        miniProject: { title: string; description: string; deliverables: string[] };
      }>;
      majorProject: { title: string; description: string; techStack: string[]; features: string[] };
      weeklySchedule: WeeklyScheduleItem[];
    };

    if (!Array.isArray(parsed.phases) || parsed.phases.length === 0) {
      return buildRuleBasedRoadmap(userId, effectiveProfile, role, gap);
    }

    const now = new Date().toISOString();
    const phases: RoadmapPhase[] = parsed.phases.map((ph, idx) => ({
      id: db.newId('ph'),
      phaseNumber: idx + 1,
      title: ph.title,
      objective: ph.objective,
      estimatedWeeks: Math.max(1, Math.round(ph.estimatedWeeks || 2)),
      topics: (ph.topics || []).map((t) => ({
        id: db.newId('top'),
        title: t.title,
        description: t.description,
        skillName: t.skillName,
        estimatedHours: Math.max(1, Math.round(t.estimatedHours || 6)),
        resources: pickVerifiedResources(t.skillName, db.learningResources),
        assignment: t.assignment,
        completed: false,
      })),
      miniProject: ph.miniProject || {
        title: `${ph.title} Mini Project`,
        description: `Apply concepts from ${ph.title} in a small deployable project.`,
        deliverables: ['Working source code', 'README setup instructions'],
      },
    }));

    return {
      id: db.newId('rm'),
      userId,
      careerRoleId: role.id,
      careerRoleTitle: role.title,
      title: parsed.title || `${role.title} Personalized Roadmap`,
      summary: parsed.summary,
      aiMode: 'live',
      hoursPerDay: effectiveProfile.availableHoursPerDay,
      experienceLevel: effectiveProfile.experienceLevel,
      totalEstimatedWeeks: Math.max(
        1,
        Math.round(parsed.totalEstimatedWeeks || phases.reduce((s, p) => s + p.estimatedWeeks, 0))
      ),
      phases,
      majorProject: parsed.majorProject,
      weeklySchedule: (parsed.weeklySchedule || []).slice(0, 24),
      completionPercentage: 0,
      createdAt: now,
      updatedAt: now,
    };
  } catch (err) {
    console.warn('[AI] Roadmap generation fallback triggered:', err instanceof Error ? err.message : String(err));
    return buildRuleBasedRoadmap(userId, effectiveProfile, role, gap);
  }
}

export async function generateAssistantReply(
  question: string,
  profile: StudentProfileDoc,
  history: ChatMessageEntry[],
  careerRoleTitle: string,
  gapSummary?: string
): Promise<{ content: string; aiMode: 'live' | 'fallback' }> {
  const buildFallback = () => {
    const q = question.toLowerCase();
    if (q.includes('interview')) {
      return {
        content: `For ${careerRoleTitle} interviews, focus on three areas:\n\n1. Core Fundamentals: Explain real projects you built and justify technical choices (state management, API design, database schema).\n2. Practical Coding: Practice arrays, hash maps, SQL joins, and clean error handling under a 25-minute timer.\n3. System Walkthrough: Draw the request flow from React UI → Express API → Auth middleware → Database.\n\n*(Rule-based mentor fallback mode)*`,
        aiMode: 'fallback' as const,
      };
    }
    if (q.includes('project')) {
      return {
        content: `Here are 3 strong portfolio project ideas for ${careerRoleTitle}:\n\n1. Smart Study Tracker: Auth-protected workspace with weekly charts, streak tracking, and REST APIs.\n2. Issue & Sprint Manager: Role-based boards, search filters, pagination, and MongoDB aggregations.\n3. Resume & Skill Matcher: Upload/enter skills, compare against target roles, and export improvement steps.\n\n*(Rule-based mentor fallback mode)*`,
        aiMode: 'fallback' as const,
      };
    }
    if (q.includes('roadmap') || q.includes('learn next') || q.includes('start')) {
      return {
        content: `Based on your goal (${careerRoleTitle}) and ${profile.availableHoursPerDay} hrs/day availability, follow prerequisite order: strengthen your lowest-scoring Core skill first, build one small feature with it, then take a timed skill assessment to confirm readiness.\n\n${gapSummary ? `Current context: ${gapSummary}` : ''}\n\n*(Rule-based mentor fallback mode)*`,
        aiMode: 'fallback' as const,
      };
    }
    return {
      content: `Great question for your ${careerRoleTitle} journey! Break "${question.slice(0, 80)}" into three steps:\n\n1. Identify the core concept and write a 10-line minimal example.\n2. Check how it connects to your current stack (${profile.skills.slice(0, 4).map((s) => s.skillName).join(', ') || 'web fundamentals'}).\n3. Practice explaining the trade-off out loud as if answering an interviewer.\n\n*(Rule-based mentor fallback mode)*`,
      aiMode: 'fallback' as const,
    };
  };

  const ai = getGeminiClient();
  if (!ai) return buildFallback();

  try {
    const recentHistory = history.slice(-6).map((m) => `${m.role === 'user' ? 'Student' : 'Mentor'}: ${m.content}`).join('\n');
    const systemInstruction = `You are Sandhya AI Learning Assistant, a clear, encouraging senior software engineer mentoring a student aiming to become a ${careerRoleTitle}.
Student Context: Experience=${profile.experienceLevel}, Hours/day=${profile.availableHoursPerDay}, Known Skills=${profile.skills.map((s) => `${s.skillName} (${s.proficiency}%)`).join(', ') || 'Beginner'}.
${gapSummary ? `Skill Gap Snapshot: ${gapSummary}` : ''}
Guidelines: Give concise, understandable, actionable answers using short bullet points or small clean code snippets when helpful.`;

    const prompt = recentHistory
      ? `Recent conversation:\n${recentHistory}\n\nStudent: ${question}`
      : question;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: systemInstruction,
      store: false,
    });

    const text = interaction.output_text?.trim();
    if (!text) return buildFallback();
    return { content: text, aiMode: 'live' };
  } catch (err) {
    console.warn('[AI] Chat fallback triggered:', err instanceof Error ? err.message : String(err));
    return buildFallback();
  }
}

// Point 2: Resume Upload & AI Skill Extraction (supports PDF base64 or plain text)
export interface ResumeExtractionResult {
  extractedSkills: Array<{ skillId: string; skillName: string; category: string; estimatedProficiency: number }>;
  programmingLanguages: string[];
  frameworks: string[];
  databaseKnowledge: string[];
  collegeName?: string;
  graduationYear?: string;
  certifications: Array<{ name: string; issuer: string; year: string }>;
  projects: Array<{ title: string; description: string; techStack: string[] }>;
  summary: string;
  aiMode: 'live' | 'fallback';
}

export async function extractSkillsFromResume(params: {
  textContent?: string;
  fileBase64?: string;
  mimeType?: string;
  catalog: SkillDoc[];
}): Promise<ResumeExtractionResult> {
  const keywordAliases: Array<{ pattern: RegExp; skillId: string }> = [
    { pattern: /\bhtml5?\b/i, skillId: 'sk-html' },
    { pattern: /\bcss3?\b|\btailwind\b/i, skillId: 'sk-css' },
    { pattern: /\bjavascript\b|\bes6\b/i, skillId: 'sk-js' },
    { pattern: /\btypescript\b/i, skillId: 'sk-ts' },
    { pattern: /\breact(\.js|js)?\b/i, skillId: 'sk-react' },
    { pattern: /\bnext(\.js|js)?\b/i, skillId: 'sk-next' },
    { pattern: /\bnode(\.js|js)?\b/i, skillId: 'sk-node' },
    { pattern: /\bexpress(\.js|js)?\b/i, skillId: 'sk-express' },
    { pattern: /\brest\s*apis?\b|\brestful\b/i, skillId: 'sk-rest' },
    { pattern: /\bmongodb\b|\bmongoose\b/i, skillId: 'sk-mongo' },
    { pattern: /\bmysql\b|\bsql\b/i, skillId: 'sk-sql' },
    { pattern: /\bpostgres(ql)?\b/i, skillId: 'sk-postgres' },
    { pattern: /\bpython\b/i, skillId: 'sk-python' },
    { pattern: /\bdjango\b/i, skillId: 'sk-django' },
    { pattern: /\bfastapi\b/i, skillId: 'sk-fastapi' },
    { pattern: /\bjava\b(?!script)/i, skillId: 'sk-java' },
    { pattern: /\bspring\s*boot\b/i, skillId: 'sk-spring' },
    { pattern: /\bgit(hub)?\b/i, skillId: 'sk-git' },
    { pattern: /\bdata structures\b|\balgorithms\b|\bdsa\b/i, skillId: 'sk-dsa' },
    { pattern: /\bjwt\b|\boauth\b|\bbcrypt\b|\bsecurity\b/i, skillId: 'sk-auth' },
    { pattern: /\bjest\b|\bvitest\b|\bplaywright\b|\bunit test/i, skillId: 'sk-testing' },
    { pattern: /\bselenium\b|\bqa automation\b/i, skillId: 'sk-selenium' },
    { pattern: /\bpandas\b|\bnumpy\b/i, skillId: 'sk-pandas' },
    { pattern: /\bpower\s*bi\b|\btableau\b|\bmatplotlib\b|\bvisualiz/i, skillId: 'sk-viz' },
    { pattern: /\bstatistics\b|\bprobability\b/i, skillId: 'sk-stats' },
    { pattern: /\bmachine learning\b|\bscikit/i, skillId: 'sk-ml' },
    { pattern: /\bdeep learning\b|\bpytorch\b|\bllm\b|\btransformer/i, skillId: 'sk-dl' },
    { pattern: /\blinux\b|\bbash\b|\bshell\b/i, skillId: 'sk-linux' },
    { pattern: /\bdocker\b/i, skillId: 'sk-docker' },
    { pattern: /\bkubernetes\b|\bk8s\b/i, skillId: 'sk-k8s' },
    { pattern: /\baws\b|\bamazon web services\b|\bcloud\b/i, skillId: 'sk-aws' },
    { pattern: /\bci\/cd\b|\bgithub actions\b|\bjenkins\b/i, skillId: 'sk-cicd' },
  ];

  const fallbackExtract = (): ResumeExtractionResult => {
    const sourceText = params.textContent || '';
    const found = new Map<string, SkillDoc>();
    for (const alias of keywordAliases) {
      if (alias.pattern.test(sourceText)) {
        const meta = params.catalog.find((s) => s.id === alias.skillId);
        if (meta) found.set(meta.id, meta);
      }
    }
    const list = Array.from(found.values());
    const gradMatch = sourceText.match(/\b(202[4-9]|2030)\b/);
    return {
      extractedSkills: list.map((s) => ({
        skillId: s.id,
        skillName: s.name,
        category: s.category,
        estimatedProficiency: s.difficulty === 'Easy' ? 75 : s.difficulty === 'Medium' ? 60 : 50,
      })),
      programmingLanguages: list.filter((s) => s.category === 'Language').map((s) => s.name),
      frameworks: list.filter((s) => s.category === 'Frontend' || s.category === 'Backend').map((s) => s.name),
      databaseKnowledge: list.filter((s) => s.category === 'Database').map((s) => s.name),
      graduationYear: gradMatch ? gradMatch[1] : undefined,
      certifications: [],
      projects: [],
      summary:
        list.length > 0
          ? `Matched ${list.length} technical skills from your resume text using rule-based parsing.`
          : 'No catalog skills matched automatically. Paste plain resume text with skill names (e.g., React, Python, SQL, Node.js).',
      aiMode: 'fallback',
    };
  };

  const ai = getGeminiClient();
  if (!ai) return fallbackExtract();

  try {
    const allowedList = params.catalog.map((s) => `${s.id}: ${s.name} (${s.category})`).join('\n');
    const instruction = `Extract technical skills, academic metadata, certifications, and up to 3 notable projects from this resume.
Map every detected skill strictly to the closest matching skillId from this catalog:\n${allowedList}\n\nEstimate proficiency realistically from 40 to 90 based on context (listed only=50, used in project=65-75, internship/production=80+). Return structured JSON.`;

    const inputBlocks =
      params.fileBase64 && params.mimeType === 'application/pdf'
        ? [
            { type: 'document' as const, mime_type: 'application/pdf', data: params.fileBase64 },
            { type: 'text' as const, text: instruction },
          ]
        : `${instruction}\n\nResume Text:\n${(params.textContent || '').slice(0, 12000)}`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: inputBlocks,
      system_instruction: 'You are an expert technical recruiter extracting structured engineering profiles from resumes.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            extractedSkills: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  skillId: { type: 'string' },
                  estimatedProficiency: { type: 'number' },
                },
                required: ['skillId', 'estimatedProficiency'],
              },
            },
            collegeName: { type: 'string' },
            graduationYear: { type: 'string' },
            certifications: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  issuer: { type: 'string' },
                  year: { type: 'string' },
                },
                required: ['name'],
              },
            },
            projects: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  techStack: { type: 'array', items: { type: 'string' } },
                },
                required: ['title', 'description'],
              },
            },
            summary: { type: 'string' },
          },
          required: ['extractedSkills', 'summary'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) return fallbackExtract();
    const parsed = JSON.parse(raw) as {
      extractedSkills: Array<{ skillId: string; estimatedProficiency: number }>;
      collegeName?: string;
      graduationYear?: string;
      certifications?: Array<{ name: string; issuer?: string; year?: string }>;
      projects?: Array<{ title: string; description: string; techStack?: string[] }>;
      summary: string;
    };

    const validSkills = new Map<string, { skillId: string; skillName: string; category: string; estimatedProficiency: number }>();
    for (const item of parsed.extractedSkills || []) {
      const meta = params.catalog.find((s) => s.id === item.skillId);
      if (meta) {
        validSkills.set(meta.id, {
          skillId: meta.id,
          skillName: meta.name,
          category: meta.category,
          estimatedProficiency: Math.max(30, Math.min(95, Math.round(item.estimatedProficiency || 60))),
        });
      }
    }
    const list = Array.from(validSkills.values());
    return {
      extractedSkills: list,
      programmingLanguages: list.filter((s) => s.category === 'Language').map((s) => s.skillName),
      frameworks: list.filter((s) => s.category === 'Frontend' || s.category === 'Backend').map((s) => s.skillName),
      databaseKnowledge: list.filter((s) => s.category === 'Database').map((s) => s.skillName),
      collegeName: parsed.collegeName || undefined,
      graduationYear: parsed.graduationYear || undefined,
      certifications: (parsed.certifications || []).slice(0, 5).map((c) => ({
        name: c.name,
        issuer: c.issuer || 'Verified Issuer',
        year: c.year || '2026',
      })),
      projects: (parsed.projects || []).slice(0, 4).map((p) => ({
        title: p.title,
        description: p.description,
        techStack: Array.isArray(p.techStack) ? p.techStack : [],
      })),
      summary: parsed.summary,
      aiMode: 'live',
    };
  } catch (err) {
    console.warn('[AI] Resume extraction fallback triggered:', err instanceof Error ? err.message : String(err));
    return fallbackExtract();
  }
}

// Point 3: Mock Interview Simulator
export async function generateInterviewQuestion(params: {
  careerRoleTitle: string;
  targetSkill: string;
  interviewType: 'Technical' | 'Behavioral' | 'Mixed';
  difficulty: DifficultyLevel;
  previousQuestions: string[];
}): Promise<{ question: string; focusArea: string; aiMode: 'live' | 'fallback' }> {
  const fallbackQuestions: Record<string, string> = {
    Technical: `Walk me through how you would design and debug a real feature using ${params.targetSkill} in a ${params.careerRoleTitle} application. What common pitfalls do you watch for?`,
    Behavioral: `Tell me about a challenging project where you had to learn ${params.targetSkill} quickly. How did you break down the problem and verify your solution worked?`,
    Mixed: `Explain a core concept in ${params.targetSkill} as if mentoring a junior developer, then describe how you have applied (or would apply) it inside a ${params.careerRoleTitle} portfolio project.`,
  };

  const ai = getGeminiClient();
  if (!ai) {
    return {
      question: fallbackQuestions[params.interviewType] || fallbackQuestions.Technical,
      focusArea: params.targetSkill,
      aiMode: 'fallback',
    };
  }

  try {
    const prompt = `Generate ONE realistic ${params.difficulty} ${params.interviewType} mock interview question for a candidate targeting the role "${params.careerRoleTitle}".
Focus Skill (weak/gap area): ${params.targetSkill}
Avoid repeating these already-asked questions: ${params.previousQuestions.join(' | ') || 'None yet'}
Keep it concise, conversational, and practical (1 to 3 sentences).`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: 'You are a calm, fair senior hiring engineer running a structured technical mock interview.',
      store: false,
    });
    const text = interaction.output_text?.trim();
    if (!text) throw new Error('Empty output');
    return { question: text, focusArea: params.targetSkill, aiMode: 'live' };
  } catch {
    return {
      question: fallbackQuestions[params.interviewType] || fallbackQuestions.Technical,
      focusArea: params.targetSkill,
      aiMode: 'fallback',
    };
  }
}

export async function evaluateInterviewAnswer(params: {
  careerRoleTitle: string;
  targetSkill: string;
  question: string;
  answer: string;
  difficulty: DifficultyLevel;
}): Promise<{
  score: number;
  strengths: string[];
  improvements: string[];
  sampleStrongAnswer: string;
  aiMode: 'live' | 'fallback';
}> {
  const fallbackEval = () => {
    const words = params.answer.trim().split(/\s+/).filter(Boolean).length;
    const score = words >= 60 ? 78 : words >= 30 ? 64 : 42;
    return {
      score,
      strengths: [
        words >= 30
          ? 'You provided a structured response addressing the interview prompt.'
          : 'Concise starting answer focused on the core topic.',
      ],
      improvements: [
        `Mention a concrete trade-off or edge case specific to ${params.targetSkill}.`,
        'Include a brief real-world example or project outcome (Situation → Action → Result).',
      ],
      sampleStrongAnswer: `A strong ${params.careerRoleTitle} answer explains the core principle behind ${params.targetSkill}, compares one practical alternative, and finishes with how you validate correctness (testing, error handling, or metrics).`,
      aiMode: 'fallback' as const,
    };
  };

  const ai = getGeminiClient();
  if (!ai) return fallbackEval();

  try {
    const prompt = `Evaluate this candidate's mock interview response.
Role: ${params.careerRoleTitle}
Skill Focus: ${params.targetSkill}
Difficulty: ${params.difficulty}
Question: ${params.question}
Candidate Answer: ${params.answer}

Score honestly from 0 to 100 based on technical accuracy, clarity, depth, and real-world thinking. Return structured JSON.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: 'You are a constructive senior engineering interviewer providing fair, actionable rubric feedback.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            score: { type: 'number' },
            strengths: { type: 'array', items: { type: 'string' } },
            improvements: { type: 'array', items: { type: 'string' } },
            sampleStrongAnswer: { type: 'string' },
          },
          required: ['score', 'strengths', 'improvements', 'sampleStrongAnswer'],
        },
      },
    });
    const raw = interaction.output_text?.trim();
    if (!raw) return fallbackEval();
    const parsed = JSON.parse(raw) as {
      score: number;
      strengths: string[];
      improvements: string[];
      sampleStrongAnswer: string;
    };
    return {
      score: Math.max(0, Math.min(100, Math.round(parsed.score))),
      strengths: parsed.strengths.slice(0, 3),
      improvements: parsed.improvements.slice(0, 3),
      sampleStrongAnswer: parsed.sampleStrongAnswer,
      aiMode: 'live',
    };
  } catch {
    return fallbackEval();
  }
}

// Point 4: Practical Coding Challenge Evaluation
export async function evaluateCodingChallengeAnswer(
  challenge: CodingChallengeItem,
  userAnswer: string
): Promise<{
  passed: boolean;
  score: number;
  feedback: string;
  modelSolution: string;
  explanation: string;
  aiMode: 'live' | 'fallback';
}> {
  const normalized = userAnswer.toLowerCase();
  const matchedKeywords = challenge.expectedKeywords.filter((kw) => normalized.includes(kw.toLowerCase()));
  const keywordScore = Math.round((matchedKeywords.length / Math.max(1, challenge.expectedKeywords.length)) * 100);

  const fallback = () => ({
    passed: keywordScore >= 65,
    score: keywordScore,
    feedback:
      keywordScore >= 65
        ? 'Solid fix! Your solution covers the key mechanism required to solve this debugging task.'
        : 'Partial or incomplete fix. Compare your answer carefully against the reference solution below.',
    modelSolution: challenge.modelSolution,
    explanation: challenge.explanation,
    aiMode: 'fallback' as const,
  });

  const ai = getGeminiClient();
  if (!ai) return fallback();

  try {
    const prompt = `Grade this student's practical coding/debugging answer.
Challenge: ${challenge.title}
Prompt: ${challenge.prompt}
Code Snippet:
${challenge.codeSnippet}
Expected Reference Solution:
${challenge.modelSolution}
Student Answer:
${userAnswer}

Return JSON with passed (boolean, true if functionally right or conceptually accurate), score (0-100), and concise feedback (1-2 sentences).`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction: 'You are a strict yet supportive code reviewer grading short technical debugging exercises.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            passed: { type: 'boolean' },
            score: { type: 'number' },
            feedback: { type: 'string' },
          },
          required: ['passed', 'score', 'feedback'],
        },
      },
    });
    const raw = interaction.output_text?.trim();
    if (!raw) return fallback();
    const parsed = JSON.parse(raw) as { passed: boolean; score: number; feedback: string };
    return {
      passed: Boolean(parsed.passed),
      score: Math.max(0, Math.min(100, Math.round(parsed.score))),
      feedback: parsed.feedback,
      modelSolution: challenge.modelSolution,
      explanation: challenge.explanation,
      aiMode: 'live',
    };
  } catch {
    return fallback();
  }
}
