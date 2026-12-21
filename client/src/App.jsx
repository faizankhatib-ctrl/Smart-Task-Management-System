import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { wakeUpServer } from './services/api';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import { ProtectedRoute, Spinner } from './components/common';
import AppLayout from './components/layout/AppLayout';
import LandingPage from './pages/LandingPage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import DashboardPage from './pages/DashboardPage';
import MyTasksPage from './pages/MyTasksPage';
import AddTaskPage from './pages/AddTaskPage';

const ProjectsPage = lazy(() => import('./pages/ProjectsPage'));
const ProjectDetailPage = lazy(() => import('./pages/ProjectDetailPage'));
const TeamPage = lazy(() => import('./pages/TeamPage'));
const VerifyEmailPage = lazy(() => import('./pages/VerifyEmailPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const TimesheetsPage = lazy(() => import('./pages/TimesheetsPage'));
const AIAssistantPage = lazy(() => import('./pages/AIAssistantPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));

function App() {
  useEffect(() => {
    wakeUpServer();
  }, []);

  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <BrowserRouter>
              <Suspense
                fallback={
                  <Spinner fullScreen label="Loading TaskFlow workspace..." />
                }
              >
                <Routes>
                  {/* Public Pages */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route
                    path="/forgot-password"
                    element={<ForgotPasswordPage />}
                  />

                  {/* Protected Application Workspace */}
                  <Route element={<ProtectedRoute />}>
                    <Route element={<AppLayout />}>
                      <Route path="/dashboard" element={<DashboardPage />} />
                      <Route path="/projects" element={<ProjectsPage />} />
                      <Route
                        path="/projects/:id"
                        element={<ProjectDetailPage />}
                      />
                      <Route path="/team" element={<TeamPage />} />
                      <Route
                        path="/verify-email"
                        element={<VerifyEmailPage />}
                      />
                      <Route path="/tasks" element={<MyTasksPage />} />
                      <Route path="/add-task" element={<AddTaskPage />} />
                      <Route path="/tasks/new" element={<AddTaskPage />} />
                      <Route path="/calendar" element={<CalendarPage />} />
                      <Route path="/analytics" element={<AnalyticsPage />} />
                      <Route path="/timesheets" element={<TimesheetsPage />} />
                      <Route
                        path="/ai-assistant"
                        element={<AIAssistantPage />}
                      />
                      <Route path="/profile" element={<ProfilePage />} />
                    </Route>
                  </Route>

                  {/* Fallback */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
