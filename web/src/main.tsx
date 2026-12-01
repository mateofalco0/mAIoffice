import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AccountApi } from "./transport/account-api";
import { serverAddress } from "./transport/server-address";
import { Root } from "./ui/root";
import "./styles.css";

const serverUrl = serverAddress(import.meta.env.VITE_SERVER_URL, window.location);
const root = document.getElementById("root");
if (root === null) throw new Error("index.html has no #root element");

// Created once, so the page keeps the same service for as long as it is open.
const gateway = new AccountApi(serverUrl);

createRoot(root).render(
  <StrictMode>
    <Root serverUrl={serverUrl} gateway={gateway} />
  </StrictMode>,
);
