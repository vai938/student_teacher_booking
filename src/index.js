import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/geist/wght.css";
import App from "./App";
import "./styles/base.css";
import "./styles/layout.css";
import "./styles/timetable.css";
import "./styles/portal.css";
import "./styles/landing.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
