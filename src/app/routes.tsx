import type { RouteObject } from "react-router";
import { AuditPage } from "../admin/Audit";
import { PersonPage } from "../admin/Person";
import { RolePage, RolesPage } from "../admin/Roles";
import { UsersPage } from "../admin/Users";
import { InboxPage } from "../approvals/Inbox";
import { RequestPage } from "../approvals/Request";
import { ForgotPasswordPage, InvitationPage, ResetPasswordPage } from "../auth/EmailLinks";
import { RequireSession } from "../auth/Gate";
import { SetupMfaPage } from "../auth/SetupMfa";
import { SignInPage } from "../auth/SignIn";
import { BuilderPage } from "../forms/Builder";
import { FillPage } from "../forms/Fill";
import { AnswersPage, FormsPage } from "../forms/Forms";
import { ErrorPage, NotFoundPage, SectionPage } from "../pages";
import { AccountPage } from "../pages/Account";
import { DesignerPage } from "../pipelines/Designer";
import { PipelinesPage } from "../pipelines/Pipelines";
import { Layout } from "./Layout";
import { nav } from "./nav";

export const routes: RouteObject[] = [
  {
    path: "/",
    element: (
      <RequireSession>
        <Layout />
      </RequireSession>
    ),
    errorElement: <ErrorPage />,
    children: [
      {
        // A crash inside a page keeps the menu usable.
        errorElement: <ErrorPage />,
        children: [
          // Sections not built yet.
          ...nav
            .flatMap((group) => [...group.items])
            .filter((item) => !("needs" in item) && !("built" in item))
            .map((item) => ({ path: item.path, element: <SectionPage /> })),
          { path: "/approvals", element: <InboxPage /> },
          { path: "/approvals/:id", element: <RequestPage /> },
          { path: "/forms", element: <FormsPage /> },
          { path: "/forms/new", element: <BuilderPage /> },
          { path: "/forms/:id", element: <FillPage /> },
          { path: "/forms/:id/edit", element: <BuilderPage /> },
          { path: "/forms/:id/answers", element: <AnswersPage /> },
          { path: "/pipelines", element: <PipelinesPage /> },
          { path: "/pipelines/:id", element: <DesignerPage /> },
          { path: "/users", element: <UsersPage /> },
          { path: "/users/:id", element: <PersonPage /> },
          { path: "/roles", element: <RolesPage /> },
          { path: "/roles/:id", element: <RolePage /> },
          { path: "/audit", element: <AuditPage /> },
          { path: "/account", element: <AccountPage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
  { path: "/sign-in", element: <SignInPage />, errorElement: <ErrorPage /> },
  { path: "/forgot-password", element: <ForgotPasswordPage />, errorElement: <ErrorPage /> },
  // The paths the emails link to.
  { path: "/reset-password", element: <ResetPasswordPage />, errorElement: <ErrorPage /> },
  { path: "/invitation", element: <InvitationPage />, errorElement: <ErrorPage /> },
  {
    path: "/setup-mfa",
    element: (
      <RequireSession setup>
        <SetupMfaPage />
      </RequireSession>
    ),
    errorElement: <ErrorPage />,
  },
];
