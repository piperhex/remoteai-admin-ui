import { createRoot } from "react-dom/client";
import "antd/dist/reset.css";
import "./styles.css";
import "./pages/dashboard.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);
