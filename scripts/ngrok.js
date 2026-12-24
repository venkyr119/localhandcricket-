const path = require("path");
const { spawn } = require("child_process");
const { loadEnvFile } = require("../server");

loadEnvFile(path.join(__dirname, "..", ".env"));

const port = String(Number(process.env.PORT) || 3000);
const domain = (process.env.NGROK_DOMAIN || "").trim();

const args = ["http"];
if (domain) {
  args.push(`--domain=${domain}`);
}
args.push(port);

console.log(`Starting ngrok tunnel -> http://localhost:${port}${domain ? ` (${domain})` : ""}`);

const child = spawn("ngrok", args, {
  stdio: "inherit",
});

child.on("error", (err) => {
  if (err.code === "ENOENT") {
    console.error("ngrok is not installed or not on PATH.");
    console.error("Install it with: winget install --id Ngrok.Ngrok -e");
    console.error("Then add your authtoken: ngrok config add-authtoken <YOUR_AUTHTOKEN>");
  } else {
    console.error("Failed to start ngrok:", err.message);
  }
  process.exit(1);
});

child.on("exit", (code) => {
  process.exit(code || 0);
});
