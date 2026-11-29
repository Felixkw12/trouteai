// The prompt-cache figures a client gets must be true: where the upstream reports its cache
// (in any of the shapes it may use) the client gets those numbers, and where the upstream
// reports nothing the figures are `null` (the Messages API's own "not known"), never a 0 that
// reads as a fact. In-process, no server, no network. Run from the repository root:
//   DATA_DIR=$(mktemp -d) npx tsx --tsconfig tsconfig.json tests/checks/check-cache-truth.mts
import { FORMATS } from "../../open-sse/translator/formats.ts";
import {
  initState,
  initTranslators,
  translateResponse,
} from "../../open-sse/translator/index.ts";
import { translateNonStreamingResponse } from "../../open-sse/handlers/responseTranslator.ts";
import {
  cacheFiguresReported,
  CACHE_HEADER,
  cacheHeaderValue,
} from "../../open-sse/utils/cacheReport.ts";

const write = (line: string) => process.stdout.write(line + "\n");
for (const k of ["log", "info", "warn", "debug", "error"] as const) console[k] = () => {};

let failed = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (!ok) failed++;
  write(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

initTranslators();

// The usage shapes an upstream may report, with what it means.
const SHAPES: Array<{ name: string; usage: Record<string, unknown>; read: number | null; write: number | null }> = [
  {
    name: "OpenAI cached_tokens in prompt_tokens_details",
    usage: { prompt_tokens: 100, completion_tokens: 5, prompt_tokens_details: { cached_tokens: 60 } },
    read: 60,
    write: 0,
  },
  {
    name: "OpenAI cached_tokens and cache_creation_tokens",
    usage: { prompt_tokens: 100, completion_tokens: 5, prompt_tokens_details: { cached_tokens: 50, cache_creation_tokens: 30 } },
    read: 50,
    write: 30,
  },
  {
    name: "top-level Anthropic fields (a Kiro-style usage)",
    usage: { prompt_tokens: 100, completion_tokens: 5, cache_read_input_tokens: 60, cache_creation_input_tokens: 10 },
    read: 60,
    write: 10,
  },
  {
    name: "DeepSeek prompt_cache_hit_tokens",
    usage: { prompt_tokens: 100, completion_tokens: 5, prompt_cache_hit_tokens: 40 },
    read: 40,
    write: 0,
  },
  {
    name: "a real zero (cached_tokens 0 is reported)",
    usage: { prompt_tokens: 100, completion_tokens: 5, prompt_tokens_details: { cached_tokens: 0 } },
    read: 0,
    write: 0,
  },
  {
    name: "nothing about the cache",
    usage: { prompt_tokens: 100, completion_tokens: 5 },
    read: null,
    write: null,
  },
];

function streamUsage(usage: Record<string, unknown>) {
  const state: any = initState(FORMATS.CLAUDE);
  const chunk = (o: object) => ({ id: "chatcmpl-abcdefgh1", object: "chat.completion.chunk", created: 1, model: "m", ...o });
  const events: any[] = [];
  const feed = (c: unknown) => {
    for (const e of translateResponse(FORMATS.OPENAI, FORMATS.CLAUDE, c, state) as any[]) events.push(e);
  };
  feed(chunk({ choices: [{ index: 0, delta: { role: "assistant", content: "OK" }, finish_reason: null }] }));
  feed(chunk({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }], usage }));
  feed(null);
  const start = events.find((e) => e.type === "message_start")?.message?.usage;
  const delta = events.find((e) => e.type === "message_delta")?.usage;
  return { start, delta };
}

function plainUsage(usage: Record<string, unknown>) {
  const body = {
    id: "chatcmpl-abcdefgh1",
    object: "chat.completion",
    created: 1,
    model: "m",
    choices: [{ index: 0, message: { role: "assistant", content: "OK" }, finish_reason: "stop" }],
    usage,
  };
  return (translateNonStreamingResponse(body, FORMATS.OPENAI, FORMATS.CLAUDE) as any).usage;
}

const same = (a: unknown, b: unknown) => a === b;
for (const s of SHAPES) {
  const { start, delta } = streamUsage(s.usage);
  check(
    `stream / ${s.name}: the final usage says read ${s.read}, written ${s.write}`,
    same(delta?.cache_read_input_tokens, s.read) && same(delta?.cache_creation_input_tokens, s.write),
    JSON.stringify(delta)
  );
  // The first event is sent before anything is known: it must not claim 0.
  check(
    `stream / ${s.name}: the first event does not claim a 0`,
    start && start.cache_read_input_tokens == null && start.cache_creation_input_tokens == null,
    JSON.stringify(start)
  );
  const plain = plainUsage(s.usage);
  check(
    `plain / ${s.name}: usage says read ${s.read}, written ${s.write}`,
    same(plain?.cache_read_input_tokens, s.read) && same(plain?.cache_creation_input_tokens, s.write),
    JSON.stringify(plain)
  );
  check(
    `plain / ${s.name}: input_tokens leaves out what was cached`,
    plain?.input_tokens === 100 - (s.read ?? 0) - (s.write ?? 0),
    String(plain?.input_tokens)
  );
}

// ---- the header ------------------------------------------------------------------------------
check("the header has one plain name", CACHE_HEADER === "x-trouteai-prompt-cache", CACHE_HEADER);
for (const s of SHAPES) {
  const want = s.read === null ? "not-reported" : "reported";
  check(`${s.name}: reported or not`, cacheFiguresReported(s.usage) === (s.read !== null));
  check(`${s.name}: header value ${want}`, cacheHeaderValue(s.usage) === want, String(cacheHeaderValue(s.usage)));
}
check("a stream says the answer is at its end", cacheHeaderValue(undefined, true) === "at-end");
check("no usage at all is not reported", cacheHeaderValue(null) === "not-reported");

write(failed ? `\n${failed} FAILED` : "\nall passed");
process.exit(failed ? 1 : 0);
