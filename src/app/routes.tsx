import type { RouteObject } from "react-router";
import { ForgotPasswordPage, InvitationPage, ResetPasswordPage } from "../auth/EmailLinks";
import { RequireSession } from "../auth/Gate";
import { SetupMfaPage } from "../auth/SetupMfa";
import { SignInPage } from "../auth/SignIn";
import { ErrorPage, NotFoundPage, SectionPage } from "../pages";
import { AccountPage } from "../pages/Account";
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
          ...nav.flatMap((group) =>
            group.items.map((item) => ({ path: item.path, element: <SectionPage /> })),
          ),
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
