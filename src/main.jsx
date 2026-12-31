import { createRoot } from "react-dom/client";
import "@fontsource-variable/cabin/wdth.css";
import "@fontsource/kalam/latin-300.css";
import "@fontsource/kalam/latin-400.css";
import "@fontsource/kalam/latin-700.css";
import "@fontsource/jersey-15/latin-400.css";
import "@fontsource/bangers/latin-400.css";
import "@fontsource/comic-neue/latin-400.css";
import "@fontsource/comic-neue/latin-700.css";
import "@fontsource/chango/latin-400.css";
import "@fontsource-variable/grandstander/wght.css";
import "@fontsource-variable/doto/rond.css";
import "@fontsource-variable/familjen-grotesk/wght.css";
import "@fontsource/modak/latin-400.css";
import "@fontsource-variable/baloo-2/wght.css";
import { getSettings, load, setSettings } from "./store.js";
import { useLook } from "./looks/index.js";
import "./install.js";
import App from "./App.jsx";
import { refresh } from "./reminders.jsx";
import { keepUpdated } from "./update.js";
load().then(() => {
  // A shared style link, such as /comic, switches to that style once. The address then goes back to normal.
  const want = document.querySelector('meta[name="look"]')?.content;
  if (want) { setSettings({ style: want }); history.replaceState(null, "", `./${location.hash}`); }
  useLook(getSettings().style, getSettings().theme);
  createRoot(document.getElementById("root")).render(<App />);
  refresh();
});
if (location.protocol.startsWith("http") && import.meta.env.PROD && import.meta.env.MODE !== "single") {
  navigator.serviceWorker?.register("./sw.js").catch(() => {});
  keepUpdated();
}
