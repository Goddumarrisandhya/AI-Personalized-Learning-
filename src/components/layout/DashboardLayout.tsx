import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Briefcase,
  ClipboardCheck,
  Compass,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Shield,
  TrendingUp,
  UserCircle,
  Users,
  X,
  Database,
  HelpCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ResilientImage } from '../ui/Common';

const studentLinks = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/career-goal', label: 'Career Goal', icon: Briefcase },
  { to: '/dashboard/assessments', label: 'Assessments', icon: ClipboardCheck },
  { to: '/dashboard/skill-gap', label: 'Skill Gap Analysis', icon: BarChart3 },
  { to: '/dashboard/roadmap', label: 'Learning Roadmap', icon: Compass },
  { to: '/dashboard/mock-interview', label: 'Mock Interview', icon: Mic },
  { to: '/dashboard/progress', label: 'Progress Tracker', icon: TrendingUp },
  { to: '/dashboard/resources', label: 'Resources', icon: BookOpen },
  { to: '/dashboard/assistant', label: 'AI Assistant', icon: MessageSquare },
  { to: '/dashboard/profile', label: 'Profile & Skills', icon: UserCircle },
];

const adminLinks = [
  { to: '/admin', label: 'Analytics', icon: BarChart3, end: true },
  { to: '/admin/students', label: 'Students', icon: Users },
  { to: '/admin/career-roles', label: 'Career Roles', icon: Briefcase },
  { to: '/admin/skills', label: 'Skills Catalog', icon: FolderKanban },
  { to: '/admin/questions', label: 'Question Bank', icon: HelpCircle },
  { to: '/admin/resources', label: 'Resources Library', icon: Database },
];

export function DashboardLayout({ mode = 'student' }: { mode?: 'student' | 'admin' }) {
  const { user, logout, systemStatus } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const links = mode === 'admin' ? adminLinks : studentLinks;

  const activeLink = links.find((l) =>
    l.end ? location.pathname === l.to : location.pathname.startsWith(l.to)
  );

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-50 border-r border-slate-200">
      <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200 shrink-0">
        <Link
          to={mode === 'admin' ? '/admin' : '/dashboard'}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap"
        >
          Sandhya
        </Link>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
        <div className="px-3 pb-2 text-xs font-medium text-slate-500">
          {mode === 'admin' ? 'Administration' : 'Student Workspace'}
        </div>
        {links.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-200/60 hover:text-slate-900'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}

        {user?.role === 'admin' && mode === 'student' && (
          <NavLink
            to="/admin"
            onClick={() => setDrawerOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 mt-4 rounded-lg text-sm font-medium text-purple-700 hover:bg-purple-50 transition-colors"
          >
            <Shield className="w-4 h-4 shrink-0" />
            <span>Admin Console</span>
          </NavLink>
        )}
      </nav>

      <div className="p-4 border-t border-slate-200 shrink-0">
        <div className="flex items-center gap-3 mb-3">
          {user?.avatarUrl ? (
            <ResilientImage
              src={user.avatarUrl}
              alt={user?.fullName || 'Account avatar'}
              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : mode === 'admin' ? (
            <ResilientImage
              src="/src/assets/images/avatar_admin_director_1798650726532.jpg"
              alt={user?.fullName || 'Account avatar'}
              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div
              className="w-9 h-9 rounded-full bg-blue-50 text-blue-700 border border-blue-100 flex items-center justify-center text-sm font-semibold shrink-0"
              aria-hidden="true"
            >
              {(user?.fullName || 'S').trim().charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 truncate">{user?.fullName}</p>
            <p className="text-xs text-slate-500 truncate capitalize">{user?.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-white text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block print:hidden w-64 shrink-0 sticky top-0 h-screen">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="print:hidden sticky top-0 z-30 h-16 px-4 sm:px-8 bg-white/95 backdrop-blur border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-500 min-w-0 truncate">
              <span className="whitespace-nowrap hidden sm:inline">
                {mode === 'admin' ? 'Admin Panel' : 'Workspace'}
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <span className="font-semibold text-slate-900 truncate">
                {activeLink?.label || 'Overview'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {systemStatus && systemStatus.databaseMode === 'demo' && (
              <span className="hidden md:inline text-xs text-slate-500 whitespace-nowrap">
                Demo Storage · {systemStatus.aiConfigured ? 'AI Live' : 'Rule-Based Fallback'}
              </span>
            )}
            {mode === 'student' && (
              <Link
                to="/dashboard/roadmap"
                className="px-3.5 py-2 text-xs font-medium text-white bg-purple-700 hover:bg-purple-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                My Roadmap
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-8 print:max-w-none print:px-0 print:py-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
