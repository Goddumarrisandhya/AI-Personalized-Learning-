import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { EmptyState, InlineAlert, LoadingSkeleton, PageHeader } from '../../components/ui/Common';
import type { LearningRoadmap } from '../../types';

export function RoadmapPage() {
  const { profile } = useAuth();
  const [roadmaps, setRoadmaps] = useState<LearningRoadmap[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [hoursPerDay, setHoursPerDay] = useState(profile?.availableHoursPerDay || 2);
  const [focusNote, setFocusNote] = useState('');
  const [viewTab, setViewTab] = useState<'phases' | 'schedule' | 'capstone'>('phases');

  // Add custom topic modal state (inline form inside phase)
  const [addingPhaseId, setAddingPhaseId] = useState<string | null>(null);
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicSkill, setNewTopicSkill] = useState('');
  const [newTopicHours, setNewTopicHours] = useState(4);

  const loadRoadmaps = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/roadmaps');
      const list = (data.roadmaps || []) as LearningRoadmap[];
      setRoadmaps(list);
      if (list.length > 0 && !activeId) {
        setActiveId(list[0].id);
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [activeId]);

  useEffect(() => {
    loadRoadmaps();
  }, [loadRoadmaps]);

  const activeRoadmap = roadmaps.find((r) => r.id === activeId) || roadmaps[0] || null;

  const handleGenerate = async (replaceExisting: boolean) => {
    setGenerating(true);
    setError(null);
    setSuccess(null);
    try {
      const { data } = await api.post('/roadmaps/generate', {
        hoursPerDay: Number(hoursPerDay),
        focusNote: focusNote.trim() || undefined,
        replaceExisting,
      });
      const created = data.roadmap as LearningRoadmap;
      setRoadmaps((prev) =>
        replaceExisting ? [created, ...prev.filter((r) => r.careerRoleId !== created.careerRoleId)] : [created, ...prev]
      );
      setActiveId(created.id);
      setFocusNote('');
      setSuccess(
        `Generated "${created.title}" (${created.aiMode === 'live' ? 'Gemini AI' : 'rule-based fallback mode'}).`
      );
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleTopic = async (roadmapId: string, topicId: string) => {
    try {
      const { data } = await api.patch(`/roadmaps/${roadmapId}/topics/${topicId}/toggle`);
      setRoadmaps((prev) => prev.map((r) => (r.id === roadmapId ? data.roadmap : r)));
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleAddTopic = async (e: React.FormEvent, phaseId: string) => {
    e.preventDefault();
    if (!activeRoadmap || !newTopicTitle.trim()) return;
    try {
      const { data } = await api.post(`/roadmaps/${activeRoadmap.id}/phases/${phaseId}/topics`, {
        title: newTopicTitle.trim(),
        skillName: newTopicSkill.trim() || 'Custom',
        estimatedHours: Number(newTopicHours) || 4,
      });
      setRoadmaps((prev) => prev.map((r) => (r.id === activeRoadmap.id ? data.roadmap : r)));
      setAddingPhaseId(null);
      setNewTopicTitle('');
      setNewTopicSkill('');
      setNewTopicHours(4);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDeleteTopic = async (topicId: string) => {
    if (!activeRoadmap) return;
    try {
      const { data } = await api.delete(`/roadmaps/${activeRoadmap.id}/topics/${topicId}`);
      setRoadmaps((prev) => prev.map((r) => (r.id === activeRoadmap.id ? data.roadmap : r)));
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDownloadMarkdown = (roadmap: LearningRoadmap) => {
    const safeSlug = roadmap.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'learning-roadmap';

    const lines: string[] = [
      `# ${roadmap.title}`,
      '',
      `- **Career Goal:** ${roadmap.careerRoleTitle}`,
      `- **Duration:** ${roadmap.totalEstimatedWeeks} weeks (${roadmap.hoursPerDay} hrs/day)`,
      `- **Completion:** ${roadmap.completionPercentage}%`,
      `- **Generated Mode:** ${roadmap.aiMode === 'live' ? 'Gemini AI' : 'Rule-Based Fallback'}`,
      '',
      '## Summary',
      roadmap.summary,
      '',
      '## Learning Phases',
      '',
    ];

    for (const phase of roadmap.phases) {
      lines.push(`### Phase ${phase.phaseNumber}: ${phase.title} (${phase.estimatedWeeks} week(s))`);
      lines.push(phase.objective);
      lines.push('');

      for (const topic of phase.topics) {
        const mark = topic.completed ? 'x' : ' ';
        lines.push(`- [${mark}] **${topic.title}** (${topic.skillName} · ${topic.estimatedHours}h)`);
        lines.push(`  - ${topic.description}`);
        lines.push(`  - *Assignment:* ${topic.assignment}`);
        if (topic.resources && topic.resources.length > 0) {
          lines.push('  - *Resources:*');
          for (const res of topic.resources) {
            lines.push(`    - [${res.title}](${res.url})`);
          }
        }
      }

      lines.push('');
      lines.push(`#### Phase Mini Project: ${phase.miniProject.title}`);
      lines.push(phase.miniProject.description);
      for (const d of phase.miniProject.deliverables) {
        lines.push(`- ${d}`);
      }
      lines.push('');
    }

    if (roadmap.weeklySchedule && roadmap.weeklySchedule.length > 0) {
      lines.push('## Weekly Schedule');
      lines.push('');
      lines.push('| Week | Primary Focus | Target Hours | Milestones |');
      lines.push('| --- | --- | --- | --- |');
      for (const w of roadmap.weeklySchedule) {
        const focus = w.focus.replace(/\|/g, '\\|');
        const milestones = w.milestones.join('; ').replace(/\|/g, '\\|');
        lines.push(`| Week ${w.week} | ${focus} | ${w.hoursTarget}h | ${milestones} |`);
      }
      lines.push('');
    }

    if (roadmap.majorProject) {
      lines.push(`## Major Capstone Project: ${roadmap.majorProject.title}`);
      lines.push(roadmap.majorProject.description);
      lines.push('');
      lines.push(`**Core Stack:** ${roadmap.majorProject.techStack.join(', ')}`);
      lines.push('');
      lines.push('**Required Features:**');
      for (const f of roadmap.majorProject.features) {
        lines.push(`- ${f}`);
      }
      lines.push('');
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${safeSlug}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrintRoadmap = () => {
    window.print();
  };

  if (loading) return <LoadingSkeleton rows={4} />;

  return (
    <div className="space-y-8 print:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <PageHeader
          title="Personalized Learning Roadmap"
          subtitle="AI-structured, prerequisite-ordered learning phases generated from your profile, career goal, and skill gap results."
        />
        {activeRoadmap && (
          <div className="print:hidden flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrintRoadmap}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Export PDF / Print
            </button>
            <button
              type="button"
              onClick={() => handleDownloadMarkdown(activeRoadmap)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download .md
            </button>
          </div>
        )}
      </div>

      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}
      {success && <InlineAlert variant="success" message={success} onDismiss={() => setSuccess(null)} />}

      {/* Generator Controls */}
      <div className="print:hidden p-6 rounded-xl border border-slate-200 bg-slate-50/70">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Daily Study Hours
            </label>
            <input
              type="number"
              min={0.5}
              max={12}
              step={0.5}
              value={hoursPerDay}
              onChange={(e) => setHoursPerDay(Number(e.target.value))}
              className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="md:col-span-5">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Optional Focus Preference
            </label>
            <input
              type="text"
              value={focusNote}
              onChange={(e) => setFocusNote(e.target.value)}
              placeholder="e.g. Emphasize REST APIs and interview prep"
              className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <div className="md:col-span-4 flex items-center gap-2">
            <button
              type="button"
              disabled={generating}
              onClick={() => handleGenerate(Boolean(activeRoadmap))}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {generating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              {generating
                ? 'Generating...'
                : activeRoadmap
                ? 'Regenerate Roadmap'
                : 'Generate AI Roadmap'}
            </button>
          </div>
        </div>
      </div>

      {!activeRoadmap ? (
        <EmptyState
          title="Ready to build your personalized roadmap"
          description="Set your available daily study hours above and click Generate AI Roadmap to get prerequisite-ordered phases, assignments, mini projects, and a weekly schedule."
          actionLabel={generating ? 'Generating...' : 'Generate AI Roadmap'}
          onAction={() => handleGenerate(false)}
        />
      ) : (
        <div className="space-y-6">
          {/* Active Roadmap Overview */}
          <div className="p-6 rounded-xl border border-slate-200 bg-white">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-purple-700">
                  {activeRoadmap.careerRoleTitle} · {activeRoadmap.totalEstimatedWeeks} weeks ·{' '}
                  {activeRoadmap.hoursPerDay} hrs/day ·{' '}
                  {activeRoadmap.aiMode === 'live' ? 'Gemini AI' : 'Rule-Based Fallback'}
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">{activeRoadmap.title}</h2>
                <p className="mt-1.5 text-sm text-slate-600 max-w-3xl">{activeRoadmap.summary}</p>
              </div>
              <div className="shrink-0 text-left lg:text-right">
                <p className="text-xs text-slate-500">Completion</p>
                <p className="font-mono text-3xl font-semibold text-blue-600 tabular-nums">
                  {activeRoadmap.completionPercentage}%
                </p>
              </div>
            </div>

            <div className="mt-4 h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-600 to-purple-600 rounded-full transition-all"
                style={{ width: `${activeRoadmap.completionPercentage}%` }}
              />
            </div>

            {/* Sub-navigation Tabs */}
            <div className="print:hidden mt-6 flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
              {(
                [
                  { id: 'phases', label: `Learning Phases (${activeRoadmap.phases.length})` },
                  { id: 'schedule', label: `Weekly Schedule (${activeRoadmap.weeklySchedule.length})` },
                  { id: 'capstone', label: 'Major Project' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setViewTab(t.id)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                    viewTab === t.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {viewTab === 'phases' && (
            <div className="space-y-6">
              {activeRoadmap.phases.map((phase) => {
                const doneCount = phase.topics.filter((t) => t.completed).length;
                return (
                  <div key={phase.id} className="print-avoid-break p-6 rounded-xl border border-slate-200 bg-white space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
                      <div>
                        <p className="text-xs font-semibold text-blue-600">
                          Phase {phase.phaseNumber} · {phase.estimatedWeeks} week(s)
                        </p>
                        <h3 className="text-lg font-bold text-slate-900">{phase.title}</h3>
                        <p className="text-sm text-slate-600 mt-0.5">{phase.objective}</p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums shrink-0">
                        {doneCount}/{phase.topics.length} completed
                      </span>
                    </div>

                    {/* Topics */}
                    <div className="divide-y divide-slate-100">
                      {phase.topics.map((topic) => (
                        <div key={topic.id} className="py-4 flex items-start gap-3.5">
                          <button
                            type="button"
                            onClick={() => handleToggleTopic(activeRoadmap.id, topic.id)}
                            className="mt-0.5 shrink-0 cursor-pointer text-slate-400 hover:text-blue-600 transition-colors"
                            aria-label={`Mark ${topic.title} as ${topic.completed ? 'incomplete' : 'completed'}`}
                          >
                            {topic.completed ? (
                              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                            ) : (
                              <Circle className="w-5 h-5" />
                            )}
                          </button>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-3">
                              <h4
                                className={`text-sm font-semibold ${
                                  topic.completed ? 'text-slate-400 line-through' : 'text-slate-900'
                                }`}
                              >
                                {topic.title}
                              </h4>
                              <div className="flex items-center gap-3 shrink-0">
                                <span className="text-xs font-mono text-slate-500 tabular-nums">
                                  {topic.skillName} · {topic.estimatedHours}h
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTopic(topic.id)}
                                  className="print:hidden text-slate-400 hover:text-rose-600 cursor-pointer"
                                  aria-label="Remove topic"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <p className="mt-1 text-sm text-slate-600">{topic.description}</p>
                            <p className="mt-2 text-xs text-slate-700">
                              <span className="font-semibold">Assignment:</span> {topic.assignment}
                            </p>
                            {topic.resources && topic.resources.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                                {topic.resources.map((res, rIdx) => (
                                  <a
                                    key={rIdx}
                                    href={res.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                                  >
                                    {res.title}
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Add Custom Topic */}
                    {addingPhaseId === phase.id ? (
                      <form
                        onSubmit={(e) => handleAddTopic(e, phase.id)}
                        className="p-4 rounded-lg border border-slate-200 bg-slate-50 grid grid-cols-1 sm:grid-cols-12 gap-3"
                      >
                        <input
                          required
                          placeholder="Topic title"
                          value={newTopicTitle}
                          onChange={(e) => setNewTopicTitle(e.target.value)}
                          className="sm:col-span-5 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                        <input
                          placeholder="Skill name"
                          value={newTopicSkill}
                          onChange={(e) => setNewTopicSkill(e.target.value)}
                          className="sm:col-span-3 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                        <input
                          type="number"
                          min={1}
                          value={newTopicHours}
                          onChange={(e) => setNewTopicHours(Number(e.target.value))}
                          className="sm:col-span-2 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg font-mono"
                        />
                        <div className="sm:col-span-2 flex gap-2">
                          <button
                            type="submit"
                            className="flex-1 px-3 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg cursor-pointer"
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddingPhaseId(null)}
                            className="px-2 py-2 text-xs text-slate-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAddingPhaseId(phase.id)}
                        className="print:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add custom topic to Phase {phase.phaseNumber}
                      </button>
                    )}

                    {/* Mini Project */}
                    <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                      <p className="text-xs font-semibold text-purple-700">Phase Mini Project</p>
                      <h4 className="mt-1 text-sm font-bold text-slate-900">{phase.miniProject.title}</h4>
                      <p className="mt-1 text-xs text-slate-600">{phase.miniProject.description}</p>
                      <ul className="mt-2 space-y-1 text-xs text-slate-700 list-disc pl-4">
                        {phase.miniProject.deliverables.map((d, i) => (
                          <li key={i}>{d}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {viewTab === 'schedule' && (
            <div className="border border-slate-200 rounded-xl bg-white overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-5 py-3">Week</th>
                    <th className="px-5 py-3">Primary Focus</th>
                    <th className="px-5 py-3 text-right">Target Hours</th>
                    <th className="px-5 py-3">Milestones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeRoadmap.weeklySchedule.map((w) => (
                    <tr key={w.week} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                        Week {w.week}
                      </td>
                      <td className="px-5 py-3.5 text-slate-800">{w.focus}</td>
                      <td className="px-5 py-3.5 text-right font-mono tabular-nums text-slate-600">
                        {w.hoursTarget}h
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {w.milestones.join(' · ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {viewTab === 'capstone' && (
            <div className="p-6 sm:p-8 rounded-xl border border-slate-200 bg-white space-y-5">
              <div>
                <p className="text-xs font-semibold text-purple-700">Portfolio Capstone Brief</p>
                <h3 className="mt-1 text-xl font-bold text-slate-900">
                  {activeRoadmap.majorProject.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-3xl">
                  {activeRoadmap.majorProject.description}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-800 mb-2">Core Stack</p>
                <p className="text-sm text-slate-700">
                  {activeRoadmap.majorProject.techStack.join(' · ')}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-800 mb-2">Required Features</p>
                <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
                  {activeRoadmap.majorProject.features.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
