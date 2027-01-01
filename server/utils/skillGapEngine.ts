import type {
  AssessmentResultDoc,
  CareerRoleDoc,
  StudentProfileDoc,
} from '../types.ts';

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

export interface SkillGapAnalysisResult {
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

export function computeSkillGapAnalysis(
  profile: StudentProfileDoc,
  role: CareerRoleDoc,
  results: AssessmentResultDoc[],
  categoryMap: Map<string, string>
): SkillGapAnalysisResult {
  // Aggregate latest assessment scores per skill
  const assessmentTotals = new Map<string, { correct: number; total: number }>();
  for (const res of results) {
    for (const br of res.skillBreakdown) {
      const prev = assessmentTotals.get(br.skillId) || { correct: 0, total: 0 };
      assessmentTotals.set(br.skillId, {
        correct: prev.correct + br.correct,
        total: prev.total + br.total,
      });
    }
  }

  const profileSkillMap = new Map(profile.skills.map((s) => [s.skillId, s]));
  const items: SkillGapItem[] = [];

  for (const req of role.requiredSkills) {
    const existing = profileSkillMap.get(req.skillId);
    const selfProf = existing ? Math.max(0, Math.min(100, existing.proficiency)) : 0;
    const asmStat = assessmentTotals.get(req.skillId);
    const asmScore = asmStat && asmStat.total > 0 ? Math.round((asmStat.correct / asmStat.total) * 100) : null;

    // Blend self proficiency and verified assessment performance (60% assessment weight when available)
    const currentProficiency =
      asmScore !== null
        ? Math.round(selfProf * 0.4 + asmScore * 0.6)
        : selfProf;

    const gap = Math.max(0, req.requiredProficiency - currentProficiency);

    let status: SkillGapItem['status'];
    let suggestion: string;

    if (!existing && asmScore === null) {
      status = 'Missing';
      suggestion = `Add ${req.skillName} to your foundation queue and complete a beginner project targeting ${req.requiredProficiency}% proficiency.`;
    } else if (currentProficiency >= req.requiredProficiency - 5) {
      status = 'Strong';
      suggestion = `Great command of ${req.skillName}. Maintain sharpness by applying it inside your capstone project.`;
    } else if (gap <= 25) {
      status = 'Needs Improvement';
      suggestion = `Close the ${gap}% gap in ${req.skillName} through focused practice exercises and one targeted assessment retry.`;
    } else {
      status = 'Weak';
      suggestion = `Prioritize ${req.skillName} early in your roadmap — current level (${currentProficiency}%) is ${gap}% below the ${req.requiredProficiency}% role benchmark.`;
    }

    items.push({
      skillId: req.skillId,
      skillName: req.skillName,
      category: existing?.category || categoryMap.get(req.skillId) || 'Core CS',
      priority: req.priority,
      currentProficiency,
      selfProficiency: selfProf,
      assessmentScore: asmScore,
      requiredProficiency: req.requiredProficiency,
      gap,
      status,
      suggestion,
    });
  }

  // Sort by priority weight then largest gap first
  const priorityWeight = { Core: 3, Important: 2, Recommended: 1 };
  const sorted = [...items].sort((a, b) => {
    const pw = priorityWeight[b.priority] - priorityWeight[a.priority];
    if (pw !== 0 && (a.gap > 0 || b.gap > 0)) return pw;
    return b.gap - a.gap;
  });

  const strongSkills = sorted.filter((i) => i.status === 'Strong');
  const needsImprovementSkills = sorted.filter((i) => i.status === 'Needs Improvement');
  const weakSkills = sorted.filter((i) => i.status === 'Weak');
  const missingSkills = sorted.filter((i) => i.status === 'Missing');

  // Weighted readiness across required skills
  const totalWeight = items.reduce((acc, i) => acc + priorityWeight[i.priority] * i.requiredProficiency, 0);
  const achievedWeight = items.reduce(
    (acc, i) => acc + priorityWeight[i.priority] * Math.min(i.currentProficiency, i.requiredProficiency),
    0
  );

  const overallReadinessPercentage =
    totalWeight > 0 ? Math.round((achievedWeight / totalWeight) * 100) : 0;
  const overallGapPercentage = Math.max(0, 100 - overallReadinessPercentage);

  const recommendations: string[] = [];
  if (missingSkills.length > 0) {
    const topMissing = missingSkills.slice(0, 3).map((s) => s.skillName).join(', ');
    recommendations.push(`Start with missing core skills in prerequisite order: ${topMissing}.`);
  }
  if (weakSkills.length > 0) {
    recommendations.push(
      `Dedicate extra practice blocks to weak areas (${weakSkills.slice(0, 2).map((s) => s.skillName).join(', ')}) before taking advanced assessments.`
    );
  }
  if (results.length === 0) {
    recommendations.push('Complete at least one role-aligned skill assessment to replace self-estimates with verified scores.');
  } else if (needsImprovementSkills.length > 0) {
    recommendations.push(
      `Review missed questions and retake quizzes for ${needsImprovementSkills[0].skillName} to push past the ${needsImprovementSkills[0].requiredProficiency}% benchmark.`
    );
  }
  if (strongSkills.length > 0) {
    recommendations.push(
      `Leverage your strengths in ${strongSkills.slice(0, 2).map((s) => s.skillName).join(' and ')} to accelerate full-stack project milestones.`
    );
  }
  if (recommendations.length === 0) {
    recommendations.push(`You meet the core benchmarks for ${role.title}. Focus on portfolio projects and mock interviews.`);
  }

  return {
    careerRoleId: role.id,
    careerRoleTitle: role.title,
    overallReadinessPercentage,
    overallGapPercentage,
    totalRequiredSkills: items.length,
    strongSkills,
    needsImprovementSkills,
    weakSkills,
    missingSkills,
    allSkillsComparison: sorted,
    recommendations,
  };
}
