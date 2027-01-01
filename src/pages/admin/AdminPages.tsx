import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { InlineAlert, LoadingSkeleton, PageHeader } from '../../components/ui/Common';
import type { DifficultyLevel, LearningResource } from '../../types';

// 1. Platform Analytics
export function AdminAnalyticsPage() {
  const [stats, setStats] = useState<{
    metrics: Record<string, number>;
    careerDistribution: Array<{ name: string; count: number }>;
    questionDistribution: Array<{ difficulty: string; count: number }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get('/admin/analytics')
      .then((res) => setStats(res.data))
      .catch((err) => setError(extractErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error || !stats) return <InlineAlert variant="error" message={error || 'Unable to load analytics.'} />;

  const m = stats.metrics;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Platform Analytics"
        subtitle="Overview of registered learners, career goal demand, assessment inventory, and curriculum coverage."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Registered Students</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-blue-600 tabular-nums">{m.totalStudents}</p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">{m.activeStudents} active</p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Avg Assessment Score</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-purple-700 tabular-nums">
            {m.avgAssessmentScore}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">{m.totalAssessmentsTaken} submissions</p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Question Bank</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">{m.totalQuestions}</p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">{m.totalSkills} skills mapped</p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Roadmaps Generated</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 tabular-nums">{m.totalRoadmaps}</p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">{m.totalResources} resources live</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-xl border border-slate-200 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Questions by Difficulty</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.questionDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="difficulty" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#2563eb" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-6 rounded-xl border border-slate-200 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Student Career Goal Distribution</h2>
          {stats.careerDistribution.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
              Career distribution appears as students register and select target roles.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.careerDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#7c3aed" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// 2. Students Management
export function AdminStudentsPage() {
  const [students, setStudents] = useState<
    Array<{
      id: string;
      fullName: string;
      email: string;
      isActive: boolean;
      collegeName: string;
      careerGoal: string;
      skillsCount: number;
      resultsCount: number;
      roadmapsCount: number;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/students');
      setStudents(data.students || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggle = async (userId: string) => {
    try {
      await api.patch(`/admin/students/${userId}/toggle`);
      setStudents((prev) => prev.map((s) => (s.id === userId ? { ...s, isActive: !s.isActive } : s)));
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Accounts"
        subtitle="Review registered students, monitor engagement metrics, and enable or suspend account access."
      />
      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}
      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : (
        <div className="border border-slate-200 rounded-xl bg-white overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-5 py-3">Student</th>
                <th className="px-5 py-3">Career Goal</th>
                <th className="px-5 py-3 text-right">Skills</th>
                <th className="px-5 py-3 text-right">Quizzes</th>
                <th className="px-5 py-3 text-right">Roadmaps</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                    No student accounts registered yet.
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{s.fullName}</p>
                      <p className="text-xs text-slate-500">{s.email}</p>
                    </td>
                    <td className="px-5 py-3 text-slate-700">{s.careerGoal}</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">{s.skillsCount}</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">{s.resultsCount}</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">{s.roadmapsCount}</td>
                    <td className="px-5 py-3 text-xs font-semibold">
                      {s.isActive ? (
                        <span className="text-emerald-700">Active</span>
                      ) : (
                        <span className="text-rose-700">Suspended</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggle(s.id)}
                        className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                      >
                        {s.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// 3. Career Roles CRUD
export function AdminCareerRolesPage() {
  const { careerRoles, refreshCatalog } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [estimatedWeeks, setEstimatedWeeks] = useState(14);
  const [demandLevel, setDemandLevel] = useState<'High' | 'Very High' | 'Growing'>('High');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await api.post('/admin/career-roles', {
        title,
        description,
        estimatedWeeks: Number(estimatedWeeks),
        demandLevel,
      });
      setTitle('');
      setDescription('');
      await refreshCatalog();
      setSuccess('Career role added.');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDelete = async (roleId: string) => {
    try {
      await api.delete(`/admin/career-roles/${roleId}`);
      await refreshCatalog();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage Career Roles"
        subtitle="Add or remove career tracks and inspect their required skill blueprints."
      />
      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}
      {success && <InlineAlert variant="success" message={success} onDismiss={() => setSuccess(null)} />}

      <form onSubmit={handleCreate} className="p-6 rounded-xl border border-slate-200 bg-white space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Add New Career Role</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <input
            required
            placeholder="Role title (e.g. Site Reliability Engineer)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <select
            value={demandLevel}
            onChange={(e) => setDemandLevel(e.target.value as 'High' | 'Very High' | 'Growing')}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="Very High">Very High Demand</option>
            <option value="High">High Demand</option>
            <option value="Growing">Growing Demand</option>
          </select>
          <input
            type="number"
            min={4}
            max={52}
            value={estimatedWeeks}
            onChange={(e) => setEstimatedWeeks(Number(e.target.value))}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
            placeholder="Weeks"
          />
        </div>
        <textarea
          required
          rows={2}
          placeholder="Concise description of responsibilities and core engineering outcomes..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Career Role
        </button>
      </form>

      <div className="border border-slate-200 rounded-xl bg-white overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-5 py-3">Role Title</th>
              <th className="px-5 py-3">Demand</th>
              <th className="px-5 py-3 text-right">Timeline</th>
              <th className="px-5 py-3 text-right">Required Skills</th>
              <th className="px-5 py-3 text-right">Remove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {careerRoles.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/60">
                <td className="px-5 py-3 font-medium text-slate-900">{r.title}</td>
                <td className="px-5 py-3 text-slate-600">{r.demandLevel}</td>
                <td className="px-5 py-3 text-right font-mono tabular-nums">{r.estimatedWeeks}w</td>
                <td className="px-5 py-3 text-right font-mono tabular-nums">{r.requiredSkills.length}</td>
                <td className="px-5 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleDelete(r.id)}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    aria-label={`Delete ${r.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 4. Skills Catalog CRUD
export function AdminSkillsPage() {
  const { skillsCatalog, refreshCatalog } = useAuth();
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Frontend');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Medium');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/admin/skills', { name, category, difficulty, description, prerequisites: [] });
      setName('');
      setDescription('');
      await refreshCatalog();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/admin/skills/${id}`);
      await refreshCatalog();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Manage Technical Skills" subtitle="Maintain the skill taxonomy used across roles, quizzes, and resources." />
      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}

      <form onSubmit={handleCreate} className="p-6 rounded-xl border border-slate-200 bg-white grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <input
          required
          placeholder="Skill name (e.g. GraphQL)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="md:col-span-3 px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          {['Language', 'Frontend', 'Backend', 'Database', 'Cloud & DevOps', 'Data & AI', 'Testing', 'Core CS'].map(
            (c) => (
              <option key={c} value={c}>{c}</option>
            )
          )}
        </select>
        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
          className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
        <input
          required
          placeholder="Short skill description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="md:col-span-3 px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
        <button
          type="submit"
          className="md:col-span-2 py-2 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
        >
          Add Skill
        </button>
      </form>

      <div className="border border-slate-200 rounded-xl bg-white overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-5 py-3">Skill</th>
              <th className="px-5 py-3">Category</th>
              <th className="px-5 py-3">Difficulty</th>
              <th className="px-5 py-3">Prerequisites</th>
              <th className="px-5 py-3 text-right">Remove</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {skillsCatalog.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50/60">
                <td className="px-5 py-3 font-medium text-slate-900">{s.name}</td>
                <td className="px-5 py-3 text-slate-600">{s.category}</td>
                <td className="px-5 py-3 text-slate-600">{s.difficulty}</td>
                <td className="px-5 py-3 text-xs text-slate-500">
                  {s.prerequisites.length > 0 ? s.prerequisites.join(', ') : 'None'}
                </td>
                <td className="px-5 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleDelete(s.id)}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 5. Question Bank CRUD
export function AdminQuestionsPage() {
  const { skillsCatalog } = useAuth();
  const [questions, setQuestions] = useState<
    Array<{ id: string; skillName: string; difficulty: DifficultyLevel; questionText: string; points: number }>
  >([]);
  const [skillId, setSkillId] = useState(skillsCatalog[0]?.id || 'sk-js');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Medium');
  const [questionText, setQuestionText] = useState('');
  const [opt0, setOpt0] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');
  const [correctAnswerIndex, setCorrectAnswerIndex] = useState(0);
  const [explanation, setExplanation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/questions');
      setQuestions(data.questions || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await api.post('/admin/questions', {
        skillId,
        difficulty,
        questionText,
        options: [opt0, opt1, opt2, opt3],
        correctAnswerIndex: Number(correctAnswerIndex),
        explanation,
        points: difficulty === 'Hard' ? 15 : 10,
      });
      setQuestionText('');
      setOpt0('');
      setOpt1('');
      setOpt2('');
      setOpt3('');
      setExplanation('');
      setSuccess('Assessment question added to bank.');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/admin/questions/${id}`);
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Assessment Question Bank" subtitle="Author multiple-choice items with verified explanations stored securely on the backend." />
      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}
      {success && <InlineAlert variant="success" message={success} onDismiss={() => setSuccess(null)} />}

      <form onSubmit={handleCreate} className="p-6 rounded-xl border border-slate-200 bg-white space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select
            value={skillId}
            onChange={(e) => setSkillId(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {skillsCatalog.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
          <select
            value={correctAnswerIndex}
            onChange={(e) => setCorrectAnswerIndex(Number(e.target.value))}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value={0}>Correct Answer: Option A</option>
            <option value={1}>Correct Answer: Option B</option>
            <option value={2}>Correct Answer: Option C</option>
            <option value={3}>Correct Answer: Option D</option>
          </select>
        </div>
        <input
          required
          placeholder="Question prompt"
          value={questionText}
          onChange={(e) => setQuestionText(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input required placeholder="Option A" value={opt0} onChange={(e) => setOpt0(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="Option B" value={opt1} onChange={(e) => setOpt1(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="Option C" value={opt2} onChange={(e) => setOpt2(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="Option D" value={opt3} onChange={(e) => setOpt3(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        </div>
        <input
          required
          placeholder="Post-submission explanation"
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Question
        </button>
      </form>

      <div className="border border-slate-200 rounded-xl bg-white overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-5 py-3">Skill</th>
              <th className="px-5 py-3">Difficulty</th>
              <th className="px-5 py-3">Question</th>
              <th className="px-5 py-3 text-right">Pts</th>
              <th className="px-5 py-3 text-right">Delete</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {questions.map((q) => (
              <tr key={q.id} className="hover:bg-slate-50/60">
                <td className="px-5 py-3 font-medium text-slate-900 whitespace-nowrap">{q.skillName}</td>
                <td className="px-5 py-3 text-slate-600">{q.difficulty}</td>
                <td className="px-5 py-3 text-slate-700 max-w-md truncate">{q.questionText}</td>
                <td className="px-5 py-3 text-right font-mono tabular-nums">{q.points}</td>
                <td className="px-5 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleDelete(q.id)}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 6. Resources Library CRUD
export function AdminResourcesPage() {
  const { skillsCatalog } = useAuth();
  const [resources, setResources] = useState<LearningResource[]>([]);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [provider, setProvider] = useState('');
  const [type, setType] = useState('Documentation');
  const [skillId, setSkillId] = useState(skillsCatalog[0]?.id || 'sk-js');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Easy');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/resources');
      setResources(data.resources || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.post('/admin/resources', {
        title,
        url,
        provider,
        type,
        skillId,
        difficulty,
        isFree: true,
        description,
      });
      setTitle('');
      setUrl('');
      setProvider('');
      setDescription('');
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/admin/resources/${id}`);
      await load();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Manage Learning Resources" subtitle="Curate verified external documentation, free courses, and practice links." />
      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}

      <form onSubmit={handleCreate} className="p-6 rounded-xl border border-slate-200 bg-white space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input required placeholder="Resource title" value={title} onChange={(e) => setTitle(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required type="url" placeholder="https://official-docs..." value={url} onChange={(e) => setUrl(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="Provider (e.g. MDN)" value={provider} onChange={(e) => setProvider(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <select value={skillId} onChange={(e) => setSkillId(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
            {skillsCatalog.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <select value={type} onChange={(e) => setType(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
            {['Documentation', 'Free Course', 'YouTube Tutorial', 'Practice Website', 'Coding Platform', 'Project Tutorial'].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
          <button type="submit" className="py-2 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer">
            Add Resource
          </button>
        </div>
        <input placeholder="Brief description" value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
      </form>

      <div className="border border-slate-200 rounded-xl bg-white overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-5 py-3">Title</th>
              <th className="px-5 py-3">Skill</th>
              <th className="px-5 py-3">Type</th>
              <th className="px-5 py-3">Provider</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {resources.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50/60">
                <td className="px-5 py-3 font-medium text-slate-900">{r.title}</td>
                <td className="px-5 py-3 text-slate-600">{r.skillName}</td>
                <td className="px-5 py-3 text-slate-600">{r.type}</td>
                <td className="px-5 py-3 text-slate-600">{r.provider}</td>
                <td className="px-5 py-3 text-right flex items-center justify-end gap-3">
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:text-blue-800">
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button type="button" onClick={() => handleDelete(r.id)} className="text-slate-400 hover:text-rose-600 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
