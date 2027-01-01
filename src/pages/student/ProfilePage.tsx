import React, { useEffect, useState } from 'react';
import { ExternalLink, FileUp, Loader2, Mail, Plus, Save, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api, extractErrorMessage } from '../../services/api';
import { InlineAlert, PageHeader } from '../../components/ui/Common';
import type { ExperienceLevel } from '../../types';

interface ResumeExtraction {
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

interface EmailLogItem {
  id: string;
  subject: string;
  previewText: string;
  sentVia: 'resend' | 'preview';
  sentAt: string;
}

export function ProfilePage() {
  const { profile, skillsCatalog, setProfileState, systemStatus } = useAuth();

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [educationLevel, setEducationLevel] = useState(profile?.educationLevel || "Bachelor's Degree");
  const [collegeName, setCollegeName] = useState(profile?.collegeName || '');
  const [graduationYear, setGraduationYear] = useState(profile?.graduationYear || '2027');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(profile?.experienceLevel || 'Beginner');
  const [availableHoursPerDay, setAvailableHoursPerDay] = useState(profile?.availableHoursPerDay || 2);
  const [languagesText, setLanguagesText] = useState((profile?.programmingLanguages || []).join(', '));
  const [frameworksText, setFrameworksText] = useState((profile?.frameworks || []).join(', '));
  const [databasesText, setDatabasesText] = useState((profile?.databaseKnowledge || []).join(', '));
  const [interestsText, setInterestsText] = useState((profile?.careerInterests || []).join(', '));
  const [githubUrl, setGithubUrl] = useState(profile?.githubUrl || '');
  const [portfolioUrl, setPortfolioUrl] = useState(profile?.portfolioUrl || '');
  const [weeklyDigestEnabled, setWeeklyDigestEnabled] = useState(profile?.weeklyDigestEnabled ?? true);
  const [streakRemindersEnabled, setStreakRemindersEnabled] = useState(profile?.streakRemindersEnabled ?? true);
  const [bio, setBio] = useState(profile?.bio || '');

  // Resume Upload & AI Extraction state
  const [resumeText, setResumeText] = useState('');
  const [resumeFileName, setResumeFileName] = useState('');
  const [resumeBase64, setResumeBase64] = useState('');
  const [resumeMimeType, setResumeMimeType] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [applyingResume, setApplyingResume] = useState(false);
  const [extraction, setExtraction] = useState<ResumeExtraction | null>(null);

  // Add skill controls
  const [selectedSkillId, setSelectedSkillId] = useState(skillsCatalog[0]?.id || 'sk-html');
  const [skillProficiency, setSkillProficiency] = useState(60);

  // Add cert & project
  const [certName, setCertName] = useState('');
  const [certIssuer, setCertIssuer] = useState('');
  const [projTitle, setProjTitle] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projRepoUrl, setProjRepoUrl] = useState('');

