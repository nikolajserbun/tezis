import { createRoot } from "react-dom/client";
import App from "./App";
import { ToastProvider } from "./components/ToastHost";
import "./admin.css";

const container = document.getElementById("root");
if (!container) throw new Error("Не найден контейнер #root");

createRoot(container).render(
  <ToastProvider>
    <App />
  </ToastProvider>,
);
