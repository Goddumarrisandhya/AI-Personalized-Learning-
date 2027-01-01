import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Mic, RotateCcw, Send } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { EmptyState, InlineAlert, LoadingSkeleton, PageHeader } from '../../components/ui/Common';
import type { DifficultyLevel } from '../../types';

interface InterviewTurn {
  id: string;
  question: string;
  focusArea: string;
  answer?: string;
  score?: number;
  strengths?: string[];
  improvements?: string[];
  sampleStrongAnswer?: string;
  aiMode?: 'live' | 'fallback';
}

interface InterviewSession {
  id: string;
  careerRoleTitle: string;
  interviewType: 'Technical' | 'Behavioral' | 'Mixed';
  difficulty: DifficultyLevel;
  turns: InterviewTurn[];
  averageScore: number | null;
  status: 'active' | 'completed';
  createdAt: string;
  updatedAt: string;
}

export function MockInterviewPage() {
  const { careerRoles, profile } = useAuth();
  const activeRole = careerRoles.find((r) => r.id === profile?.selectedCareerRoleId) || careerRoles[0];

  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [activeSession, setActiveSession] = useState<InterviewSession | null>(null);
  const [interviewType, setInterviewType] = useState<'Technical' | 'Behavioral' | 'Mixed'>('Mixed');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('Medium');
  const [answerText, setAnswerText] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/interviews');
      setSessions(data.sessions || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleStart = async () => {
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post('/interviews/start', { interviewType, difficulty });
      setActiveSession(data.session);
      setAnswerText('');
      await loadHistory();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitAnswer = async (e: React.FormEvent, finishAfter = false) => {
    e.preventDefault();
    if (!activeSession || !answerText.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post(`/interviews/${activeSession.id}/answer`, {
        answer: answerText.trim(),
        finishAfter,
      });
      setActiveSession(data.session);
      setAnswerText('');
      await loadHistory();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const currentPendingTurn =
    activeSession && activeSession.status === 'active'
      ? activeSession.turns.find((t) => !t.answer)
      : null;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Mock Interview Simulator"
        subtitle={`Practice realistic ${activeRole?.title || 'engineering'} interviews focused on your weakest skill gaps, scored with structured rubric feedback.`}
        action={
          activeSession && (
            <button
              type="button"
              onClick={() => setActiveSession(null)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              All Sessions
            </button>
          )
        }
      />

      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}

      {/* Active Session Workspace */}
      {activeSession ? (
        <div className="space-y-6">
          <div className="p-6 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-purple-700">
                {activeSession.careerRoleTitle} · {activeSession.interviewType} · {activeSession.difficulty}
              </p>
              <h2 className="mt-1 text-lg font-bold text-slate-900">
                {activeSession.status === 'completed'
                  ? 'Interview Completed — Summary Review'
                  : `Question ${activeSession.turns.length} of 4`}
              </h2>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Average Rubric Score</p>
              <p className="font-mono text-2xl font-semibold text-blue-600 tabular-nums">
                {activeSession.averageScore !== null ? `${activeSession.averageScore}/100` : '—'}
              </p>
            </div>
          </div>

          {/* Answered Turns with Rubric Evaluations */}
          <div className="space-y-4">
            {activeSession.turns
              .filter((t) => Boolean(t.answer))
              .map((turn, idx) => (
                <div key={turn.id} className="p-6 rounded-xl border border-slate-200 bg-white space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        Round {idx + 1} · Focus: {turn.focusArea} ·{' '}
                        {turn.aiMode === 'live' ? 'Gemini Evaluator' : 'Rule-Based Rubric'}
                      </p>
                      <h3 className="mt-1 text-sm font-semibold text-slate-900">{turn.question}</h3>
                    </div>
                    <span
                      className={`font-mono text-lg font-semibold tabular-nums shrink-0 ${
                        (turn.score || 0) >= 75
                          ? 'text-emerald-700'
                          : (turn.score || 0) >= 55
                          ? 'text-amber-700'
                          : 'text-rose-700'
                      }`}
                    >
                      {turn.score}/100
                    </span>
                  </div>

                  <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100 text-sm text-slate-700">
                    <span className="font-semibold text-slate-900">Your answer: </span>
                    {turn.answer}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <p className="font-semibold text-emerald-800 mb-1.5">Strengths</p>
                      <ul className="space-y-1 text-slate-700 list-disc pl-4">
                        {(turn.strengths || []).map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-amber-800 mb-1.5">Areas to Improve</p>
                      <ul className="space-y-1 text-slate-700 list-disc pl-4">
                        {(turn.improvements || []).map((imp, i) => (
                          <li key={i}>{imp}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {turn.sampleStrongAnswer && (
                    <div className="pt-3 border-t border-slate-100 text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">Strong Answer Guide: </span>
                      {turn.sampleStrongAnswer}
                    </div>
                  )}
                </div>
              ))}
          </div>

          {/* Pending Question Form */}
          {currentPendingTurn && (
            <form
              onSubmit={(e) => handleSubmitAnswer(e, false)}
              className="p-6 rounded-xl border border-purple-200 bg-purple-50/30 space-y-4"
            >
              <div>
                <p className="text-xs font-semibold text-purple-700">
                  Targeted Skill Gap: {currentPendingTurn.focusArea}
                </p>
                <h3 className="mt-1.5 text-base font-semibold text-slate-900 leading-relaxed">
                  {currentPendingTurn.question}
                </h3>
              </div>

              <textarea
                required
                minLength={5}
                rows={5}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Write your answer clearly as if speaking to an interviewer (concepts, trade-offs, and a concrete example)..."
                className="w-full px-4 py-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={busy || !answerText.trim()}
                  onClick={(e) => handleSubmitAnswer(e, true)}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer disabled:opacity-40"
                >
                  Submit & Finish Interview Early
                </button>
                <button
                  type="submit"
                  disabled={busy || answerText.trim().length < 5}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-purple-700 hover:bg-purple-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
                >
                  {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {busy ? 'Evaluating...' : 'Submit Answer'}
                </button>
              </div>
            </form>
          )}

          {activeSession.status === 'completed' && (
            <div className="p-5 rounded-xl border border-emerald-200 bg-emerald-50/50 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-sm text-emerald-900 font-medium">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                Session complete! 15 minutes of practice logged toward your learning progress.
              </div>
              <button
                type="button"
                onClick={handleStart}
                disabled={busy}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
              >
                Start Another Interview
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* Launch New Interview Panel */}
          <div className="p-6 rounded-xl border border-slate-200 bg-slate-50/70">
            <h2 className="text-base font-semibold text-slate-900 mb-4">Configure New Mock Session</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Interview Format</label>
                <select
                  value={interviewType}
                  onChange={(e) => setInterviewType(e.target.value as 'Technical' | 'Behavioral' | 'Mixed')}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="Mixed">Mixed Technical & Behavioral</option>
                  <option value="Technical">Technical Deep Dive</option>
                  <option value="Behavioral">Behavioral & Project Walkthrough</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="Easy">Easy (Campus / Intern)</option>
                  <option value="Medium">Medium (Junior Engineer)</option>
                  <option value="Hard">Hard (Product Company Bar)</option>
                </select>
              </div>
              <button
                type="button"
                onClick={handleStart}
                disabled={busy}
                className="inline-flex items-center justify-center gap-2 py-2.5 px-5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mic className="w-4 h-4" />}
                {busy ? 'Preparing Question...' : 'Start Mock Interview'}
              </button>
            </div>
          </div>

          {/* Past Sessions */}
          {loading ? (
            <LoadingSkeleton rows={2} />
          ) : sessions.length === 0 ? (
            <EmptyState
              title="No mock interviews completed yet"
              description="Start a 4-question session tailored to your target role's weakest skill gaps and receive rubric-based scoring after every response."
              actionLabel="Start First Session"
              onAction={handleStart}
            />
          ) : (
            <div className="border border-slate-200 rounded-xl bg-white overflow-x-auto">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">Session History</h2>
              </div>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Format</th>
                    <th className="px-5 py-3">Difficulty</th>
                    <th className="px-5 py-3 text-right">Rounds</th>
                    <th className="px-5 py-3 text-right">Avg Score</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sessions.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-medium text-slate-900">{s.careerRoleTitle}</td>
                      <td className="px-5 py-3 text-slate-600">{s.interviewType}</td>
                      <td className="px-5 py-3 text-slate-600">{s.difficulty}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">{s.turns.length}</td>
                      <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-blue-600">
                        {s.averageScore !== null ? `${s.averageScore}/100` : 'In progress'}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setActiveSession(s)}
                          className="text-xs font-semibold text-purple-700 hover:underline cursor-pointer"
                        >
                          {s.status === 'active' ? 'Resume' : 'Review'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