  // Email digest logs
  const [emailLogs, setEmailLogs] = useState<EmailLogItem[]>([]);
  const [sendingDigest, setSendingDigest] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setEducationLevel(profile.educationLevel);
      setCollegeName(profile.collegeName);
      setGraduationYear(profile.graduationYear);
      setExperienceLevel(profile.experienceLevel);
      setAvailableHoursPerDay(profile.availableHoursPerDay);
      setLanguagesText(profile.programmingLanguages.join(', '));
      setFrameworksText(profile.frameworks.join(', '));
      setDatabasesText(profile.databaseKnowledge.join(', '));
      setInterestsText(profile.careerInterests.join(', '));
      setGithubUrl(profile.githubUrl || '');
      setPortfolioUrl(profile.portfolioUrl || '');
      setWeeklyDigestEnabled(profile.weeklyDigestEnabled ?? true);
      setStreakRemindersEnabled(profile.streakRemindersEnabled ?? true);
      setBio(profile.bio || '');
    }
  }, [profile]);

  useEffect(() => {
    api
      .get('/notifications/logs')
      .then((res) => setEmailLogs(res.data.logs || []))
      .catch(() => {});
  }, []);

  const csvToList = (val: string) =>
    val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const { data } = await api.put('/profile', {
        fullName,
        educationLevel,
        collegeName,
        graduationYear,
        experienceLevel,
        availableHoursPerDay: Number(availableHoursPerDay),
        programmingLanguages: csvToList(languagesText),
        frameworks: csvToList(frameworksText),
        databaseKnowledge: csvToList(databasesText),
        careerInterests: csvToList(interestsText),
        githubUrl,
        portfolioUrl,
        weeklyDigestEnabled,
        streakRemindersEnabled,
        bio,
      });
      setProfileState(data.profile);
      setSuccess('Profile and portfolio links saved successfully.');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleResumeFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    if (file.size > 2 * 1024 * 1024) {
      setError('Resume file must be 2 MB or smaller.');
      return;
    }
    const mime =
      file.type || (file.name.endsWith('.pdf') ? 'application/pdf' : file.name.endsWith('.md') ? 'text/markdown' : 'text/plain');
    if (!['application/pdf', 'text/plain', 'text/markdown'].includes(mime)) {
      setError('Please upload a PDF, TXT, or Markdown (.md) resume.');
      return;
    }

    setResumeFileName(file.name);
    setResumeMimeType(mime);
    const reader = new FileReader();
    reader.onload = () => {
      if (mime === 'application/pdf') {
        const dataUrl = String(reader.result || '');
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        setResumeBase64(base64);
      } else {
        setResumeText(String(reader.result || ''));
        setResumeBase64('');
      }
    };
    if (mime === 'application/pdf') {
      reader.readAsDataURL(file);
    } else {
      reader.readAsText(file);
    }
  };

  const handleAnalyzeResume = async () => {
    setError(null);
    setSuccess(null);
    setExtracting(true);
    try {
      const { data } = await api.post('/profile/resume-analyze', {
        textContent: resumeText.trim() || undefined,
        fileBase64: resumeBase64 || undefined,
        mimeType: resumeMimeType || undefined,
        fileName: resumeFileName || undefined,
      });
      setExtraction(data.extraction);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setExtracting(false);
    }
  };

  const handleApplyExtraction = async () => {
    if (!extraction) return;
    setApplyingResume(true);
    setError(null);
    try {
      const { data } = await api.post('/profile/resume-apply', {
        extractedSkills: extraction.extractedSkills.map((s) => ({
          skillId: s.skillId,
          estimatedProficiency: s.estimatedProficiency,
        })),
        collegeName: extraction.collegeName,
        graduationYear: extraction.graduationYear,
        certifications: extraction.certifications,
        projects: extraction.projects,
      });
      setProfileState(data.profile);
      setExtraction(null);
      setResumeText('');
      setResumeFileName('');
      setResumeBase64('');
      setSuccess('Extracted resume skills, certifications, and projects applied to your profile!');
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setApplyingResume(false);
    }
  };

  const handleAddSkill = async () => {
    setError(null);
    setSuccess(null);
    try {
      const { data } = await api.post('/profile/skills', {
        skillId: selectedSkillId,
        proficiency: Number(skillProficiency),
      });
      setProfileState(data.profile);
      setSuccess('Technical skill saved.');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleDeleteSkill = async (skillId: string) => {
    try {
      const { data } = await api.delete(`/profile/skills/${skillId}`);
      setProfileState(data.profile);
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleAddCertification = async () => {
    if (!certName.trim() || !profile) return;
    try {
      const next = [
        ...profile.certifications,
        { id: `cert-${Date.now()}`, name: certName.trim(), issuer: certIssuer.trim() || 'Self-Paced', year: '2027' },
      ];
      const { data } = await api.put('/profile', { certifications: next });
      setProfileState(data.profile);
      setCertName('');
      setCertIssuer('');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleAddProject = async () => {
    if (!projTitle.trim() || !profile) return;
    try {
      const next = [
        ...profile.projects,
        {
          id: `prj-${Date.now()}`,
          title: projTitle.trim(),
          description: projDesc.trim() || 'Academic / portfolio software project.',
          techStack: csvToList(frameworksText).slice(0, 3),
          repoUrl: projRepoUrl.trim() || undefined,
        },
      ];
      const { data } = await api.put('/profile', { projects: next });
      setProfileState(data.profile);
      setProjTitle('');
      setProjDesc('');
      setProjRepoUrl('');
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const handleSendDigest = async () => {
    setSendingDigest(true);
    setError(null);
    setSuccess(null);
    try {
      const { data } = await api.post('/notifications/digest');
      setEmailLogs(data.logs || []);
      setSuccess(data.message);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSendingDigest(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Student Profile, Resume AI & Portfolio"
        subtitle="Upload your resume to auto-extract technical skills, link your GitHub & portfolio, and manage weekly study reminders."
      />

      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}
      {success && <InlineAlert variant="success" message={success} onDismiss={() => setSuccess(null)} />}

      {/* Point 2: Resume Upload & AI Skill Extraction */}
      <div className="p-6 rounded-xl border border-purple-200 bg-purple-50/30 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Resume Upload & AI Skill Extractor</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Upload a PDF, TXT, or Markdown resume (max 2 MB) or paste text below to map skills automatically.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-purple-800 bg-white border border-purple-200 rounded-lg hover:bg-purple-50 cursor-pointer whitespace-nowrap shrink-0">
            <FileUp className="w-4 h-4" />
            {resumeFileName || 'Choose Resume File'}
            <input
              type="file"
              accept=".pdf,.txt,.md,application/pdf,text/plain,text/markdown"
              onChange={handleResumeFileChange}
              className="sr-only"
            />
          </label>
        </div>

        <textarea
          rows={3}
          value={resumeText}
          onChange={(e) => setResumeText(e.target.value)}
          placeholder="Or paste your resume text here (e.g. Skills: JavaScript, React.js, Node.js, MongoDB, SQL, Docker, Git...)"
          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-600"
        />

        <div className="flex justify-end">
          <button
            type="button"
            disabled={extracting || (!resumeText.trim() && !resumeBase64)}
            onClick={handleAnalyzeResume}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-purple-700 hover:bg-purple-800 rounded-lg cursor-pointer disabled:opacity-50"
          >
            {extracting && <Loader2 className="w-4 h-4 animate-spin" />}
            {extracting ? 'Extracting Skills...' : 'Extract Skills from Resume'}
          </button>
        </div>

        {extraction && (
          <div className="p-5 rounded-lg bg-white border border-purple-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">{extraction.summary}</p>
              <span className="text-xs font-medium text-purple-700">
                {extraction.aiMode === 'live' ? 'Gemini AI Extraction' : 'Rule-Based Parser'}
              </span>
            </div>

            {extraction.extractedSkills.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {extraction.extractedSkills.map((sk) => (
                  <div
                    key={sk.skillId}
                    className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-50 border border-slate-200"
                  >
                    <span className="font-medium text-slate-800">{sk.skillName}</span>
                    <span className="font-mono text-blue-600 font-semibold tabular-nums">
                      ~{sk.estimatedProficiency}%
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setExtraction(null)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Discard
              </button>
              <button
                type="button"
                disabled={applyingResume || extraction.extractedSkills.length === 0}
                onClick={handleApplyExtraction}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer disabled:opacity-50"
              >
                {applyingResume ? 'Applying...' : 'Apply to Profile'}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Profile Form */}
        <form onSubmit={handleSaveProfile} className="lg:col-span-7 p-6 rounded-xl border border-slate-200 bg-white space-y-5">
          <h2 className="text-base font-semibold text-slate-900">Academic, Portfolio & Reminder Settings</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email (Read-Only)</label>
              <input
                type="email"
                disabled
                value={profile?.email || ''}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 text-slate-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Education Level</label>
              <input
                type="text"
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">College / University</label>
              <input
                type="text"
                value={collegeName}
                onChange={(e) => setCollegeName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Graduation Year</label>
              <input
                type="text"
                value={graduationYear}
                onChange={(e) => setGraduationYear(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Experience Level</label>
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Study Hours / Day</label>
              <input
                type="number"
                min={0.5}
                max={12}
                step={0.5}
                value={availableHoursPerDay}
                onChange={(e) => setAvailableHoursPerDay(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">GitHub Profile URL</label>
              <input
                type="url"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/username"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Portfolio Website</label>
              <input
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://yourportfolio.dev"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Programming Languages</label>
              <input
                type="text"
                value={languagesText}
                onChange={(e) => setLanguagesText(e.target.value)}
                placeholder="JavaScript, Python"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Frameworks</label>
              <input
                type="text"
                value={frameworksText}
                onChange={(e) => setFrameworksText(e.target.value)}
                placeholder="React.js, Express.js"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Database Knowledge</label>
              <input
                type="text"
                value={databasesText}
                onChange={(e) => setDatabasesText(e.target.value)}
                placeholder="MongoDB, PostgreSQL"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Career Interests</label>
            <input
              type="text"
              value={interestsText}
              onChange={(e) => setInterestsText(e.target.value)}
              placeholder="Web Engineering, AI Systems, Cloud"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Short Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <p className="text-xs font-semibold text-slate-800">Email Preferences</p>
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={weeklyDigestEnabled}
                onChange={(e) => setWeeklyDigestEnabled(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              Receive weekly learning progress digest emails
            </label>
            <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={streakRemindersEnabled}
                onChange={(e) => setStreakRemindersEnabled(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              Receive study-streak reminder notifications
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Profile'}
            </button>

            <button
              type="button"
              onClick={handleSendDigest}
              disabled={sendingDigest}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer disabled:opacity-60"
            >
              <Mail className="w-3.5 h-3.5" />
              {sendingDigest
                ? 'Sending...'
                : systemStatus?.emailConfigured
                ? 'Send Weekly Digest Email'
                : 'Preview Weekly Digest Email'}
            </button>
          </div>

          {emailLogs.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-2">
              <p className="text-xs font-semibold text-slate-700">Recent Email Activity</p>
              {emailLogs.slice(0, 3).map((log) => (
                <div key={log.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                  <p className="font-semibold text-slate-900">
                    {log.subject}{' '}
                    <span className="font-normal text-slate-500">
                      ({log.sentVia === 'resend' ? 'Sent' : 'Preview Mode'})
                    </span>
                  </p>
                  <p className="mt-1 text-slate-600">{log.previewText}</p>
                </div>
              ))}
            </div>
          )}
        </form>

        {/* Technical Skills Manager */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-xl border border-slate-200 bg-white space-y-4">
            <h2 className="text-base font-semibold text-slate-900">Manage Technical Skills</h2>
            <div className="space-y-3">
              <select
                value={selectedSkillId}
                onChange={(e) => setSelectedSkillId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {skillsCatalog.map((sk) => (
                  <option key={sk.id} value={sk.id}>
                    {sk.name} ({sk.category})
                  </option>
                ))}
              </select>
              <div>
                <div className="flex justify-between text-xs text-slate-600 mb-1">
                  <span>Self-Rated Proficiency</span>
                  <span className="font-mono font-semibold tabular-nums">{skillProficiency}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={skillProficiency}
                  onChange={(e) => setSkillProficiency(Number(e.target.value))}
                  className="w-full accent-blue-600"
                />
              </div>
              <button
                type="button"
                onClick={handleAddSkill}
                className="w-full inline-flex items-center justify-center gap-2 py-2 px-4 text-sm font-semibold text-white bg-slate-900 hover:bg-blue-600 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add / Update Skill
              </button>
            </div>

            <div className="pt-4 border-t border-slate-100 divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {(profile?.skills || []).length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No skills added yet.</p>
              ) : (
                profile?.skills.map((sk) => (
                  <div key={sk.skillId} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 truncate">{sk.skillName}</p>
                      <p className="text-[11px] text-slate-500">
                        {sk.category} · {sk.source}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-blue-600 tabular-nums">
                      {sk.proficiency}%
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteSkill(sk.skillId)}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      aria-label={`Remove ${sk.skillName}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Certifications */}
          <div className="p-6 rounded-xl border border-slate-200 bg-white space-y-3">
            <h2 className="text-base font-semibold text-slate-900">Certifications</h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={certName}
                onChange={(e) => setCertName(e.target.value)}
                placeholder="Certificate title"
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                value={certIssuer}
                onChange={(e) => setCertIssuer(e.target.value)}
                placeholder="Issuer"
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <button
              type="button"
              onClick={handleAddCertification}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              + Add Certification
            </button>
            <ul className="divide-y divide-slate-100 text-xs">
              {(profile?.certifications || []).map((c) => (
                <li key={c.id} className="py-2">
                  <span className="font-semibold text-slate-800">{c.name}</span>
                  <span className="text-slate-500"> · {c.issuer} · {c.year}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Projects with GitHub Repo Link */}
          <div className="p-6 rounded-xl border border-slate-200 bg-white space-y-3">
            <h2 className="text-base font-semibold text-slate-900">Portfolio Projects</h2>
            <input
              value={projTitle}
              onChange={(e) => setProjTitle(e.target.value)}
              placeholder="Project title"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              value={projDesc}
              onChange={(e) => setProjDesc(e.target.value)}
              placeholder="Brief description"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <input
              type="url"
              value={projRepoUrl}
              onChange={(e) => setProjRepoUrl(e.target.value)}
              placeholder="GitHub repo URL (optional)"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              onClick={handleAddProject}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              + Add Project
            </button>
            <ul className="divide-y divide-slate-100 text-xs">
              {(profile?.projects || []).map((p) => (
                <li key={p.id} className="py-2.5 flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-800">{p.title}</p>
                    <p className="text-slate-500">{p.description}</p>
                  </div>
                  {p.repoUrl && (
                    <a
                      href={p.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-600 hover:underline shrink-0"
                    >
                      Repo
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
