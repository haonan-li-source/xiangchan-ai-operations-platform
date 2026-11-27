import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { generateEnhancedOpsPackage } from "./src/ai-workflow.js";
import { loadApiConfig } from "./src/api-config.js";
import { parseIntakeWithAi } from "./src/intake-ai-parser.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiConfig = await loadApiConfig();
const PORT = Number(apiConfig.PORT || 4173);
const HOST = apiConfig.HOST || "127.0.0.1";
const MAX_BODY_BYTES = 512 * 1024;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon"
};

function sendJson(res, statusCode, body) {
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(`${JSON.stringify(body)}\n`);
}

async function readJsonBody(req) {
  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) {
      throw new Error("请求体过大。");
    }
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

async function serveStatic(req, res, pathname) {
  const requestPath = pathname === "/" ? "/index.html" : pathname;
  const decodedPath = decodeURIComponent(requestPath);
  const filePath = path.normalize(path.join(__dirname, decodedPath));

  if (!filePath.startsWith(__dirname)) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) {
      sendJson(res, 404, { error: "Not Found" });
      return;
    }

    const content = await readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Cache-Control": "no-cache"
    });
    res.end(content);
  } catch {
    sendJson(res, 404, { error: "Not Found" });
  }
}

async function handleGenerate(req, res) {
  let form;
  try {
    form = await readJsonBody(req);
  } catch (error) {
    sendJson(res, 400, { error: error.message || "请求 JSON 无效。" });
    return;
  }

  res.writeHead(200, {
    "Content-Type": "application/x-ndjson; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive"
  });

  try {
    await generateEnhancedOpsPackage(form, {
      env: apiConfig,
      onEvent(event) {
        res.write(`${JSON.stringify(event)}\n`);
      }
    });
  } catch (error) {
    res.write(
      `${JSON.stringify({
        type: "error",
        message: error.message || "生成流程异常中断。"
      })}\n`
    );
  } finally {
    res.end();
  }
}

async function handleParseIntake(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (error) {
    sendJson(res, 400, { error: error.message || "请求 JSON 无效。" });
    return;
  }

  try {
    const result = await parseIntakeWithAi(body.text || "", {
      env: apiConfig,
      localResult: body.localResult
    });
    sendJson(res, 200, result);
  } catch (error) {
    sendJson(res, 500, { error: error.message || "智能录入解析失败。" });
  }
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || `${HOST}:${PORT}`}`);

  if (req.method === "GET" && url.pathname === "/api/health") {
    sendJson(res, 200, {
      ok: true,
      model: apiConfig.DEEPSEEK_MODEL,
      fallbackModels: apiConfig.DEEPSEEK_FALLBACK_MODELS,
      parseModel: apiConfig.DEEPSEEK_PARSE_MODEL,
      parseFallbackModels: apiConfig.DEEPSEEK_PARSE_FALLBACK_MODELS,
      configSource: apiConfig.configSource,
      deepseekConfigured: Boolean(apiConfig.DEEPSEEK_API_KEY),
      tavilyConfigured: Boolean(apiConfig.TAVILY_API_KEY),
      deepseekTimeoutMs: Number(apiConfig.DEEPSEEK_TIMEOUT_MS),
      deepseekMaxTokens: Number(apiConfig.DEEPSEEK_MAX_TOKENS),
      deepseekTemperature: Number(apiConfig.DEEPSEEK_TEMPERATURE),
      deepseekRetries: Number(apiConfig.DEEPSEEK_RETRIES),
      deepseekProgressIntervalMs: Number(apiConfig.DEEPSEEK_PROGRESS_INTERVAL_MS),
      deepseekParseRetries: Number(apiConfig.DEEPSEEK_PARSE_RETRIES),
      deepseekParseTimeoutMs: Number(apiConfig.DEEPSEEK_PARSE_TIMEOUT_MS),
      deepseekParseMaxTokens: Number(apiConfig.DEEPSEEK_PARSE_MAX_TOKENS),
      deepseekParseTemperature: Number(apiConfig.DEEPSEEK_PARSE_TEMPERATURE),
      tavilyTimeoutMs: Number(apiConfig.TAVILY_TIMEOUT_MS),
      storage: "prototype/data/runs"
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/generate") {
    await handleGenerate(req, res);
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/parse-intake") {
    await handleParseIntake(req, res);
    return;
  }

  if (req.method === "GET" || req.method === "HEAD") {
    await serveStatic(req, res, url.pathname);
    return;
  }

  sendJson(res, 405, { error: "Method Not Allowed" });
});

server.listen(PORT, HOST, () => {
  console.log(`乡产AI操盘手已启动：http://${HOST}:${PORT}/`);
});
