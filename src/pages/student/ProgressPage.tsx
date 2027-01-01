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
import { Plus } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { InlineAlert, LoadingSkeleton, PageHeader } from '../../components/ui/Common';
import type { DailyLog } from '../../types';

interface ProgressPayload {
  progress: {
    totalMinutesLearned: number;
    currentStreakDays: number;
    longestStreakDays: number;
    dailyLogs: DailyLog[];
  };
  weeklySeries: Array<{ label: string; date: string; minutes: number; topics: number }>;
  monthlySeries: Array<{ label: string; minutes: number; hours: number; topics: number }>;
  completedCount: number;
  pendingCount: number;
  completedTopics: Array<{ id: string; title: string; skillName: string; phaseTitle: string }>;
  pendingTopics: Array<{ id: string; title: string; skillName: string; phaseTitle: string }>;
  overallRoadmapCompletion: number;
}

export function ProgressPage() {
  const [data, setData] = useState<ProgressPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<'weekly' | 'monthly'>('weekly');

  // Log form
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [minutesLearned, setMinutesLearned] = useState(45);
  const [topicsCompleted, setTopicsCompleted] = useState(1);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadProgress = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/progress');
      setData(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  const handleLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await api.post('/progress/log', {
        date,
        minutesLearned: Number(minutesLearned),
        topicsCompleted: Number(topicsCompleted),
        note,
      });
      setNote('');
      setSuccess('Study session logged and streak updated.');
      await loadProgress();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSkeleton rows={3} />;
  if (error && !data) return <InlineAlert variant="error" message={error} />;
  if (!data) return null;

  const totalHours = Math.round((data.progress.totalMinutesLearned / 60) * 10) / 10;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Learning Progress Tracker"
        subtitle="Track daily study sessions, roadmap completion, active streaks, and weekly or monthly learning volume."
      />

      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}
      {success && <InlineAlert variant="success" message={success} onDismiss={() => setSuccess(null)} />}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Total Study Hours</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-blue-600 tabular-nums">{totalHours}h</p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Active Streak</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-purple-700 tabular-nums">
            {data.progress.currentStreakDays}d
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">Best: {data.progress.longestStreakDays} days</p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Roadmap Progress</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {data.overallRoadmapCompletion}%
          </p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-slate-500">Topics Completed</p>
          <p className="mt-2 font-mono text-3xl font-semibold text-emerald-700 tabular-nums">
            {data.completedCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">{data.pendingCount} pending</p>
        </div>
      </div>

      {/* Chart + Log Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 p-6 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h2 className="text-base font-semibold text-slate-900">
              {chartMode === 'weekly' ? 'Weekly Minutes Logged' : 'Monthly Hours Overview'}
            </h2>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['weekly', 'monthly'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setChartMode(m)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer capitalize ${
                    chartMode === m ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={
                  chartMode === 'weekly'
                    ? data.weeklySeries.map((item) => ({ label: item.label, value: item.minutes }))
                    : data.monthlySeries.map((item) => ({ label: item.label, value: item.hours }))
                }
                margin={{ top: 8, right: 12, left: -16, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Bar
                  dataKey="value"
                  name={chartMode === 'weekly' ? 'Minutes' : 'Hours'}
                  fill={chartMode === 'weekly' ? '#2563eb' : '#7c3aed'}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <form onSubmit={handleLogSubmit} className="lg:col-span-5 p-6 rounded-xl border border-slate-200 bg-white space-y-4">
          <h2 className="text-base font-semibold text-slate-900">Log Daily Study Activity</h2>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Minutes</label>
              <input
                type="number"
                required
                min={5}
                max={720}
                value={minutesLearned}
                onChange={(e) => setMinutesLearned(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Topics Done</label>
              <input
                type="number"
                min={0}
                max={20}
                value={topicsCompleted}
                onChange={(e) => setTopicsCompleted(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">What did you learn?</label>
            <textarea
              required
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Practiced React useEffect cleanup and built a custom hook"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Saving...' : 'Log Activity'}
          </button>
        </form>
      </div>

      {/* Activity History Table */}
      <div className="border border-slate-200 rounded-xl bg-white overflow-x-auto">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Recent Daily Logs</h2>
        </div>
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
            <tr>
              <th className="px-5 py-3">Date</th>
              <th className="px-5 py-3">Summary</th>
              <th className="px-5 py-3 text-right">Duration</th>
              <th className="px-5 py-3 text-right">Topics</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.progress.dailyLogs.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                  No activity logged yet. Record your first study session above.
                </td>
              </tr>
            ) : (
              data.progress.dailyLogs.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-mono text-slate-700 whitespace-nowrap">{l.date}</td>
                  <td className="px-5 py-3 text-slate-800">{l.note}</td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700">
                    {l.minutesLearned}m
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-600">
                    {l.topicsCompleted}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
