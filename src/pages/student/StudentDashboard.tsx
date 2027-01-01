import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, CheckCircle2, Compass } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { EmptyState, InlineAlert, LoadingSkeleton, PageHeader } from '../../components/ui/Common';
import type { AssessmentResult, CareerRole, DailyLog, SkillGapItem, StudentProfile } from '../../types';

interface DashboardSummary {
  profile: StudentProfile;
  careerRole: CareerRole;
  readinessPercentage: number;
  gapPercentage: number;
  totalSkills: number;
  strongSkillsCount: number;
  skillsToImproveCount: number;
  roadmapCompletionPercentage: number;
  activeRoadmapSummary: {
    id: string;
    title: string;
    totalEstimatedWeeks: number;
    completionPercentage: number;
    aiMode: 'live' | 'fallback';
  } | null;
  recentScores: AssessmentResult[];
  skillChartData: SkillGapItem[];
  upcomingTasks: Array<{
    id: string;
    title: string;
    skillName: string;
    phaseTitle: string;
    phaseNumber: number;
    estimatedHours: number;
  }>;
  recommendations: string[];
  streakDays: number;
  totalHoursLearned: number;
  weeklyLogs: DailyLog[];
}

export function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .get('/dashboard/summary')
      .then((res) => {
        if (active) setData(res.data);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !data) {
    return <InlineAlert variant="error" message={error || 'Unable to load dashboard summary.'} />;
  }

  const weeklyChart = data.weeklyLogs.map((l) => ({
    day: new Date(l.date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' }),
    minutes: l.minutesLearned,
  }));

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome back, ${user?.fullName.split(' ')[0] || 'Student'}`}
        subtitle={`Target career: ${data.careerRole.title} · ${data.profile.experienceLevel} level · ${data.profile.availableHoursPerDay} hrs/day study plan`}
        action={
          <Link
            to="/dashboard/roadmap"
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap"
          >
            <Compass className="w-4 h-4" />
            {data.activeRoadmapSummary ? 'Open Roadmap' : 'Generate Roadmap'}
          </Link>
        }
      />

      {/* Primary KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Skill Readiness</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-blue-600 tabular-nums">
            {data.readinessPercentage}%
          </p>
          <div className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-blue-600 rounded-full"
              style={{ width: `${data.readinessPercentage}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500 tabular-nums">Gap remaining: {data.gapPercentage}%</p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Roadmap Completion</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-purple-700 tabular-nums">
            {data.roadmapCompletionPercentage}%
          </p>
          <div className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-purple-700 rounded-full"
              style={{ width: `${data.roadmapCompletionPercentage}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500 truncate">
            {data.activeRoadmapSummary
              ? `${data.activeRoadmapSummary.totalEstimatedWeeks}-week structured track`
              : 'Not generated yet'}
          </p>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Skills Mapped</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {data.totalSkills}
          </p>
          <p className="mt-3 text-xs text-slate-600 tabular-nums">
            {data.strongSkillsCount} strong · {data.skillsToImproveCount} to improve
          </p>
          <Link
            to="/dashboard/profile"
            className="mt-1 inline-block text-xs font-medium text-blue-600 hover:underline"
          >
            Update skills →
          </Link>
        </div>

        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Learning Momentum</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {data.totalHoursLearned}h
          </p>
          <p className="mt-3 text-xs text-slate-600 tabular-nums">
            {data.streakDays}-day active streak
          </p>
          <Link
            to="/dashboard/progress"
            className="mt-1 inline-block text-xs font-medium text-purple-700 hover:underline"
          >
            Log daily study →
          </Link>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Skill Benchmark Comparison</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Current proficiency vs {data.careerRole.title} target
              </p>
            </div>
            <Link
              to="/dashboard/skill-gap"
              className="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap"
            >
              Full analysis →
            </Link>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.skillChartData.map((s) => ({
                  skill: s.skillName.length > 11 ? `${s.skillName.slice(0, 11)}…` : s.skillName,
                  Current: s.currentProficiency,
                  Required: s.requiredProficiency,
                }))}
                margin={{ top: 8, right: 12, left: -16, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="skill" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#e2e8f0' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Current" fill="#2563eb" radius={[4, 4, 0, 0]} maxBarSize={24} />
                <Bar dataKey="Required" fill="#c4b5fd" radius={[4, 4, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 p-6 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Weekly Study Activity</h2>
              <p className="text-xs text-slate-500 mt-0.5">Minutes logged across recent days</p>
            </div>
            <Link
              to="/dashboard/progress"
              className="text-xs font-medium text-purple-700 hover:underline whitespace-nowrap"
            >
              View logs →
            </Link>
          </div>
          {weeklyChart.length > 0 ? (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weeklyChart} margin={{ top: 8, right: 8, left: -20, bottom: 8 }}>
                  <defs>
                    <linearGradient id="studyGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.22} />
                      <stop offset="95%" stopColor="#7c3aed" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#475569' }} axisLine={{ stroke: '#e2e8f0' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} />
                  <Tooltip
                    formatter={(val) => [`${val ?? 0} min`, 'Study Time']}
                    contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
                  />
                  <Area type="monotone" dataKey="minutes" stroke="#7c3aed" strokeWidth={2} fill="url(#studyGrad)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-72 flex items-center justify-center text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg px-6">
              Log your first study session in Progress Tracker to visualize daily consistency.
            </div>
          )}
        </div>
      </div>

      {/* Bottom Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 p-6 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-slate-900">Upcoming Learning Tasks</h2>
            <Link to="/dashboard/roadmap" className="text-xs font-medium text-blue-600 hover:underline">
              Manage roadmap →
            </Link>
          </div>
          {data.upcomingTasks.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {data.upcomingTasks.map((t) => (
                <li key={t.id} className="py-3 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{t.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Phase {t.phaseNumber} · {t.skillName} · {t.estimatedHours}h estimated
                    </p>
                  </div>
                  <Link
                    to="/dashboard/roadmap"
                    className="text-xs font-medium text-purple-700 hover:underline shrink-0 pt-0.5"
                  >
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No active roadmap yet"
              description="Generate a personalized roadmap to populate prerequisite-ordered tasks and weekly milestones."
              actionLabel="Generate Roadmap"
              onAction={() => navigate('/dashboard/roadmap')}
            />
          )}
        </div>

        <div className="lg:col-span-6 space-y-6">
          {/* Recommended Next Steps */}
          <div className="p-6 rounded-xl border border-slate-200 bg-slate-50/70">
            <h2 className="text-base font-semibold text-slate-900 mb-3">Recommended Next Steps</h2>
            <ul className="space-y-2.5">
              {data.recommendations.map((rec, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Recent Assessment Scores */}
          <div className="p-6 rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900">Recent Assessment Scores</h2>
              <Link to="/dashboard/assessments" className="text-xs font-medium text-blue-600 hover:underline">
                Take quiz →
              </Link>
            </div>
            {data.recentScores.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {data.recentScores.map((r) => (
                  <div key={r.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{r.assessmentTitle}</p>
                      <p className="text-xs text-slate-500">
                        {r.difficulty} · {new Date(r.completedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        r.percentage >= 75
                          ? 'text-emerald-700'
                          : r.percentage >= 50
                          ? 'text-amber-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {r.percentage}%
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-sm text-slate-500 flex items-center justify-between gap-4">
                <span>No assessments completed yet.</span>
                <Link
                  to="/dashboard/assessments"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                >
                  Start first check <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
