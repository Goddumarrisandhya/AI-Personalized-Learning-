import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BarChart3, BookOpen, CheckCircle2, Compass, Layers, MessageSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ResilientImage } from '../components/ui/Common';

export function LandingPage() {
  const { careerRoles, catalogStats, startDemoStudent, user } = useAuth();
  const navigate = useNavigate();
  const [selectedSlug, setSelectedSlug] = useState<string>('full-stack-developer');
  const [demoLoading, setDemoLoading] = useState(false);
  const [activeNav, setActiveNav] = useState<string>('features');

  const handleNavClick = (sectionId: string) => {
    setActiveNav(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const activeRole =
    careerRoles.find((r) => r.slug === selectedSlug) || careerRoles[0];

  const handleLaunchDemo = async () => {
    setDemoLoading(true);
    try {
      await startDemoStudent();
      navigate('/dashboard');
    } catch {
      navigate('/auth?mode=register');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1240px] mx-auto h-full px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Personalized Learning
          </Link>

          {/* Zone 2: 4 concise single-line nav buttons */}
          <nav className="hidden md:flex items-center gap-2.5">
            {[
              { id: 'features', label: 'Features' },
              { id: 'roles', label: 'Career Roles' },
              { id: 'workflow', label: 'How It Works' },
              { id: 'curriculum', label: 'Curriculum' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeNav === item.id
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <Link
              to={user ? (user.role === 'admin' ? '/admin' : '/dashboard') : '/auth'}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Open Workspace' : 'Get Started'}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split */}
        <section className="max-w-[1240px] mx-auto px-6 pt-16 pb-14 lg:pt-20 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-semibold text-purple-700 mb-3">
                Personalized EdTech · Career Readiness Platform
              </p>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] max-w-xl">
                Turn your skill gaps into a clear engineering roadmap
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                Benchmark your current technical knowledge against real industry roles, pass timed skill
                assessments, and follow an AI-structured learning plan ordered by prerequisite mastery.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleLaunchDemo}
                  disabled={demoLoading}
                  className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
                >
                  {demoLoading ? 'Preparing Workspace...' : 'Explore Student Demo'}
                  <ArrowRight className="w-4 h-4" />
                </button>
                <Link
                  to="/auth?mode=register"
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  Create Student Account
                </Link>
              </div>
              <p className="mt-4 text-xs text-slate-500">
                No credit card required · Full assessment engine · Instant rule-based fallback
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] lg:min-h-[400px] rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                <ResilientImage
                  src="/src/assets/images/hero_learning_workspace_1798650725781.jpg"
                  alt="Modern engineering workspace showing an interconnected blue and purple learning roadmap"
                  className="w-full h-full object-cover"
                  fallbackTitle="AI Learning Workspace"
                />
              </div>
            </div>
          </div>

          {/* Full-width Quantitative Strip Below Hero */}
          <div className="mt-14 pt-8 border-t border-slate-200 grid grid-cols-2 md:grid-cols-4 gap-8">
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">
                {catalogStats.careerRoleCount}
              </p>
              <p className="mt-1 text-sm text-slate-600">Industry Career Tracks</p>
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">
                {catalogStats.skillCount}
              </p>
              <p className="mt-1 text-sm text-slate-600">Mapped Technical Skills</p>
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">
                {catalogStats.questionCount}+
              </p>
              <p className="mt-1 text-sm text-slate-600">Verified Quiz Questions</p>
            </div>
            <div>
              <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">
                {catalogStats.resourceCount}
              </p>
              <p className="mt-1 text-sm text-slate-600">Official Learning Guides</p>
            </div>
          </div>
        </section>

        {/* Core Platform Capabilities */}
        <section id="features" className="scroll-mt-20 bg-slate-50 border-y border-slate-200 py-20">
          <div className="max-w-[1240px] mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <p className="text-sm font-semibold text-blue-600">Platform Architecture</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
                Everything students need to move from fundamentals to job-ready
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-x-10 gap-y-10">
              <div className="pt-5 border-t border-slate-300">
                <BarChart3 className="w-5 h-5 text-blue-600 mb-3" />
                <h3 className="text-base font-semibold text-slate-900">AI Skill Gap Diagnostics</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Compares your self-rated skills and verified assessment scores directly against role
                  proficiency benchmarks to pinpoint strong, weak, and missing competencies.
                </p>
              </div>
              <div className="pt-5 border-t border-slate-300">
                <Compass className="w-5 h-5 text-purple-700 mb-3" />
                <h3 className="text-base font-semibold text-slate-900">Prerequisite-Ordered Roadmaps</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Generates phase-by-phase plans tailored to your daily study hours, complete with
                  assignments, mini projects, a capstone brief, and weekly milestones.
                </p>
              </div>
              <div className="pt-5 border-t border-slate-300">
                <CheckCircle2 className="w-5 h-5 text-blue-600 mb-3" />
                <h3 className="text-base font-semibold text-slate-900">Timed Skill Assessments</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Evaluate HTML, React, Node.js, SQL, Python, Java, Cloud, and ML knowledge with
                  server-side grading that keeps correct answers protected until submission.
                </p>
              </div>
              <div className="pt-5 border-t border-slate-300">
                <MessageSquare className="w-5 h-5 text-purple-700 mb-3" />
                <h3 className="text-base font-semibold text-slate-900">Context-Aware AI Assistant</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Ask debugging questions, request interview prep drills, or unpack tricky architecture
                  concepts with a mentor assistant that knows your career goal and skill gaps.
                </p>
              </div>
              <div className="pt-5 border-t border-slate-300">
                <BookOpen className="w-5 h-5 text-blue-600 mb-3" />
                <h3 className="text-base font-semibold text-slate-900">Verified Resource Library</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Curated official documentation, free university courses, interactive SQL/coding labs,
                  and project tutorials filtered directly to your identified skill gaps.
                </p>
              </div>
              <div className="pt-5 border-t border-slate-300">
                <Layers className="w-5 h-5 text-purple-700 mb-3" />
                <h3 className="text-base font-semibold text-slate-900">Full Admin Governance</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                  Manage student accounts, career role benchmarks, skill prerequisites, question banks,
                  and learning resources from a dedicated role-protected admin console.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Career Role Explorer */}
        <section id="roles" className="scroll-mt-20 max-w-[1240px] mx-auto px-6 py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-xl">
              <p className="text-sm font-semibold text-purple-700">Career Benchmarks</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
                Explore required skill blueprints across 10 tech roles
              </h2>
            </div>
            <Link
              to="/auth?mode=register"
              className="text-sm font-semibold text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Benchmark your skills →
            </Link>
          </div>

          <div className="flex flex-wrap gap-2 mb-8">
            {careerRoles.map((role) => (
              <button
                key={role.id}
                type="button"
                onClick={() => setSelectedSlug(role.slug)}
                className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  activeRole?.slug === role.slug
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {role.title}
              </button>
            ))}
          </div>

          {activeRole && (
            <div className="border border-slate-200 rounded-xl p-6 sm:p-8 bg-white">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 pb-6 border-b border-slate-200">
                <div className="max-w-2xl">
                  <h3 className="text-xl font-bold text-slate-900">{activeRole.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{activeRole.description}</p>
                  <p className="mt-3 text-xs text-slate-500">
                    Demand: {activeRole.demandLevel} · Typical range: {activeRole.averageSalaryRange} · Target timeline:{' '}
                    {activeRole.estimatedWeeks} weeks
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleLaunchDemo}
                  className="px-4 py-2.5 text-sm font-semibold text-white bg-purple-700 hover:bg-purple-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Start This Track
                </button>
              </div>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5">
                {activeRole.requiredSkills.map((sk) => (
                  <div key={sk.skillId}>
                    <div className="flex items-center justify-between text-sm mb-1.5">
                      <span className="font-medium text-slate-800">{sk.skillName}</span>
                      <span className="font-mono text-xs text-slate-600 tabular-nums">
                        {sk.requiredProficiency}% · {sk.priority}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          sk.priority === 'Core'
                            ? 'bg-blue-600'
                            : sk.priority === 'Important'
                            ? 'bg-purple-600'
                            : 'bg-slate-400'
                        }`}
                        style={{ width: `${sk.requiredProficiency}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* How It Works + Editorial Visual */}
        <section id="workflow" className="scroll-mt-20 bg-slate-50 border-t border-slate-200 py-20">
          <div className="max-w-[1240px] mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-200 bg-white min-h-[300px]">
              <ResilientImage
                src="/src/assets/images/collaborative_coding_session_1798650726669.jpg"
                alt="Two software engineering students reviewing their project roadmap together"
                className="w-full h-full object-cover"
                fallbackTitle="Collaborative Learning Workflow"
              />
            </div>

            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-semibold text-blue-600">Four-Step Workflow</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
                Built around measurable progress, not vague checklists
              </h2>

              <ol id="curriculum" className="scroll-mt-24 mt-8 space-y-6">
                {[
                  {
                    num: '01.',
                    title: 'Profile & Career Selection',
                    desc: 'Add your known languages, frameworks, projects, and daily availability alongside one of 10 target roles.',
                  },
                  {
                    num: '02.',
                    title: 'Diagnostic Skill Assessments',
                    desc: 'Take timed MCQs across Easy, Medium, and Hard tiers to turn self-estimates into verified scores.',
                  },
                  {
                    num: '03.',
                    title: 'Gap Analysis & AI Explanation',
                    desc: 'See exact readiness percentages, visual comparison bars, and plain-language coaching on what to tackle first.',
                  },
                  {
                    num: '04.',
                    title: 'Roadmap Execution & Daily Tracking',
                    desc: 'Check off topics, complete mini projects, log daily minutes, and monitor weekly and monthly momentum.',
                  },
                ].map((step) => (
                  <li key={step.num} className="flex gap-4">
                    <span className="font-mono text-sm font-semibold text-purple-700 pt-0.5 tabular-nums">
                      {step.num}
                    </span>
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">{step.title}</h3>
                      <p className="mt-1 text-sm text-slate-600 leading-relaxed">{step.desc}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="bg-white border-t border-slate-200 py-8">
        <div className="max-w-[1240px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© 2027 Personalized Learning Roadmap & Skill Development Platform.</p>
          <div className="flex items-center gap-6">
            <Link to="/auth" className="hover:text-slate-900">Sign In</Link>
            <Link to="/auth?mode=register" className="hover:text-slate-900">Student Signup</Link>
            <Link to="/auth?mode=admin" className="hover:text-slate-900">Admin Access</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
