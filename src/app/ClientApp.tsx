"use client";

import dynamic from "next/dynamic";

// The client UI reads browser storage while rendering, so it runs in the browser only.
const App = dynamic(() => import("./App").then((module) => module.App), {
  ssr: false,
});

export function ClientApp() {
  return <App />;
}
