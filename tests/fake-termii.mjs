// Stands in for Termii, so no test can send a real message. GET returns what it was asked to send.
import { createServer } from "node:http";

/** @param {(body: any, path?: string) => { status?: number, message?: string, hangUp?: boolean }} reply */
export function fakeTermii(reply = () => ({})) {
  const got = [];
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (d) => (raw += d));
    req.on("end", () => {
      if (req.method === "GET") return res.end(JSON.stringify(got));
      const body = JSON.parse(raw);
      const r = reply(body, req.url);
      if (r.hangUp) return req.socket.destroy();
      if (!r.status) got.push({ path: req.url, ...body });
      res.writeHead(r.status ?? 200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(r.status ? { message: r.message } : { code: "ok", message: "Successfully Sent", message_id: "1" }));
    });
  });
  return { server, got };
}

if (process.argv[2]) fakeTermii().server.listen(Number(process.argv[2]), "127.0.0.1");
