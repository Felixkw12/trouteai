// A stand-in Anthropic-compatible upstream that answers at once (no delay), plain or streamed,
// for speed-e2e.mjs: it measures what the gateway adds, so the upstream adds nothing.
// Usage: node mock-speed.mjs <port>
import http from "node:http";

const port = Number(process.argv[2] || 20993);
const ev = (type, data) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;

http
  .createServer((req, res) => {
    if (req.url.endsWith("/models")) {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ data: [{ id: "claude-opus-mock", type: "model" }] }));
    }
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      let body = {};
      try {
        body = JSON.parse(raw || "{}");
      } catch {}
      const model = String(body.model || "claude-opus-mock");
      const text = "Hello";
      if (!body.stream) {
        res.writeHead(200, { "content-type": "application/json" });
        return res.end(
          JSON.stringify({
            id: "msg_speed",
            type: "message",
            role: "assistant",
            model,
            content: [{ type: "text", text }],
            stop_reason: "end_turn",
            usage: { input_tokens: 5, output_tokens: 1 },
          })
        );
      }
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write(
        ev("message_start", {
          message: {
            id: "msg_speed",
            type: "message",
            role: "assistant",
            model,
            content: [],
            stop_reason: null,
            usage: { input_tokens: 5, output_tokens: 0 },
          },
        })
      );
      res.write(ev("content_block_start", { index: 0, content_block: { type: "text", text: "" } }));
      res.write(ev("content_block_delta", { index: 0, delta: { type: "text_delta", text } }));
      res.write(ev("content_block_stop", { index: 0 }));
      res.write(
        ev("message_delta", { delta: { stop_reason: "end_turn" }, usage: { output_tokens: 1 } })
      );
      res.end(ev("message_stop", {}));
    });
  })
  .listen(port, "127.0.0.1", () => console.log(`mock speed on ${port}`));
