import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Code2, Play, RotateCcw, TrendingUp, XCircle } from 'lucide-react';
import { api, extractErrorMessage } from '../../services/api';
import { InlineAlert, LoadingSkeleton, PageHeader } from '../../components/ui/Common';
import type { AssessmentItem, AssessmentResult, DifficultyLevel, SafeQuestion } from '../../types';

interface CodingChallenge {
  id: string;
  title: string;
  skillName: string;
  difficulty: DifficultyLevel;
  language: string;
  prompt: string;
  codeSnippet: string;
  points: number;
}

interface ChallengeEval {
  passed: boolean;
  score: number;
  feedback: string;
  modelSolution: string;
  explanation: string;
  aiMode: 'live' | 'fallback';
}

export function AssessmentsPage() {
  const [tab, setTab] = useState<'available' | 'challenges' | 'history'>('available');
  const [assessments, setAssessments] = useState<AssessmentItem[]>([]);
  const [challenges, setChallenges] = useState<CodingChallenge[]>([]);
  const [history, setHistory] = useState<AssessmentResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDifficulty, setSelectedDifficulty] = useState<'Default' | DifficultyLevel>('Default');

  // Active standard quiz state
  const [activeAssessment, setActiveAssessment] = useState<{
    id: string;
    title: string;
    difficulty: DifficultyLevel;
    durationMinutes: number;
  } | null>(null);
  const [questions, setQuestions] = useState<SafeQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);

  // Active Adaptive quiz state
  const [adaptiveState, setAdaptiveState] = useState<{
    assessmentId: string;
    title: string;
    targetCount: number;
    question: SafeQuestion;
    askedIds: string[];
    correctSoFar: number;
    lastEval: { isCorrect: boolean; explanation: string; nextDifficulty: DifficultyLevel } | null;
    summary: { percentage: number; correctAnswers: number; totalQuestions: number; finalDifficulty: DifficultyLevel } | null;
  } | null>(null);
  const [adaptiveChoice, setAdaptiveChoice] = useState<number | null>(null);

  // Practical coding challenges state
  const [challengeAnswers, setChallengeAnswers] = useState<Record<string, string>>({});
  const [challengeEvals, setChallengeEvals] = useState<Record<string, ChallengeEval>>({});
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);

  // Result view
  const [reviewResult, setReviewResult] = useState<AssessmentResult | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [aRes, hRes, cRes] = await Promise.all([
        api.get('/assessments'),
        api.get('/assessments/history'),
        api.get('/assessments/challenges'),
      ]);
      setAssessments(aRes.data.assessments || []);
      setHistory(hRes.data.results || []);
      setChallenges(cRes.data.challenges || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmitQuiz = useCallback(async () => {
    if (!activeAssessment || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const elapsed = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      const payloadAnswers = questions.map((q) => ({
        questionId: q.id,
        selectedIndex: answers[q.id] ?? -1,
      }));
      const { data } = await api.post(`/assessments/${activeAssessment.id}/submit`, {
        answers: payloadAnswers,
        timeTakenSeconds: elapsed,
        difficulty: activeAssessment.difficulty,
      });
      setActiveAssessment(null);
      setQuestions([]);
      setReviewResult(data.result);
      await loadData();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }, [activeAssessment, answers, loadData, questions, startedAt, submitting]);

  useEffect(() => {
    if (!activeAssessment) return;
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmitQuiz();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [activeAssessment, handleSubmitQuiz]);

  const handleStart = async (item: AssessmentItem) => {
    setError(null);
    setReviewResult(null);
    try {
      const query = selectedDifficulty !== 'Default' ? `?difficulty=${selectedDifficulty}` : '';
      const { data } = await api.get(`/assessments/${item.id}/start${query}`);
      setActiveAssessment(data.assessment);
      setQuestions(data.questions);
      setAnswers({});
      setCurrentIdx(0);
      setRemainingSeconds(data.assessment.durationMinutes * 60);
      setStartedAt(Date.now());
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleStartAdaptive = async (item: AssessmentItem) => {
    setError(null);
    setReviewResult(null);
    setAdaptiveChoice(null);
    try {
      const { data } = await api.get(`/assessments/${item.id}/adaptive/start`);
      setAdaptiveState({
        assessmentId: item.id,
        title: data.assessment.title,
        targetCount: data.assessment.totalTargetQuestions,
        question: data.question,
        askedIds: [],
        correctSoFar: 0,
        lastEval: null,
        summary: null,
      });
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleAnswerAdaptive = async () => {
    if (!adaptiveState || adaptiveChoice === null || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const { data } = await api.post(`/assessments/${adaptiveState.assessmentId}/adaptive/answer`, {
        questionId: adaptiveState.question.id,
        selectedIndex: adaptiveChoice,
        askedIds: adaptiveState.askedIds,
        targetCount: adaptiveState.targetCount,
        correctSoFar: adaptiveState.correctSoFar,
      });
      const nextAsked = [...adaptiveState.askedIds, adaptiveState.question.id];
      const nextCorrect = adaptiveState.correctSoFar + (data.evaluation.isCorrect ? 1 : 0);
      setAdaptiveChoice(null);

      if (data.finished) {
        setAdaptiveState({
          ...adaptiveState,
          askedIds: nextAsked,
          correctSoFar: nextCorrect,
          lastEval: data.evaluation,
          summary: data.summary,
        });
        await loadData();
      } else {
        setAdaptiveState({
          ...adaptiveState,
          askedIds: nextAsked,
          correctSoFar: nextCorrect,
          question: data.nextQuestion,
          lastEval: data.evaluation,
          summary: null,
        });
      }
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEvaluateChallenge = async (challengeId: string) => {
    const answer = (challengeAnswers[challengeId] || '').trim();
    if (!answer) return;
    setEvaluatingId(challengeId);
    setError(null);
    try {
      const { data } = await api.post(`/assessments/challenges/${challengeId}/evaluate`, { answer });
      setChallengeEvals((prev) => ({ ...prev, [challengeId]: data.evaluation }));
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setEvaluatingId(null);
    }
  };

  const handleOpenResult = async (resultId: string) => {
    try {
      const { data } = await api.get(`/assessments/results/${resultId}`);
      setReviewResult(data.result);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Active Adaptive Runner
  if (adaptiveState) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{adaptiveState.title}</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Dynamic difficulty adjusts after every answer · Progress: {adaptiveState.askedIds.length} /{' '}
              {adaptiveState.targetCount}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAdaptiveState(null)}
            className="px-3.5 py-2 text-xs font-semibold border border-slate-200 bg-white rounded-lg cursor-pointer"
          >
            Exit Mode
          </button>
        </div>

        {adaptiveState.lastEval && (
          <InlineAlert
            variant={adaptiveState.lastEval.isCorrect ? 'success' : 'info'}
            message={`${adaptiveState.lastEval.isCorrect ? 'Correct!' : 'Not quite.'} ${
              adaptiveState.lastEval.explanation
            }${adaptiveState.summary ? '' : ` Next question difficulty: ${adaptiveState.lastEval.nextDifficulty}.`}`}
          />
        )}

        {adaptiveState.summary ? (
          <div className="p-8 rounded-xl border border-slate-200 bg-white text-center space-y-4">
            <h2 className="text-2xl font-bold text-slate-900">Adaptive Assessment Complete</h2>
            <p className="font-mono text-4xl font-semibold text-blue-600 tabular-nums">
              {adaptiveState.summary.percentage}%
            </p>
            <p className="text-sm text-slate-600">
              {adaptiveState.summary.correctAnswers} of {adaptiveState.summary.totalQuestions} correct · Final
              difficulty tier: <span className="font-semibold text-slate-900">{adaptiveState.summary.finalDifficulty}</span>
            </p>
            <button
              type="button"
              onClick={() => setAdaptiveState(null)}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
            >
              Return to Assessments
            </button>
          </div>
        ) : (
          <div className="p-6 sm:p-8 rounded-xl border border-slate-200 bg-white space-y-6">
            <div>
              <p className="text-xs font-semibold text-purple-700 mb-2">
                {adaptiveState.question.skillName} · {adaptiveState.question.difficulty} Tier
              </p>
              <h2 className="text-lg font-semibold text-slate-900">{adaptiveState.question.questionText}</h2>
            </div>

            <div className="space-y-3">
              {adaptiveState.question.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAdaptiveChoice(idx)}
                  className={`w-full text-left px-4 py-3.5 rounded-lg border text-sm transition-colors cursor-pointer flex items-center gap-3 ${
                    adaptiveChoice === idx
                      ? 'border-purple-700 bg-purple-50 text-purple-950 font-medium'
                      : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <span className="w-6 h-6 rounded-full border border-slate-300 flex items-center justify-center text-xs font-mono shrink-0">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span>{opt}</span>
                </button>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                disabled={adaptiveChoice === null || submitting}
                onClick={handleAnswerAdaptive}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-purple-700 hover:bg-purple-800 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {submitting ? 'Checking...' : 'Submit & Next Adaptive Question'}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Active Standard Quiz Runner
  if (activeAssessment && questions.length > 0) {
    const q = questions[currentIdx];
    const answeredCount = Object.keys(answers).length;
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{activeAssessment.title}</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Question {currentIdx + 1} of {questions.length} · {activeAssessment.difficulty} · {answeredCount} answered
            </p>
          </div>
          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border font-mono text-sm font-semibold tabular-nums ${
              remainingSeconds < 60
                ? 'border-rose-300 bg-rose-50 text-rose-700'
                : 'border-slate-200 bg-slate-50 text-slate-900'
            }`}
          >
            <Clock className="w-4 h-4" />
            {formatTimer(remainingSeconds)}
          </div>
        </div>

        <div className="p-6 sm:p-8 rounded-xl border border-slate-200 bg-white">
          <p className="text-xs font-medium text-purple-700 mb-2">
            {q.skillName} · {q.difficulty} · {q.points} points
          </p>
          <h2 className="text-lg font-semibold text-slate-900 leading-snug">{q.questionText}</h2>
          <div className="mt-6 space-y-3">
            {q.options.map((opt, idx) => {
              const selected = answers[q.id] === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                  className={`w-full text-left px-4 py-3.5 rounded-lg border text-sm transition-colors cursor-pointer flex items-center gap-3 ${
                    selected
                      ? 'border-blue-600 bg-blue-50 text-blue-950 font-medium'
                      : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full border flex items-center justify-center text-xs font-mono shrink-0 ${
                      selected
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'border-slate-300 text-slate-500'
                    }`}
                  >
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {questions.map((item, i) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCurrentIdx(i)}
              className={`w-9 h-9 rounded-lg text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                i === currentIdx
                  ? 'bg-slate-900 text-white border-slate-900'
                  : answers[item.id] !== undefined
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between gap-4 pt-4 border-t border-slate-200">
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={currentIdx === questions.length - 1}
              onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
              className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveAssessment(null);
                setQuestions([]);
              }}
              className="px-3 py-2 text-sm text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitQuiz}
              className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Grading...' : 'Submit Assessment'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Evaluation Review Screen
  if (reviewResult) {
    return (
      <div className="space-y-6">
        <PageHeader
          title={`Result: ${reviewResult.assessmentTitle}`}
          subtitle={`Completed ${new Date(reviewResult.completedAt).toLocaleString()} · Time taken: ${formatTimer(
            reviewResult.timeTakenSeconds
          )}`}
          action={
            <button
              type="button"
              onClick={() => setReviewResult(null)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-slate-200 bg-white hover:bg-slate-50 rounded-lg cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Back to Assessments
            </button>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="p-5 rounded-xl border border-slate-200 bg-white">
            <p className="text-xs font-medium text-slate-500">Overall Score</p>
            <p className="mt-2 font-mono text-3xl font-semibold text-blue-600 tabular-nums">
              {reviewResult.percentage}%
            </p>
          </div>
          <div className="p-5 rounded-xl border border-slate-200 bg-white">
            <p className="text-xs font-medium text-slate-500">Correct Answers</p>
            <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {reviewResult.correctAnswers}/{reviewResult.totalQuestions}
            </p>
          </div>
          <div className="p-5 rounded-xl border border-slate-200 bg-white">
            <p className="text-xs font-medium text-slate-500">Profile Sync</p>
            <p className="mt-2 text-sm font-semibold text-emerald-700">Verified into Skill Gap Analysis</p>
          </div>
        </div>

        <div className="p-6 rounded-xl border border-slate-200 bg-white">
          <h2 className="text-base font-semibold text-slate-900 mb-4">Skill-wise Performance</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {reviewResult.skillBreakdown.map((sk) => (
              <div key={sk.skillId} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50">
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="font-medium text-slate-900">{sk.skillName}</span>
                  <span className="font-mono font-semibold text-xs tabular-nums">{sk.percentage}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      sk.percentage >= 70 ? 'bg-emerald-600' : sk.percentage >= 40 ? 'bg-amber-500' : 'bg-rose-600'
                    }`}
                    style={{ width: `${sk.percentage}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {sk.correct} of {sk.total} correct
                </p>
              </div>
            ))}
          </div>
        </div>

        {reviewResult.questionReviews.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Answer Review & Explanations</h2>
            {reviewResult.questionReviews.map((qr, idx) => (
              <div key={qr.questionId} className="p-5 rounded-xl border border-slate-200 bg-white">
                <div className="flex items-start justify-between gap-4">
                  <p className="text-sm font-semibold text-slate-900">
                    {idx + 1}. {qr.questionText}
                  </p>
                  {qr.isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                      <CheckCircle2 className="w-4 h-4" /> Correct
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 shrink-0">
                      <XCircle className="w-4 h-4" /> Incorrect
                    </span>
                  )}
                </div>
                <p className="mt-2 text-xs text-slate-600">
                  Your answer:{' '}
                  <span className="font-medium text-slate-900">
                    {qr.selectedIndex >= 0 ? qr.options[qr.selectedIndex] : 'Unanswered'}
                  </span>{' '}
                  · Correct answer:{' '}
                  <span className="font-medium text-emerald-700">{qr.options[qr.correctAnswerIndex]}</span>
                </p>
                <p className="mt-2 text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                  {qr.explanation}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Adaptive Skill Assessments & Challenges"
        subtitle="Take standard timed tests, adaptive difficulty assessments, or practical debugging challenges graded on the server."
        action={
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('available')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                tab === 'available' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Quizzes ({assessments.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('challenges')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                tab === 'challenges' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Coding Labs ({challenges.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                tab === 'history' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              History ({history.length})
            </button>
          </div>
        }
      />

      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : tab === 'available' ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-600">Select difficulty tier for standard assessments:</p>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['Default', 'Easy', 'Medium', 'Hard'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedDifficulty(lvl)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    selectedDifficulty === lvl ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {assessments.map((a) => (
              <div key={a.id} className="p-6 rounded-xl border border-slate-200 bg-white flex flex-col">
                <div className="flex items-start justify-between gap-4">
                  <h2 className="text-base font-bold text-slate-900">{a.title}</h2>
                  <span className="text-xs font-mono text-slate-500 shrink-0 tabular-nums">
                    {a.durationMinutes} min
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {a.careerRoleTitle} · {a.difficulty} · {a.questionCount} questions
                  {a.bestScore !== null && ` · Best: ${a.bestScore}%`}
                </p>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed flex-1">{a.description}</p>
                <p className="mt-4 text-xs text-slate-500">Skills: {a.skillNames.join(', ')}</p>
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleStart(a)}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Timed Quiz
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartAdaptive(a)}
                    className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 text-xs font-semibold text-purple-800 bg-purple-50 border border-purple-200 hover:bg-purple-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    Adaptive Mode
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : tab === 'challenges' ? (
        <div className="space-y-6">
          {challenges.map((ch) => {
            const evalRes = challengeEvals[ch.id];
            return (
              <div key={ch.id} className="p-6 rounded-xl border border-slate-200 bg-white space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-purple-700">
                      {ch.skillName} · {ch.difficulty} · {ch.points} pts
                    </p>
                    <h2 className="mt-0.5 text-base font-bold text-slate-900">{ch.title}</h2>
                  </div>
                  <Code2 className="w-5 h-5 text-slate-400 shrink-0" />
                </div>

                <p className="text-sm text-slate-700">{ch.prompt}</p>
                <pre className="p-4 rounded-lg bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
                  <code>{ch.codeSnippet}</code>
                </pre>

                <textarea
                  rows={3}
                  value={challengeAnswers[ch.id] || ''}
                  onChange={(e) =>
                    setChallengeAnswers((prev) => ({ ...prev, [ch.id]: e.target.value }))
                  }
                  placeholder="Write your expected output, explanation, or corrected code here..."
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={evaluatingId === ch.id || !(challengeAnswers[ch.id] || '').trim()}
                    onClick={() => handleEvaluateChallenge(ch.id)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    {evaluatingId === ch.id ? 'Evaluating...' : 'Check Solution'}
                  </button>
                </div>

                {evalRes && (
                  <div
                    className={`p-4 rounded-lg border text-sm space-y-2 ${
                      evalRes.passed
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                        : 'bg-amber-50 border-amber-200 text-amber-950'
                    }`}
                  >
                    <div className="flex items-center justify-between font-semibold text-xs">
                      <span>
                        {evalRes.passed ? 'Passed Challenge' : 'Needs Review'} · Score: {evalRes.score}/100
                      </span>
                      <span>{evalRes.aiMode === 'live' ? 'Gemini Reviewer' : 'Rule-Based Rubric'}</span>
                    </div>
                    <p className="text-xs leading-relaxed">{evalRes.feedback}</p>
                    <pre className="p-3 rounded bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto">
                      <code>{evalRes.modelSolution}</code>
                    </pre>
                    <p className="text-xs opacity-90">{evalRes.explanation}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <tr>
                <th className="px-5 py-3">Assessment</th>
                <th className="px-5 py-3">Difficulty</th>
                <th className="px-5 py-3 text-right">Score</th>
                <th className="px-5 py-3 text-right">Correct</th>
                <th className="px-5 py-3">Date</th>
                <th className="px-5 py-3 text-right">Review</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    No assessment attempts yet. Launch your first test from the Quizzes tab.
                  </td>
                </tr>
              ) : (
                history.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium text-slate-900">{r.assessmentTitle}</td>
                    <td className="px-5 py-3 text-slate-600">{r.difficulty}</td>
                    <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums">
                      {r.percentage}%
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-slate-600 tabular-nums">
                      {r.correctAnswers}/{r.totalQuestions}
                    </td>
                    <td className="px-5 py-3 text-slate-500">
                      {new Date(r.completedAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleOpenResult(r.id)}
                        className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                      >
                        Inspect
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
