import { createRoot } from "react-dom/client";
import "@fontsource-variable/geist/index.css";
import "@fontsource-variable/geist-mono/index.css";
import "@fontsource/silkscreen/latin-700.css";
import "./index.css";
import App from "./App";
import { startSync } from "./store";

startSync();
createRoot(document.getElementById("root")!).render(<App />);
