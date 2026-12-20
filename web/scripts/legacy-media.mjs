// Match the original Pages deployment. The old walkthrough belongs to the team version.
import { mkdirSync, copyFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const root = "../docs/portfolio";
const stem = "gyeotnun-screen-walkthrough";
mkdirSync("dist/media", { recursive: true });
for (const file of [stem + ".mp4", "walkthrough-poster.jpg"])
  copyFileSync(root + "/" + file, "dist/media/" + file);
execFileSync("python3", [
  root + "/scripts/srt_to_vtt.py",
  root + "/" + stem + ".srt",
  "dist/media/" + stem + ".vtt",
]);

writeFileSync("dist/.nojekyll", "");
