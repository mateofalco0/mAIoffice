import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./ui/app";

const serverUrl: string | undefined = import.meta.env.VITE_SERVER_URL;
const root = document.getElementById("root");
if (serverUrl === undefined) throw new Error("VITE_SERVER_URL must point at the Office server");
if (root === null) throw new Error("index.html has no #root element");

const pairingCode = new URLSearchParams(window.location.search).get("code");

createRoot(root).render(
  <StrictMode>
    <App serverUrl={serverUrl} pairingCode={pairingCode} />
  </StrictMode>,
);
