import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Compass } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api, extractErrorMessage } from '../../services/api';
import { InlineAlert, PageHeader } from '../../components/ui/Common';

export function CareerGoalPage() {
  const { careerRoles, profile, setProfileState } = useAuth();
  const navigate = useNavigate();
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSelectRole = async (roleId: string, title: string) => {
    setError(null);
    setSuccess(null);
    setSavingId(roleId);
    try {
      const { data } = await api.post('/profile/career-goal', { careerRoleId: roleId });
      setProfileState(data.profile);
      setSuccess(`Career goal updated to ${title}. Your skill gap analysis and roadmap now target this role.`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Career Goal Selection"
        subtitle="Select your target engineering role. Every skill gap score, assessment recommendation, and roadmap phase aligns to these benchmarks."
        action={
          <button
            type="button"
            onClick={() => navigate('/dashboard/skill-gap')}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-purple-700 hover:bg-purple-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Compass className="w-4 h-4" />
            Analyze Skill Gaps
          </button>
        }
      />

      {error && <InlineAlert variant="error" message={error} onDismiss={() => setError(null)} />}
      {success && <InlineAlert variant="success" message={success} onDismiss={() => setSuccess(null)} />}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {careerRoles.map((role) => {
          const isSelected = profile?.selectedCareerRoleId === role.id;
          return (
            <div
              key={role.id}
              className={`p-6 rounded-xl border transition-colors flex flex-col ${
                isSelected
                  ? 'border-blue-600 bg-blue-50/30'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{role.title}</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {role.demandLevel} demand · {role.averageSalaryRange} · ~{role.estimatedWeeks} weeks
                  </p>
                </div>
                {isSelected && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 shrink-0">
                    <Check className="w-4 h-4" />
                    Selected
                  </span>
                )}
              </div>

              <p className="mt-3 text-sm text-slate-600 leading-relaxed">{role.description}</p>

              <div className="mt-5 pt-4 border-t border-slate-200/80 flex-1">
                <p className="text-xs font-semibold text-slate-700 mb-2.5">
                  Required Skills ({role.requiredSkills.length})
                </p>
                <div className="grid grid-cols-2 gap-x-4 gap-y-2">
                  {role.requiredSkills.map((sk) => (
                    <div key={sk.skillId} className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 truncate pr-2">{sk.skillName}</span>
                      <span className="font-mono text-slate-500 tabular-nums shrink-0">
                        {sk.requiredProficiency}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  disabled={isSelected || savingId === role.id}
                  onClick={() => handleSelectRole(role.id, role.title)}
                  className={`w-full py-2.5 px-4 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white border border-blue-200 text-blue-700 cursor-default'
                      : 'bg-slate-900 text-white hover:bg-blue-600 disabled:opacity-60'
                  }`}
                >
                  {isSelected
                    ? 'Active Career Goal'
                    : savingId === role.id
                    ? 'Saving Goal...'
                    : `Select ${role.title}`}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
