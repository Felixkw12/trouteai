// Streamed answer text reaches the client byte for byte: a delta that is only whitespace (the
// space between two words, the blank line between paragraphs) is kept, and a thinking tag that
// the answer itself writes stays in the answer. No network: the translators and the Kiro
// splitter are called directly. Run from the repository root:
//   DATA_DIR=$(mktemp -d) npx tsx --tsconfig tsconfig.json tests/checks/check-stream-spaces.mts
import {
  NON_ANTHROPIC_THINKING_PLACEHOLDER as PLACEHOLDER,
  stripInternalReasoningPlaceholder as strip,
} from "../../open-sse/utils/reasoningPlaceholder.ts";
import { openaiToClaudeResponse } from "../../open-sse/translator/response/openai-to-claude.ts";
import { openaiToOpenAIResponsesResponse } from "../../open-sse/translator/response/openai-responses.ts";
import { initState } from "../../open-sse/translator/index.ts";
import { FORMATS } from "../../open-sse/translator/formats.ts";
import {
  splitInlineThinking,
  flushPendingThinking,
} from "../../open-sse/executors/kiroThinking.ts";

const write = (line: string) => process.stdout.write(line + "\n");
for (const k of ["log", "info", "warn", "debug"] as const) console[k] = () => {};

let failed = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (!ok) failed++;
  write(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

// The deltas of a real answer that lost its spaces: "waves" + " " + "are", a paragraph break.
const DELTAS = ["The first three waves", " ", "are closed.", "\n\n", "Your", " ", "word first."];
const WHOLE = DELTAS.join("");

const chunk = (i: number, content: string | null, finish: string | null = null) => ({
  id: "chatcmpl-fake",
  object: "chat.completion.chunk",
  created: 1,
  model: "fake-model",
  choices: [
    {
      index: 0,
      delta: content === null ? {} : i === 0 ? { role: "assistant", content } : { content },
      finish_reason: finish,
    },
  ],
});

// 1. The placeholder stripper
check("strip: a lone space is kept", strip(" ") === " ", JSON.stringify(strip(" ")));
check("strip: a blank line is kept", strip("\n\n") === "\n\n", JSON.stringify(strip("\n\n")));
check("strip: text with spaces round it is kept", strip(" ho ") === " ho ");
check("strip: the placeholder alone goes", strip(PLACEHOLDER) === "");
check("strip: the placeholder with spaces round it goes", strip(` ${PLACEHOLDER}\n`) === "");
check("strip: text beside the placeholder stays", strip(`a${PLACEHOLDER}b`) === "ab");

// 2. OpenAI stream -> Claude Messages stream
{
  const state: Record<string, unknown> = { toolCalls: new Map() };
  const events: any[] = [];
  DELTAS.forEach((d, i) => events.push(...(openaiToClaudeResponse(chunk(i, d), state) || [])));
  events.push(...(openaiToClaudeResponse(chunk(DELTAS.length, null, "stop"), state) || []));
  events.push(...(openaiToClaudeResponse(null, state) || []));
  const text = events
    .filter((e) => e.type === "content_block_delta" && e.delta?.type === "text_delta")
    .map((e) => e.delta.text)
    .join("");
  check(
    "Claude stream: whitespace-only deltas reach the client",
    text === WHOLE,
    JSON.stringify(text)
  );
}

// 3. OpenAI stream -> Responses stream
{
  const state: any = initState(FORMATS.OPENAI_RESPONSES);
  const events: any[] = [];
  const push = (out: unknown) => {
    if (Array.isArray(out)) events.push(...out);
    else if (out) events.push(out);
  };
  DELTAS.forEach((d, i) => push(openaiToOpenAIResponsesResponse(chunk(i, d), state)));
  push(openaiToOpenAIResponsesResponse(chunk(DELTAS.length, null, "stop"), state));
  push(openaiToOpenAIResponsesResponse(null, state));
  const text = events
    .map((e) => e?.data ?? e)
    .filter((e) => e?.type === "response.output_text.delta")
    .map((e) => e.delta)
    .join("");
  check(
    "Responses stream: whitespace-only deltas reach the client",
    text === WHOLE,
    JSON.stringify(text)
  );
}

// 4. Kiro inline <thinking> splitter
const split = (frames: string[]) => {
  const state = { thinkingMode: false, pendingTag: "" };
  let content = "";
  let reasoning = "";
  const onC = (s: string) => (content += s);
  const onR = (s: string) => (reasoning += s);
  for (const f of frames) splitInlineThinking(state, f, onC, onR);
  flushPendingThinking(state, onC, onR);
  return { content, reasoning };
};
{
  const r = split(["<thinking>plan</thinking>", "Answer."]);
  check(
    "Kiro: leading reasoning block goes to reasoning",
    r.reasoning === "plan" && r.content === "Answer."
  );
}
{
  const r = split(["\n<thin", "king>pl", "an</thi", "nking>\n\nAnswer."]);
  check(
    "Kiro: tags split across frames, whitespace before the block",
    r.reasoning === "plan" && r.content === "\n\n\nAnswer.",
    JSON.stringify(r)
  );
}
{
  const tag = "<thinking>";
  const r = split(["<thinking>plan</thinking>", "Splits text by `", tag, "` and plain text."]);
  check(
    "Kiro: a tag the answer writes stays in the answer",
    r.reasoning === "plan" && r.content === "Splits text by `<thinking>` and plain text.",
    JSON.stringify(r)
  );
}
{
  const r = split(["No reasoning, the tag `<thi", "nking>` is named here."]);
  check(
    "Kiro: answer without reasoning that names the tag keeps it",
    r.reasoning === "" && r.content === "No reasoning, the tag `<thinking>` is named here.",
    JSON.stringify(r)
  );
}

write(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
