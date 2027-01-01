import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { StudentDashboard } from './pages/student/StudentDashboard';
import { CareerGoalPage } from './pages/student/CareerGoalPage';
import { AssessmentsPage } from './pages/student/AssessmentsPage';
import { SkillGapPage } from './pages/student/SkillGapPage';
import { RoadmapPage } from './pages/student/RoadmapPage';
import { ProgressPage } from './pages/student/ProgressPage';
import { ResourcesPage } from './pages/student/ResourcesPage';
import { AssistantPage } from './pages/student/AssistantPage';
import { ProfilePage } from './pages/student/ProfilePage';
import { MockInterviewPage } from './pages/student/MockInterviewPage';
import {
  AdminAnalyticsPage,
  AdminCareerRolesPage,
  AdminQuestionsPage,
  AdminResourcesPage,
  AdminSkillsPage,
  AdminStudentsPage,
} from './pages/admin/AdminPages';

function ProtectedStudent({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return <Navigate to="/auth" replace />;
  return <>{children}</>;
}

function ProtectedAdmin({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  if (!user) return <Navigate to="/auth?mode=admin" replace />;
  if (user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />

          {/* Student Dashboard Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedStudent>
                <DashboardLayout mode="student" />
              </ProtectedStudent>
            }
          >
            <Route index element={<StudentDashboard />} />
            <Route path="career-goal" element={<CareerGoalPage />} />
            <Route path="assessments" element={<AssessmentsPage />} />
            <Route path="skill-gap" element={<SkillGapPage />} />
            <Route path="roadmap" element={<RoadmapPage />} />
            <Route path="mock-interview" element={<MockInterviewPage />} />
            <Route path="progress" element={<ProgressPage />} />
            <Route path="resources" element={<ResourcesPage />} />
            <Route path="assistant" element={<AssistantPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          {/* Admin Console Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedAdmin>
                <DashboardLayout mode="admin" />
              </ProtectedAdmin>
            }
          >
            <Route index element={<AdminAnalyticsPage />} />
            <Route path="students" element={<AdminStudentsPage />} />
            <Route path="career-roles" element={<AdminCareerRolesPage />} />
            <Route path="skills" element={<AdminSkillsPage />} />
            <Route path="questions" element={<AdminQuestionsPage />} />
            <Route path="resources" element={<AdminResourcesPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
