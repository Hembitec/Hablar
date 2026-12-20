import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/commissioner/400.css";
import "@fontsource/commissioner/500.css";
import "./overlay.css";
import { Overlay } from "./Overlay";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Overlay />
  </StrictMode>,
);
