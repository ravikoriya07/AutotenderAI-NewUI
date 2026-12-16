"use client";

import dynamic from "next/dynamic";
import { AppLoading } from "@/shared/PageLoading";

// The client UI reads browser storage while rendering, so it runs in the browser only.
// The spinner stays while its code loads, so the page is never blank.
const App = dynamic(() => import("./App").then((module) => module.App), {
  ssr: false,
  loading: () => <AppLoading label="Loading AutoTender" />,
});

export function ClientApp() {
  return <App />;
}
