import type { RouteObject } from "react-router";
import { ErrorPage, NotFoundPage, SectionPage } from "../pages";
import { Layout } from "./Layout";
import { nav } from "./nav";

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Layout />,
    errorElement: <ErrorPage />,
    children: [
      {
        // A crash inside a page keeps the menu usable.
        errorElement: <ErrorPage />,
        children: [
          ...nav.flatMap((group) =>
            group.items.map((item) => ({ path: item.path, element: <SectionPage /> })),
          ),
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
