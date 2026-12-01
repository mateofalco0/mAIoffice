import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AccountApi } from "./transport/account-api";
import { Root } from "./ui/root";
import "./styles.css";

const serverUrl: string | undefined = import.meta.env.VITE_SERVER_URL;
const root = document.getElementById("root");
if (serverUrl === undefined) throw new Error("VITE_SERVER_URL must point at the Office server");
if (root === null) throw new Error("index.html has no #root element");

// Created once, so the page keeps the same service for as long as it is open.
const gateway = new AccountApi(serverUrl);

createRoot(root).render(
  <StrictMode>
    <Root serverUrl={serverUrl} gateway={gateway} />
  </StrictMode>,
);
