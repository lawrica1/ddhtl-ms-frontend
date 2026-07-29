import {
  RouterProvider,
  createBrowserRouter,
  createRoutesFromElements,
  Route,
  Navigate,
} from 'react-router-dom';
import ProtectedRoute from './components/common/ProtectedRoute';
import PageLoader from './components/common/PageLoader';
import Layout from './components/layout/Layout';
import PWAPrompts from './components/pwa/PWAPrompts';
import { useAuthContext } from './context/AuthContext';

import LoginPage from './pages/auth/LoginPage';
import SignupPage from './pages/auth/SignupPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import LandTitleListPage from './pages/landTitles/LandTitleListPage';
import LandTitleFormPage from './pages/landTitles/LandTitleFormPage';
import LandTitleDetailPage from './pages/landTitles/LandTitleDetailPage';
import LandTitleTemplatePage from './pages/landTitles/LandTitleTemplatePage';
import OwnershipTransferPage from './pages/landTitles/OwnershipTransferPage';
import CertificateOfOwnershipPage from './pages/landTitles/CertificateOfOwnershipPage';
import CadastralSurveyReportPage from './pages/landTitles/CadastralSurveyReportPage';
import WorkflowTasksPage from './pages/workflowTasks/WorkflowTasksPage';
import HTRUploadPage from './pages/htr/HTRUploadPage';
import AuditLogPage from './pages/audit/AuditLogPage';
import UserManagementPage from './pages/users/UserManagementPage';
import SettingsPage from './pages/settings/SettingsPage';
import NotificationsPage from './pages/notifications/NotificationsPage';
import ReportsPage from './pages/reports/ReportsPage';
import SubmissionBookPage from './pages/submissionBook/SubmissionBookPage';
import CourtFreezePage from './pages/courtFreeze/CourtFreezePage';

const router = createBrowserRouter(
  createRoutesFromElements(
    <>
      {/* Public */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      {/* Protected — all roles */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />

        {/* Land Titles */}
        <Route
          path="land-titles"
          element={
            <ProtectedRoute institutions={['land_tenure']}>
              <LandTitleListPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="land-titles/new"
          element={
            <ProtectedRoute roles={['admin', 'verifier']} institutions={['land_tenure']}>
              <LandTitleTemplatePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="land-titles/template"
          element={
            <ProtectedRoute roles={['admin', 'verifier']} institutions={['land_tenure']}>
              <LandTitleTemplatePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="land-titles/:id/template"
          element={
            <ProtectedRoute roles={['admin', 'verifier']} institutions={['land_tenure']}>
              <LandTitleTemplatePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="land-titles/:id"
          element={
            <ProtectedRoute institutions={['land_tenure']}>
              <LandTitleDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="land-titles/:id/edit"
          element={
            <ProtectedRoute roles={['admin', 'verifier']} institutions={['land_tenure']}>
              <LandTitleFormPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="land-titles/:id/transfer"
          element={
            <ProtectedRoute roles={['admin', 'verifier']} institutions={['land_tenure']}>
              <OwnershipTransferPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="land-titles/certificate"
          element={
            <ProtectedRoute roles={['admin', 'verifier']} institutions={['land_tenure']}>
              <CertificateOfOwnershipPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="land-titles/:id/certificate"
          element={
            <ProtectedRoute roles={['admin', 'verifier']} institutions={['land_tenure']}>
              <CertificateOfOwnershipPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="land-titles/:id/survey-report"
          element={
            <ProtectedRoute roles={['admin', 'verifier']} institutions={['land_tenure']}>
              <CadastralSurveyReportPage />
            </ProtectedRoute>
          }
        />

        {/* Survey Tasks (Doc 2) — clerk/admin only, archivist has no actions here */}
        <Route
          path="survey-tasks"
          element={
            <ProtectedRoute roles={['admin', 'verifier']} institutions={['land_tenure']}>
              <WorkflowTasksPage />
            </ProtectedRoute>
          }
        />

        {/* HTR */}
        <Route
          path="htr/upload"
          element={
            <ProtectedRoute roles={['admin', 'field_agent']}>
              <HTRUploadPage />
            </ProtectedRoute>
          }
        />
        {/* Admin only */}
        <Route
          path="audit"
          element={
            <ProtectedRoute roles={['admin']}>
              <AuditLogPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="users"
          element={
            <ProtectedRoute roles={['admin']}>
              <UserManagementPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="reports"
          element={
            <ProtectedRoute roles={['admin']}>
              <ReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="court-freeze"
          element={
            <ProtectedRoute roles={['admin']} institutions={['land_tenure']}>
              <CourtFreezePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="submission-book"
          element={
            <ProtectedRoute roles={['admin', 'verifier', 'field_agent']} institutions={['land_tenure']}>
              <SubmissionBookPage />
            </ProtectedRoute>
          }
        />
        {/* Available to all authenticated users */}
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </>
  ),
  {
    future: {
      v7_relativeSplatPath: true,
    },
  }
);

export default function App() {
  const { initializing } = useAuthContext();

  if (initializing) {
    return <PageLoader message="Initializing..." />;
  }

  return (
    <>
      <PWAPrompts />
      <RouterProvider
        router={router}
        fallbackElement={<PageLoader message="Loading..." />}
        future={{ v7_startTransition: true }}
      />
    </>
  );
}
