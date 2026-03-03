/**
 * Application Entry Point
 *
 * Mounts the React app inside StrictMode for development warnings.
 * Global styles are imported here so they apply to every route.
 */

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
