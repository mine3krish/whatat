import { render } from "@opentui/solid";
import { App } from "./app/App.tsx";

render(
  () => <App />,
  {
    exitOnCtrlC: true,
    title: "whatat — WhatsApp for your terminal",
  },
);
