import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Compass, Loader2 } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { InlineAlert, LoadingSkeleton, PageHeader, SkillStatusLabel } from '../../components/ui/Common';
import type { SkillGapAnalysis } from '../../types';

export function SkillGapPage() {
  const [analysis, setAnalysis] = useState<SkillGapAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [aiExplanation, setAiExplanation] = useState<{
    explanation: string;
    actionSteps: string[];
    aiMode: 'live' | 'fallback';
    aiNote?: string;
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    api
      .get('/skill-gap')
      .then((res) => setAnalysis(res.data.analysis))
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  const handleGenerateAIExplanation = async () => {
    setAiLoading(true);
    setError(null);
    try {
      const { data } = await api.post('/skill-gap/explain');
      setAiExplanation(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={4} />;
  if (error && !analysis) return <InlineAlert variant="error" message={error} />;
  if (!analysis) return null;

  const chartData = analysis.allSkillsComparison.map((s) => ({
    skill: s.skillName.length > 13 ? `${s.skillName.slice(0, 12)}…` : s.skillName,
    Current: s.currentProficiency,
    Required: s.requiredProficiency,
  }));

  return (
    <div className="space-y-8">
      <PageHeader
        title="AI-Based Skill Gap Analysis"
        subtitle={`Comparing your profile skills and assessment scores against ${analysis.careerRoleTitle} requirements.`}
        action={
          <button
            type="button"
            onClick={handleGenerateAIExplanation}
            disabled={aiLoading}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-purple-700 hover:bg-purple-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            {aiLoading && <Loader2 className="w-4 h-4 animate-spin" />}
            {aiLoading ? 'Analyzing Gaps...' : 'Explain Gaps with AI'}
          </button>
        }
      />

      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Readiness</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-blue-600 tabular-nums">
            {analysis.overallReadinessPercentage}%
          </p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Skill Gap</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-purple-700 tabular-nums">
            {analysis.overallGapPercentage}%
          </p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Strong</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {analysis.strongSkills.length}
          </p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Weak / Needs Work</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
            {analysis.weakSkills.length + analysis.needsImprovementSkills.length}
          </p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 bg-white col-span-2 lg:col-span-1">
          <p className="text-xs font-medium text-slate-500">Missing</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-rose-700 tabular-nums">
            {analysis.missingSkills.length}
          </p>
        </div>
      </div>

      {/* AI Explanation Panel */}
      {aiExplanation && (
        <div className="p-6 rounded-xl border border-purple-200 bg-purple-50/40 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">Plain-Language Gap Explanation</h2>
            <span className="text-xs font-medium text-purple-800">
              {aiExplanation.aiMode === 'live' ? 'Gemini AI Analysis' : 'Rule-Based Fallback Mode'}
            </span>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {aiExplanation.explanation}
          </p>
          <div className="pt-3 border-t border-purple-200/70">
            <p className="text-xs font-semibold text-slate-800 mb-2">Recommended Action Plan</p>
            <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
              {aiExplanation.actionSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          </div>
          {aiExplanation.aiNote && (
            <p className="text-xs text-slate-500">{aiExplanation.aiNote}</p>
          )}
        </div>
      )}

      {/* Dual Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 p-6 rounded-xl border border-slate-200 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Proficiency Radar</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={chartData.slice(0, 8)}>
                <PolarGrid stroke="#e2e8f0" />
                <PolarAngleAxis dataKey="skill" tick={{ fontSize: 11, fill: '#475569' }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Radar name="Current" dataKey="Current" stroke="#2563eb" fill="#2563eb" fillOpacity={0.28} />
                <Radar name="Required" dataKey="Required" stroke="#7c3aed" fill="#7c3aed" fillOpacity={0.12} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 p-6 rounded-xl border border-slate-200 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Current vs Required Level</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ left: 20, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="skill" width={105} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Current" fill="#2563eb" radius={[0, 4, 4, 0]} barSize={10} />
                <Bar dataKey="Required" fill="#c4b5fd" radius={[0, 4, 4, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed Skill Breakdown Table */}
      <div className="border border-slate-200 rounded-xl bg-white overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-900">Detailed Skill Matrix</h2>
          <Link
            to="/dashboard/roadmap"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline whitespace-nowrap"
          >
            <Compass className="w-3.5 h-3.5" />
            Generate Roadmap from Gaps
          </Link>
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-5 py-3">Skill</th>
              <th className="px-5 py-3">Priority</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Current</th>
              <th className="px-5 py-3 text-right">Required</th>
              <th className="px-5 py-3 text-right">Gap</th>
              <th className="px-5 py-3">Recommendation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {analysis.allSkillsComparison.map((sk) => (
              <tr key={sk.skillId} className="hover:bg-slate-50/70">
                <td className="px-5 py-3.5 font-medium text-slate-900 whitespace-nowrap">{sk.skillName}</td>
                <td className="px-5 py-3.5 text-slate-600">{sk.priority}</td>
                <td className="px-5 py-3.5">
                  <SkillStatusLabel status={sk.status} />
                </td>
                <td className="px-5 py-3.5 text-right font-mono tabular-nums">{sk.currentProficiency}%</td>
                <td className="px-5 py-3.5 text-right font-mono text-slate-600 tabular-nums">
                  {sk.requiredProficiency}%
                </td>
                <td className="px-5 py-3.5 text-right font-mono font-semibold text-purple-700 tabular-nums">
                  {sk.gap > 0 ? `-${sk.gap}%` : '0%'}
                </td>
                <td className="px-5 py-3.5 text-xs text-slate-600 min-w-[240px]">{sk.suggestion}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
