import { installReader } from "./install-reader.js";
// Keep the original team implementation in the API build. The static build uses
// no API client, analytics or device identifier in its new reading flow.
if (
  import.meta.env.VITE_STATIC_DEMO === "1" &&
  new URLSearchParams(location.search).get("legacy") !== "1"
) {
  installReader();
  import("./reader.jsx");
} else {
  import("./team-main.jsx");
}
