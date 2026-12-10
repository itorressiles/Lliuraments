import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { callModel } from "./llm.js";
import { TOOLS } from "./tools.js";

// Resolve settings.env relative to this file, not the current working directory.
const settingsPath = join(dirname(fileURLToPath(import.meta.url)), "..", "settings.env");

/**
 * Loads key=value pairs from settings.env into process.env.
 * Empty lines and lines starting with "#" are ignored, and surrounding
 * quotes are stripped from values.
 */
function loadEnvSettings() {
  const content = readFileSync(settingsPath, "utf8");
  for (const rawLine of content.split("\n")) {
    const line = rawLine.trim();
    if (line === "" || line.startsWith("#")) continue;
    const separatorIndex = line.indexOf("=");
    if (separatorIndex === -1) continue;
    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadEnvSettings();

console.log("Lliuraments CLI");

const SYSTEM_MESSAGE = {
  role: "system",
  content:
    "You are an assistant for a teacher using a command-line tool about assignment deliveries. " +
    "The user may write in Catalan, Spanish, or English. Always answer in the same language as the user. " +
    "You cannot access the data directly. You can only request the available functions. " +
    "Use function calling when you need information about students, their deliveries or their pending assignments. " +
    "Never invent data.",
};

// Take the user question from the command line arguments.
const userMessage = process.argv.slice(2).join(" ");
if (userMessage.trim() === "") {
  console.log('Usage: npm start -- "question"');
  process.exit(0);
}

console.log("USER MESSAGE");
console.log(userMessage);

const messages = [
  SYSTEM_MESSAGE,
  { role: "user", content: userMessage },
];

// Function calling loop: call the model, run any tool calls, send the results
// back, and repeat until the model returns a final text answer.
const MAX_MODEL_CALLS = 5;
let modelCalls = 0;

while (true) {
  if (modelCalls >= MAX_MODEL_CALLS) {
    console.log(`ERROR: reached the maximum of ${MAX_MODEL_CALLS} model calls without a final answer.`);
    break;
  }
  modelCalls += 1;

  const message = await callModel(messages);

  if (message.tool_calls) {
    // Add the assistant message once, exactly as it arrived.
    messages.push(message);

    for (const toolCall of message.tool_calls) {
      const name = toolCall.function.name;
      const rawArguments = toolCall.function.arguments;

      console.log("TOOL CALL DETECTED");
      console.log(name);
      console.log(rawArguments);

      let result;
      let args;
      try {
        args = JSON.parse(rawArguments);
      } catch {
        result = { error: "invalid JSON arguments" };
      }

      if (result === undefined) {
        if (!(name in TOOLS)) {
          result = { error: "unknown function" };
        } else {
          result = TOOLS[name](args);
        }
      }

      console.log("FUNCTION EXECUTED");
      console.log(JSON.stringify(result, null, 2));

      // Send the tool result back to the model.
      messages.push({
        role: "tool",
        tool_call_id: toolCall.id,
        content: JSON.stringify(result),
      });

      console.log("TOOL RESULT SENT BACK TO MODEL");
      console.log(JSON.stringify(result, null, 2));
    }

    // Loop back to call the model again with the tool results.
    continue;
  }

  // No tool calls: this is the final answer, unless it has no text either.
  if (message.content) {
    console.log("FINAL MODEL RESPONSE");
    console.log(message.content);
    break;
  }

  console.log(
    "EMPTY MODEL RESPONSE: no text and no tool calls. If FINISH REASON is length, raise MAX_TOKENS."
  );
  break;
}