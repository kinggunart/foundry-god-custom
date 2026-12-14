const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 3377);
const HOST = process.env.HOST || '0.0.0.0';
// Single-EXE (Node SEA) support: public/ is embedded as assets, writable files live next to the exe
let sea = null;
try { sea = require('node:sea'); } catch {}
const IS_SEA = Boolean(sea && sea.isSea && sea.isSea());
const BASE_DIR = IS_SEA ? path.dirname(process.execPath) : __dirname;
const PUBLIC_DIR = path.join(__dirname, 'public');
const TOKEN_FILE = path.join(BASE_DIR, '.access-token');

function getOrCreateToken() {
  if (process.env.ACCESS_TOKEN) return process.env.ACCESS_TOKEN.trim();
  if (fs.existsSync(TOKEN_FILE)) {
    const existing = fs.readFileSync(TOKEN_FILE, 'utf8').trim();
    if (existing.length >= 12) return existing;
  }
  const fresh = crypto.randomBytes(12).toString('hex');
  fs.writeFileSync(TOKEN_FILE, fresh, 'utf8');
  return fresh;
}
const ACCESS_TOKEN = getOrCreateToken();
const liveImageRegistry = new Map(); // id -> absolute path (whitelisted strictly from local CLI session logs)
const liveImagePathToId = new Map();
const missingImageCache = new Map(); // absPath -> checkedMs (TTL 30s to avoid repeated sync fs probes)

function registerLiveImage(absPath) {
  if (!absPath) return null;
  const now = Date.now();
  const missAt = missingImageCache.get(absPath);
  if (missAt && now - missAt < 30000) return null;
  let st;
  try { st = fs.statSync(absPath); } catch { st = null; }
  if (!st || !st.isFile()) {
    missingImageCache.set(absPath, now);
    if (missingImageCache.size > 400) missingImageCache.delete(missingImageCache.keys().next().value);
    return null;
  }
  missingImageCache.delete(absPath);
  let id = liveImagePathToId.get(absPath);
  if (!id) {
    id = crypto.createHash('sha1').update(absPath).digest('hex').slice(0, 14);
    liveImagePathToId.set(absPath, id);
    liveImageRegistry.set(id, absPath);
    if (liveImageRegistry.size > 160) {
      const oldestKey = liveImageRegistry.keys().next().value;
      const oldestPath = liveImageRegistry.get(oldestKey);
      liveImageRegistry.delete(oldestKey);
      if (oldestPath) liveImagePathToId.delete(oldestPath);
    }
  }
  return { id, url: `/api/live-image?id=${id}&v=${Math.floor(st.mtimeMs)}`, name: path.basename(absPath) };
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

function isLocalRequest(req) {
  // Requests coming through Cloudflare/localhost.run tunnel carry cf-connecting-ip / x-forwarded-for
  if (req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for']) return false;
  const remote = String(req.socket?.remoteAddress || '').replace(/^::ffff:/, '');
  const isLocalSocket = remote === '127.0.0.1' || remote === '::1' || remote.startsWith('192.168.') || remote.startsWith('10.') || /^172\.(1[6-9]|2\d|3[01])\./.test(remote);
  if (!isLocalSocket) return false;
  const host = String(req.headers.host || '');
  return host.startsWith('127.0.0.1') || host.startsWith('localhost') || host.startsWith('192.168.') || host.startsWith('10.');
}

function getNetworkUrls() {
  const nets = os.networkInterfaces();
  const urls = [];
  for (const [name, list] of Object.entries(nets)) {
    for (const info of list || []) {
      if (info.family === 'IPv4' && !info.internal) {
        const isTailscale = info.address.startsWith('100.');
        const isLan = info.address.startsWith('192.168.') || info.address.startsWith('10.') || /^172\.(1[6-9]|2\d|3[01])\./.test(info.address);
        urls.push({
          name,
          ip: info.address,
          url: `http://${info.address}:${PORT}`,
          kind: isTailscale ? 'tailscale' : isLan ? 'lan' : 'other'
        });
      }
    }
  }
  urls.sort((a, b) => {
    const rank = (k) => (k === 'lan' ? 0 : k === 'tailscale' ? 1 : 2);
    return rank(a.kind) - rank(b.kind);
  });
  return urls;
}

function safeJson(str, fallback = {}) {
  if (!str) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function normalizeProvider(raw) {
  const s = String(raw || '').toLowerCase();
  if (s.includes('hermes') || s.includes('nous')) return 'hermes';
  if (s.includes('claude')) return 'claude';
  if (s.includes('codex') || s.includes('openai') || s.includes('gpt')) return 'codex';
  if (s.includes('antigravity') || s.includes('gemini') || s.includes('google')) return 'gemini';
  return 'gemini';
}

// ============================================================================
// LOCAL SOURCES — Claude Code / Codex CLI / Gemini CLI, each connectable on its own
// Toggle in the UI (profile panel) or via FOUNDRY_SOURCES=claude,codex,gemini
// ============================================================================
const SOURCE_KEYS = ['claude', 'codex', 'gemini'];
const SOURCES_FILE = path.join(BASE_DIR, '.foundry-sources.json');
const SOURCE_ROOTS = {
  claude: process.env.CLAUDE_PROJECTS_DIR || path.join(os.homedir(), '.claude', 'projects'),
  codex: process.env.CODEX_SESSIONS_DIR || path.join(os.homedir(), '.codex', 'sessions'),
  gemini: process.env.GEMINI_TMP_DIR || path.join(os.homedir(), '.gemini', 'tmp')
};
const SOURCE_LABELS = { claude: 'Claude Code', codex: 'Codex CLI', gemini: 'Gemini CLI' };

function loadSourceToggles() {
  const toggles = { claude: true, codex: true, gemini: true };
  if (process.env.FOUNDRY_SOURCES) {
    const want = new Set(process.env.FOUNDRY_SOURCES.toLowerCase().split(/[\s,]+/).filter(Boolean));
    for (const k of SOURCE_KEYS) toggles[k] = want.has(k);
    return toggles;
  }
  try {
    const saved = JSON.parse(fs.readFileSync(SOURCES_FILE, 'utf8'));
    for (const k of SOURCE_KEYS) if (typeof saved[k] === 'boolean') toggles[k] = saved[k];
  } catch {}
  return toggles;
}
const sourceToggles = loadSourceToggles();

function setSourceToggle(key, enabled) {
  if (!SOURCE_KEYS.includes(key)) return false;
  sourceToggles[key] = Boolean(enabled);
  try { fs.writeFileSync(SOURCES_FILE, JSON.stringify(sourceToggles, null, 2), 'utf8'); } catch {}
  cachedLocalEnvScan = null;
  return true;
}

function describeSources() {
  const out = {};
  for (const k of SOURCE_KEYS) {
    out[k] = { label: SOURCE_LABELS[k], enabled: sourceToggles[k], detected: fs.existsSync(SOURCE_ROOTS[k]) };
  }
  return out;
}

let cachedLocalEnvScan = null;
let lastLocalEnvScanMs = 0;

function scanLocalAiEnvironments() {
  const now = Date.now();
  if (cachedLocalEnvScan && now - lastLocalEnvScanMs < 60000) return cachedLocalEnvScan;
  const home = os.homedir();
  const countDir = (p) => {
    try { return fs.existsSync(p) ? fs.readdirSync(p).length : 0; } catch { return 0; }
  };
  const claudeDir = path.join(home, '.claude');
  const codexDir = path.join(home, '.codex');
  const geminiDir = path.join(home, '.gemini');
  cachedLocalEnvScan = {
    claude: { enabled: sourceToggles.claude, connected: sourceToggles.claude && fs.existsSync(claudeDir), projects: countDir(path.join(claudeDir, 'projects')), skills: countDir(path.join(claudeDir, 'skills')) },
    codex:  { enabled: sourceToggles.codex, connected: sourceToggles.codex && fs.existsSync(codexDir),  sessions: countDir(path.join(codexDir, 'sessions')),  skills: countDir(path.join(codexDir, 'skills')) },
    gemini: { enabled: sourceToggles.gemini, connected: sourceToggles.gemini && fs.existsSync(geminiDir), items: countDir(path.join(geminiDir, 'tmp')), skills: countDir(path.join(geminiDir, 'skills')) }
  };
  lastLocalEnvScanMs = now;
  return cachedLocalEnvScan;
}

function computeDomainProfile(threads, projects, providerTotals) {
  const localEnv = scanLocalAiEnvironments();
  const scores = { vfx: 12, threeD: 12, code: 15, research: 14, devops: 10 };
  const provScores = {
    claude: { vfx: 0, threeD: 0, code: 0, research: 0, devops: 0, count: 0 },
    gemini: { vfx: 0, threeD: 0, code: 0, research: 0, devops: 0, count: 0 },
    codex:  { vfx: 0, threeD: 0, code: 0, research: 0, devops: 0, count: 0 },
    hermes: { vfx: 0, threeD: 0, code: 0, research: 0, devops: 0, count: 0 }
  };

  for (const t of threads || []) {
    const p = projects.get(t.project_id);
    const txt = `${p?.title || ''} ${t.title || ''}`.toLowerCase();
    const prov = normalizeProvider(t.default_provider || t.model_provider || t.provider || 'gemini');
    const bucket = provScores[prov] || provScores.gemini;
    bucket.count++;

    if (/로토|키잉|에펙|after effects|vfx|톤\s*맞추|색감|그레이딩|꼭대기|연필|종이꽃|신발|쇼헤이|뷰티|플레어|마스크|higgsfield|힉스필드/.test(txt)) {
      scores.vfx += 7; bucket.vfx += 10;
    }
    if (/3d|4dgs|가우시안|splat|blender|three\.js|shader|메쉬|모델링|리깅|픽셀|성채|군도|비행선|카메라/.test(txt)) {
      scores.threeD += 7; bucket.threeD += 10;
    }
    if (/code|js|ts|node|react|canvas|게임|엔진|server|db|api|ui|리팩토|구현|버그|수정/.test(txt)) {
      scores.code += 5; bucket.code += 8;
    }
    if (/리서치|research|분석|기획|검수|review|spec|설계|fable|opus|비교|확인|추리/.test(txt)) {
      scores.research += 5; bucket.research += 8;
    }
    if (/git|github|deploy|pr|mcp|skill|ssd|터미널|설치|모니터|하드웨어|에어컨/.test(txt)) {
      scores.devops += 6; bucket.devops += 9;
    }
  }

  // Add local environment maturity bonus so returning users never start at Lv.0!
  const envBonus =
    (localEnv.claude.connected ? 6 + Math.min(18, localEnv.claude.projects * 2 + localEnv.claude.skills * 3) : 0) +
    (localEnv.codex.connected ? 5 + Math.min(14, localEnv.codex.sessions + localEnv.codex.skills * 2) : 0) +
    (localEnv.gemini.connected ? 5 + Math.min(14, localEnv.gemini.items) : 0);

  const clamp99 = (v) => Math.max(15, Math.min(99, Math.round(v)));
  const domains = {
    vfx:      clamp99(scores.vfx + envBonus * 0.35),
    threeD:   clamp99(scores.threeD + envBonus * 0.35),
    code:     clamp99(scores.code + envBonus * 0.45),
    research: clamp99(scores.research + envBonus * 0.35),
    devops:   clamp99(scores.devops + envBonus * 0.30)
  };

  const primaryDomain = Object.entries(domains).sort((a, b) => b[1] - a[1])[0]?.[0] || 'vfx';
  const CLASS_TITLES = {
    vfx:      '🎬 VFX · 색채 마스터',
    threeD:   '🧊 3D · 4DGS 아키텍트',
    code:     '💻 풀스택 엔진 장인',
    research: '🔍 전략 · 검수 현자',
    devops:   '🚀 오비탈 배포 사령관'
  };

  const makeProvCalibration = (key) => {
    const b = provScores[key] || { count: 0, vfx: 0, threeD: 0, code: 0, research: 0, devops: 0 };
    const topDom = Object.entries({ vfx: b.vfx, threeD: b.threeD, code: b.code, research: b.research, devops: b.devops })
      .sort((x, y) => y[1] - x[1])[0]?.[0] || primaryDomain;
    const totalPts = b.vfx + b.threeD + b.code + b.research + b.devops;
    const histCount = (providerTotals?.[key] || b.count || 0);
    // Calibrated starting level: seasoned VFX/3D/dev environments start at Lv.12~Lv.28 instead of Lv.0!
    const baseLevel = Math.max(5, Math.min(28, Math.round(6 + Math.sqrt(totalPts + histCount * 8 + envBonus * 2) * 0.72)));
    return {
      baseLevel,
      specialty: topDom,
      classTitle: CLASS_TITLES[topDom] || CLASS_TITLES.vfx,
      connected: Boolean(localEnv[key]?.connected || histCount > 0)
    };
  };

  return {
    autoDetected: true,
    primaryDomain,
    primaryTitle: CLASS_TITLES[primaryDomain],
    domains,
    localEnv,
    providers: {
      claude: makeProvCalibration('claude'),
      gemini: makeProvCalibration('gemini'),
      codex:  makeProvCalibration('codex'),
      hermes: { baseLevel: Math.max(8, makeProvCalibration('claude').baseLevel - 2), specialty: 'devops', classTitle: '🔫 헤르메스 버그 헌터', connected: true }
    }
  };
}

// ============================================================================
// LOCAL CLI ADAPTER (Zero-Config Auto-Discovery for Claude Code, Codex CLI & Gemini CLI)
// Read-only tail scan of local session logs (<5ms) — no account, API key or extra app needed
// ============================================================================
function readFileTailUtf8(filePath, maxBytes = 28000) {
  let fd;
  try {
    const st = fs.statSync(filePath);
    if (!st.isFile() || st.size === 0) return '';
    const len = Math.min(st.size, maxBytes);
    const buf = Buffer.allocUnsafe(len);
    fd = fs.openSync(filePath, 'r');
    fs.readSync(fd, buf, 0, len, st.size - len);
    return buf.toString('utf8');
  } catch {
    return '';
  } finally {
    if (fd !== undefined) { try { fs.closeSync(fd); } catch {} }
  }
}

function collectRecentJsonl(rootDir, maxDepth = 3, maxFiles = 10) {
  const found = [];
  if (!fs.existsSync(rootDir)) return found;
  const walk = (dir, depth) => {
    if (depth > maxDepth) return;
    let entries;
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name === 'node_modules' || e.name.startsWith('.git')) continue;
        walk(full, depth + 1);
      } else if (e.isFile() && e.name.endsWith('.jsonl')) {
        try {
          const st = fs.statSync(full);
          found.push({ path: full, mtimeMs: st.mtimeMs, size: st.size, parent: path.basename(dir) });
        } catch {}
      }
    }
  };
  walk(rootDir, 0);
  found.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const roots = found.filter((f) => path.basename(path.dirname(f.path)) !== 'subagents');
  const children = found.filter((f) => path.basename(path.dirname(f.path)) === 'subagents');
  const parentPathOf = (f) => path.dirname(path.dirname(f.path)) + '.jsonl';
  const rootPaths = new Set(roots.map((f) => f.path));
  const selected = new Set(roots.slice(0, maxFiles).map((f) => f.path));
  for (const f of children.slice(0, maxFiles)) {
    if (Date.now() - f.mtimeMs < 300000 && rootPaths.has(parentPathOf(f))) selected.add(parentPathOf(f));
  }
  return [
    ...roots.filter((f) => selected.has(f.path)),
    ...children.filter((f) => selected.has(parentPathOf(f))).map((f) => ({
      ...f, parentPath: parentPathOf(f), parent: path.basename(path.dirname(parentPathOf(f)))
    }))
  ];
}

function collectCodexSessions(rootDir, maxFiles) {
  const files = collectRecentJsonl(rootDir, 4, Infinity).filter((f) => !f.parentPath);
  const selected = new Map(files.slice(0, maxFiles).map((f) => [f.path, f]));
  // Rollout filenames end with the same UUID Codex records in session_meta.
  const byId = new Map(files.map((f) => [
    path.basename(f.path).match(/([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})\.jsonl$/i)?.[1], f
  ]));
  for (const f of selected.values()) {
    f.header = readCodexHeader(f.path);
    const parentId = f.header.source?.subagent?.thread_spawn?.parent_thread_id;
    const parent = parentId && byId.get(parentId);
    if (parent && !selected.has(parent.path)) selected.set(parent.path, parent);
  }
  return [...selected.values()];
}

function classifyStandaloneMission(txt, action) {
  const low = String(txt || '').toLowerCase();
  if (/python|\.py\b|pip\b|torch|numpy|opencv|cv2|파이썬|스크립트/.test(low)) return 'python_forge';
  if (/4dgs|가우시안|gaussian|splat/.test(low)) return 'four_dgs';
  if (/톤\s*맞추|그레이딩|색온도|콘트라스트|tone|grading/.test(low)) return 'tone_grading';
  if (/꼭대기\s*마을|g01/.test(low)) return 'seaside_hill';
  if (/연필\s*마을|h01/.test(low)) return 'pencil_village';
  if (/\bgit\b|github|commit|push|pull request|\bpr\b/.test(low)) return 'github';
  if (/error|bug|fix|fail|test|pytest|버그/.test(low)) return 'bug_arena';
  if (/\.png|\.jpe?g|\.webp|로토|vfx|키잉|에펙/.test(low)) return 'vfx_roto';
  if (/3d|three\.js|shader|canvas|pixel/.test(low)) return 'skill_3d';
  if (/skill|mcp|plugin|npm/.test(low)) return 'tool_armory';
  if (action === 'search') return 'space';
  if (action === 'terminal') return 'tesla';
  if (action === 'coding') return 'robot_factory';
  return 'first_person';
}

// ── Human-readable session text: never leak local paths / folder slugs / hashes into the UI ──
function humanizeSessionText(raw) {
  let t = String(raw || '');
  if (!t) return t;
  if (/\b[a-z][-_\s]+users[-_\s]+\S/i.test(t) || /[a-z]:[\\/]+|\\\\[^\\]+\\|\/(?:home|Users|mnt)\//i.test(t)) return '';
  t = t.replace(/(?:[A-Za-z]:)?[\\/](?:[^\\/\s"'`]+[\\/])+([^\\/\s"'`]*)/g, (_m, base) => base || '…');
  t = t.replace(/\bc\s+users\s+\S+\b/gi, ' ');
  t = t.replace(/\b(?=[0-9a-f]*\d)[0-9a-f]{6,}\b/gi, ' ');
  t = t.replace(/\b(?:mcp\s+launch|launch)\b/gi, ' ');
  t = t.replace(/\s{2,}/g, ' ').replace(/^[\s·:-]+|[\s·:-]+$/g, '');
  if (/^[a-z0-9 ]+$/.test(t) && /\s/.test(t)) t = t.replace(/\b[a-z]/g, (c) => c.toUpperCase());
  return t;
}
function humanizeFilename(base) {
  const s = String(base || '').trim();
  if (!s) return '';
  // Never mask ordinary source code / config filenames like flares.ts or app.js!
  if (/\.(?:ts|tsx|js|mjs|cjs|jsx|py|css|scss|html|json|md|txt|yml|yaml|sql|sh|ps1|toml)$/i.test(s)) return s;
  // Never leak raw render/project frame filenames like E08_shoes_f0000_b1.png or E03_g5_timestrip_sm.jpg into public UI!
  if (/\.(?:png|jpe?g|webp|exr|tif|psd|mp4|mov|webm)$/i.test(s) || /^(?:E\d{2}[_\s-]|IMG_|DSC_|shot_|frame_)/i.test(s) || /_f\d{3,}|timestrip|신발컷|AI접지|플레어유/i.test(s)) {
    if (/\.(?:mp4|mov|webm)$/i.test(s)) return '영상 시퀀스 검수';
    if (/\.psd$/i.test(s)) return '레이어 톤 보정';
    return '이미지 프레임 검수';
  }
  return s;
}
function summarizeToolDetail(toolName, rawArgs) {
  const tn = String(toolName || '').trim();
  const tnLow = tn.toLowerCase();
  let obj = null;
  if (rawArgs && typeof rawArgs === 'object') {
    obj = rawArgs;
  } else if (typeof rawArgs === 'string') {
    const trimmed = rawArgs.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      obj = safeJson(trimmed, null);
      if (!obj) {
        // Truncated/malformed JSON string — never leak raw JSON to UI!
        const cmdM = trimmed.match(/"(?:cmd|command)"\s*:\s*"([^"]{2,60})/);
        if (cmdM) obj = { cmd: cmdM[1] };
        else {
          const pathM = trimmed.match(/"(?:file_path|path|Path)"\s*:\s*"([^"]{2,80})/);
          if (pathM) obj = { path: pathM[1] };
          else return '';
        }
      }
    }
  }
  let out = '';
  if (obj && typeof obj === 'object') {
    const pickPath = obj.file_path || obj.path || obj.Path || obj.target_file || obj.absolute_path;
    const pickCmd = obj.cmd || obj.command || obj.CommandLine;
    const pickDesc = obj.description || obj.toolSummary || obj.query || obj.pattern || obj.title;
    if (pickDesc) out = humanizeFilename(humanizeSessionText(String(pickDesc)));
    else if (pickPath) out = humanizeFilename(path.win32.basename(String(pickPath).replace(/[\\/]+$/, '')));
    else if (pickCmd) {
      const firstLine = String(pickCmd).replace(/\s+/g, ' ').trim();
      out = humanizeFilename(humanizeSessionText(firstLine).replace(/\b(?:E\d{2}_\S+|_f\d{3,}\S*|timestrip\S*|\S+\.(?:png|jpe?g|webp|exr|psd|mp4|mov))\b/gi, '이미지 프레임 검수'));
    } else if (obj.chars || obj.cell_id || obj.session_id) {
      out = /stdin|write/i.test(tnLow) ? '대화형 터미널 입력' : '세션 출력 대기';
    }
  } else if (typeof rawArgs === 'string') {
    const trimmed = rawArgs.trim();
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      out = humanizeSessionText(trimmed);
    }
  }
  out = out.replace(/^[\s·:-]+|[\s·:-]+$/g, '').slice(0, 52);
  if (!out || out.toLowerCase() === tnLow || /^[\{\[]/.test(out)) return '';
  return out;
}
function friendlyToolLabel(toolName, isBusy) {
  const tn = String(toolName || '').trim();
  const low = tn.toLowerCase();
  if (/write_stdin/.test(low)) return isBusy ? '터미널 입력 중' : '터미널 응답 확인';
  if (/exec|bash|command|shell|terminal/.test(low)) return isBusy ? '터미널 실행 중' : '터미널 실행 완료';
  if (/patch|edit|write|replace/.test(low)) return isBusy ? '코드 편집 중' : '코드 수정 완료';
  if (/read|view|grep|glob|search|find|ls|web/.test(low)) return isBusy ? '코드·파일 탐색 중' : '탐색 완료';
  if (/delegate|subagent|agent/.test(low)) return isBusy ? '서브에이전트 협업 중' : '서브에이전트 완료';
  return isBusy ? `${tn} 실행 중` : `${tn} 완료`;
}
/** 'C--Users-KGM--t3-scratch-2026-12-10-foundry-god-c-users-kgm-a2bb4705' → 'Foundry God'; cwd basename preferred. */
function projectLabel(slug, cwd) {
  const src = cwd ? path.win32.basename(String(cwd).replace(/[\\/]+$/, '')) : String(slug || '');
  const safe = src.replace(/[-_\s]+[a-z][-_\s]+users[-_\s]+.*$/i, '');
  let t = safe.replace(/^--?/, '').replace(/[-_]+/g, ' ');
  if (/^[a-z]\s+users\s+/i.test(t)) return '';
  t = t.replace(/^[a-z]\s+users\s+\S+\s*/i, '').replace(/\b(?:t3|scratch|worktrees?|desktop|documents|projects?)\b/gi, ' ');
  t = t.replace(/\b\d{4}\s\d{2}\s\d{2}\b/g, ' ');
  t = humanizeSessionText(t);
  if (/^[\d\s]*$/.test(t) || /^(?:no project|local cli|scratch|worktree)$/i.test(t)) return '';
  return t.length >= 2 ? t.slice(0, 32) : '';
}
/** Usable user prompt text (skips slash-command / system-reminder wrappers and interruption markers). */
function cleanUserPrompt(text) {
  const clean = String(text || '').replace(/<[^>]{1,40}>[\s\S]*?<\/[^>]{1,40}>/g, ' ').replace(/\s+/g, ' ').trim();
  if (clean.length < 4 || clean.length >= 140) return '';
  if (/^(?:<|\[Request interrupted|Caveat:)/.test(clean)) return '';
  return humanizeSessionText(clean).slice(0, 42);
}

function opaqueId(kind, value) {
  return kind + ':' + crypto.createHash('sha1').update(String(value)).digest('hex').slice(0, 16);
}

function workspaceKey(cwd, fallback) {
  if (!cwd) return opaqueId('workspace', fallback);
  let full = path.resolve(cwd);
  try { full = fs.realpathSync.native(full); } catch {}
  return opaqueId('workspace', process.platform === 'win32' ? full.toLowerCase() : full);
}

// Codex writes cwd and parent rollout ID in the header, outside the activity tail.
function readCodexHeader(filePath) {
  let fd;
  try {
    fd = fs.openSync(filePath, 'r');
    const buffer = Buffer.alloc(64 * 1024);
    const bytes = fs.readSync(fd, buffer, 0, buffer.length, 0);
    return safeJson(buffer.toString('utf8', 0, bytes).split('\n', 1)[0], null)?.payload || {};
  } catch {
    return {};
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

function parseStandaloneSession(fileInfo, provider) {
  const tail = readFileTailUtf8(fileInfo.path, 28000);
  const lines = tail.split(/\r?\n/).filter((l) => l.trim().startsWith('{')).slice(-40);
  const nowMs = Date.now();
  const ageSec = Math.max(0, Math.floor((nowMs - fileInfo.mtimeMs) / 1000));
  const imgPathRe = /[A-Za-z]:[\\\/][^"'<>|\r\n]+?\.(?:png|jpe?g|webp)/gi;

  const slugTitle = projectLabel(fileInfo.parent) || `${provider.toUpperCase()} 세션`;
  let title = slugTitle;
  let promptTitle = '';
  const header = provider === 'codex' ? fileInfo.header || readCodexHeader(fileInfo.path) : {};
  let cwdSeen = header.cwd || '';
  let sessionId = header.id || '';
  let contextPct = null;
  let action = 'thinking';
  let icon = '💭';
  let label = ageSec <= 25 ? '작업 중' : '최근 완료';
  let detail = '';
  let toolFound = false;
  let phase = 'thinking';
  let inspectedImage = null;
  let stepId = `${fileInfo.mtimeMs}`;

  for (let i = lines.length - 1; i >= 0; i--) {
    const obj = safeJson(lines[i], null);
    if (!obj) continue;
    const rawStr = lines[i];
    // Only bind inspectedImage from the current/latest step (before older tool history) so switching to Python/shell clears stale images!
    if (!inspectedImage && !toolFound) {
      const m = rawStr.match(imgPathRe);
      if (m) {
        for (const p of m) {
          const reg = registerLiveImage(p.replace(/\\\\/g, '\\'));
          if (reg) { inspectedImage = reg; break; }
        }
      }
    }
    if (!cwdSeen && typeof obj.cwd === 'string') cwdSeen = obj.cwd;
    if (!sessionId && typeof obj.sessionId === 'string') sessionId = obj.sessionId;
    if (contextPct === null && obj.type === 'event_msg' && obj.payload?.type === 'token_count') {
      const usage = obj.payload.info;
      const tokens = usage?.last_token_usage?.input_tokens;
      const window = usage?.model_context_window;
      if (Number.isFinite(tokens) && tokens >= 0 && Number.isFinite(window) && window > 0) {
        contextPct = Math.min(100, Math.round(tokens / window * 100));
      }
    }
    // Extract Claude Code / Codex structured tool_use or message entries
    const content = obj.message?.content || obj.payload?.content || obj.content;
    // Plain-string user prompts (most Claude Code user turns) were previously ignored → slug titles
    if (typeof content === 'string' && (obj.type === 'user' || obj.message?.role === 'user')) {
      const ct = cleanUserPrompt(content);
      if (ct && !promptTitle) promptTitle = ct;
    }
    if (Array.isArray(content)) {
      for (let j = content.length - 1; j >= 0; j--) {
        const blk = content[j];
        if (!blk || typeof blk !== 'object') continue;
        if (blk.type === 'tool_use' && !toolFound) {
          toolFound = true;
          const tn = String(blk.name || 'tool');
          const inp = blk.input || {};
          stepId = String(blk.id || stepId);
          if (/bash|command|shell|exec/i.test(tn)) {
            action = 'terminal'; icon = '💻'; phase = 'tool_call';
            label = friendlyToolLabel(tn, ageSec <= 25);
            detail = summarizeToolDetail(tn, inp);
          } else if (/edit|write|patch/i.test(tn)) {
            action = 'coding'; icon = '✏️'; phase = 'coding';
            label = friendlyToolLabel(tn, ageSec <= 25);
            detail = summarizeToolDetail(tn, inp);
          } else if (/read|view|grep|glob|search|web/i.test(tn)) {
            action = 'search'; icon = '🔍'; phase = 'search';
            label = friendlyToolLabel(tn, ageSec <= 25);
            detail = summarizeToolDetail(tn, inp);
          } else {
            action = 'tool'; icon = '🔧'; phase = 'tool_call';
            label = friendlyToolLabel(tn, ageSec <= 25);
            detail = summarizeToolDetail(tn, inp);
          }
        } else if (blk.type === 'thinking' && !toolFound) {
          toolFound = true;
          action = 'thinking'; icon = '💭'; phase = 'thinking';
          label = ageSec <= 25 ? '깊이 추론 중' : '추론 완료';
        } else if (blk.type === 'text' && obj.type === 'user' && blk.text) {
          const ct = cleanUserPrompt(blk.text);
          if (ct && !promptTitle) promptTitle = ct;
        }
      }
    } else if (typeof obj.payload?.name === 'string' && !toolFound) {
      toolFound = true;
      // Codex function_call format — parse JSON arguments into human-readable summary!
      const tn = obj.payload.name;
      action = /shell|exec|cmd|stdin/i.test(tn) ? 'terminal' : (/patch|edit|write/i.test(tn) ? 'coding' : 'tool');
      icon = action === 'terminal' ? '💻' : (action === 'coding' ? '✏️' : '🔧');
      phase = action === 'coding' ? 'coding' : 'tool_call';
      label = friendlyToolLabel(tn, ageSec <= 25);
      detail = summarizeToolDetail(tn, obj.payload.arguments);
    }
  }

  if (promptTitle) title = promptTitle;
  else if (cwdSeen) title = projectLabel(fileInfo.parent, cwdSeen) || slugTitle;
  const parentId = header.source?.subagent?.thread_spawn?.parent_thread_id;
  return buildStandaloneAgent(fileInfo, provider, {
    title, action, icon, label, detail, phase, inspectedImage, stepId, contextPct,
    cwd: cwdSeen, sessionId: fileInfo.parentPath ? '' : sessionId,
    nativeParentId: typeof parentId === 'string' ? parentId : null,
    sourceParent: fileInfo.parentPath
  });
}

function buildStandaloneAgent(fileInfo, provider, info) {
  const { action, icon, label, phase, inspectedImage, stepId } = info;
  const title = humanizeSessionText(info.title) || `${provider.toUpperCase()} 세션`;
  const detail = humanizeSessionText(info.detail);
  const nowMs = Date.now();
  const ageSec = Math.max(0, Math.floor((nowMs - fileInfo.mtimeMs) / 1000));
  const isBusy = ageSec <= 25;
  const state = isBusy ? 'working' : (ageSec <= 300 ? 'celebrating' : (ageSec <= 3600 ? 'ready' : 'idle'));
  const contextPct = info.contextPct ?? null;
  const mission = classifyStandaloneMission(`${title} ${label} ${detail}`, action);

  return {
    id: opaqueId('cli:' + provider, fileInfo.path),
    title,
    project: projectLabel('', info.cwd) || projectLabel(fileInfo.parent),
    projectId: workspaceKey(info.cwd, info.workspace || (provider === 'claude' ? fileInfo.parent : fileInfo.path)),
    sourcePath: fileInfo.path,
    sourceParent: info.sourceParent,
    sessionId: info.sessionId,
    nativeParentId: info.nativeParentId,
    nativeAgentId: fileInfo.parentPath ? path.basename(fileInfo.path, '.jsonl').replace(/^agent-/, '') : '',
    provider,
    model: provider === 'claude' ? 'Claude Code CLI' : (provider === 'codex' ? 'Codex CLI' : 'Gemini CLI'),
    state,
    phase,
    microSceneHint: `${title} ${detail} ${action}`.slice(0, 90),
    isBusy,
    sessionStatus: isBusy ? 'running' : 'ready',
    runStatus: isBusy ? 'running' : 'completed',
    branch: null,
    isSubagent: false,
    parentThreadId: null,
    activeSubagentCount: 0,
    contextPct,
    contextStage: contextPct >= 80 ? 'overclock' : contextPct >= 55 ? 'heavy' : contextPct >= 30 ? 'warm' : 'fresh',
    mission,
    activity: { action, icon, label, detail },
    eta: null,
    liveStepId: stepId,
    inspectedImage,
    updatedAt: new Date(fileInfo.mtimeMs).toISOString(),
    ageSec
  };
}


function collectRecentGeminiSessions(rootDir, maxFiles = 5) {
  const found = [];
  let projects;
  try { projects = fs.readdirSync(rootDir, { withFileTypes: true }); } catch { return found; }
  for (const p of projects) {
    if (!p.isDirectory()) continue;
    const chatsDir = path.join(rootDir, p.name, 'chats');
    let files;
    try { files = fs.readdirSync(chatsDir); } catch { continue; }
    for (const f of files) {
      if (!/\.json$/i.test(f)) continue;
      const full = path.join(chatsDir, f);
      try {
        const st = fs.statSync(full);
        found.push({ path: full, mtimeMs: st.mtimeMs, size: st.size, workspace: path.join(rootDir, p.name) });
      } catch {}
    }
  }
  found.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return found.slice(0, maxFiles);
}

function geminiText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((c) => (typeof c === 'string' ? c : c?.text || '')).join(' ');
  return '';
}

function parseGeminiSession(fileInfo) {
  const ageSec = Math.max(0, Math.floor((Date.now() - fileInfo.mtimeMs) / 1000));
  const busy = ageSec <= 25;
  const info = {
    title: 'Gemini 세션', action: 'thinking', icon: '💭', label: busy ? '깊이 추론 중' : '최근 완료',
    detail: '', phase: 'thinking', inspectedImage: null, stepId: String(fileInfo.mtimeMs)
  };
  let session = null;
  if (fileInfo.size <= 8 * 1024 * 1024) {
    try { session = JSON.parse(fs.readFileSync(fileInfo.path, 'utf8')); } catch {}
  }
  const messages = Array.isArray(session?.messages) ? session.messages : [];
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m?.type === 'user') {
      const clean = geminiText(m.content).replace(/\s+/g, ' ').trim();
      if (clean.length >= 4 && clean.length < 140) { info.title = clean.slice(0, 42); break; }
    }
  }
  for (let i = messages.length - 1; i >= 0 && !info.detail; i--) {
    const calls = Array.isArray(messages[i]?.toolCalls) ? messages[i].toolCalls : [];
    const tc = calls[calls.length - 1];
    if (!tc) continue;
    const tn = String(tc.name || tc.displayName || 'tool');
    const args = tc.args || {};
    info.stepId = String(tc.id || messages[i].id || info.stepId);
    if (/shell|command|exec/i.test(tn)) {
      Object.assign(info, { action: 'terminal', icon: '💻', phase: 'tool_call', label: busy ? '터미널 실행 중' : '터미널 완료', detail: summarizeToolDetail(tn, args) });
    } else if (/edit|write|replace/i.test(tn)) {
      Object.assign(info, { action: 'coding', icon: '✏️', phase: 'coding', label: busy ? '코드 편집 중' : '코드 수정함', detail: humanizeFilename(path.basename(String(args.file_path || args.path || tn))) });
    } else if (/read|glob|grep|search|ls|web/i.test(tn)) {
      Object.assign(info, { action: 'search', icon: '🔍', phase: 'search', label: busy ? '파일·코드 탐색 중' : '탐색 완료', detail: humanizeFilename(path.basename(String(args.file_path || args.absolute_path || args.pattern || args.query || tn))).slice(0, 50) });
    } else {
      Object.assign(info, { action: 'tool', icon: '🔧', phase: 'tool_call', label: busy ? `${tn} 실행 중` : `${tn} 완료`, detail: summarizeToolDetail(tn, args).slice(0, 50) });
    }
    const imgMatch = JSON.stringify(args).match(/[A-Za-z]:[\\\/][^"'<>|\r\n]+?\.(?:png|jpe?g|webp)/i);
    if (imgMatch) info.inspectedImage = registerLiveImage(imgMatch[0].replace(/\\\\/g, '\\'));
  }
  return buildStandaloneAgent(fileInfo, 'gemini', {
    ...info, workspace: fileInfo.workspace, cwd: session?.cwd, sessionId: session?.sessionId
  });
}

function readT3Sessions() {
  const filename = path.join(os.homedir(), '.t3', 'userdata', 'statev2.sqlite');
  if (!fs.existsSync(filename)) return { threads: [], relations: [] };
  let db;
  try {
    const { DatabaseSync } = require('node:sqlite');
    db = new DatabaseSync(filename, { readOnly: true });
    const threads = db.prepare(`
      SELECT t.thread_id AS id, t.title, t.default_provider AS provider, t.updated_at AS updatedAt,
             t.project_id AS projectId, p.title AS projectTitle, p.workspace_root AS projectRoot,
             p.has_custom_title AS customTitle, json_extract(t.payload_json, '$.worktreePath') AS worktree,
             json_extract(t.payload_json, '$.lineage.parentThreadId') AS lineageParent,
             json_extract(t.payload_json, '$.lineage.relationshipToParent') AS lineageKind,
             CASE WHEN json_extract(v.payload_json, '$.nativeThreadRef.strength') = 'strong'
               THEN json_extract(v.payload_json, '$.nativeThreadRef.nativeId') END AS nativeId,
             json_extract(sess.payload_json, '$.cwd') AS cwd, r.status, r.requested_at AS requestedAt, r.completed_at AS completedAt
      FROM orchestration_v2_projection_threads t
      LEFT JOIN projection_projects p ON p.project_id = t.project_id AND p.deleted_at IS NULL
      LEFT JOIN orchestration_v2_projection_provider_threads v ON v.provider_thread_id = t.active_provider_thread_id
      LEFT JOIN orchestration_v2_projection_provider_sessions sess ON sess.provider_session_id = v.provider_session_id
      LEFT JOIN orchestration_v2_projection_runs r ON r.run_id = (
        SELECT run_id FROM orchestration_v2_projection_runs WHERE thread_id = t.thread_id ORDER BY ordinal DESC LIMIT 1
      )
      WHERE t.deleted_at IS NULL AND t.archived_at IS NULL
      ORDER BY t.updated_at DESC
    `).all();
    const relations = db.prepare(`
      SELECT thread_id AS parentId, child_thread_id AS childId, subagent_id AS id, provider, status,
             updated_at AS updatedAt, json_extract(payload_json, '$.title') AS title,
             json_extract(payload_json, '$.nativeTaskRef.nativeId') AS nativeId
      FROM orchestration_v2_projection_subagents
      ORDER BY updated_at DESC
    `).all();
    return { threads, relations };
  } catch {
    // Older Node builds and installations without the T3 projections still use CLI logs.
    return { threads: [], relations: [] };
  } finally {
    db?.close();
  }
}

const BUSY_STATUSES = new Set(['queued', 'running', 'streaming', 'waiting', 'waiting_for_user']);

function mergeSessions(logAgents, t3) {
  const byPath = new Map(logAgents.map((a) => [a.sourcePath, a]));
  const byNative = new Map(logAgents.filter((a) => a.sessionId).map((a) => [a.provider + ':' + a.sessionId, a]));
  const byClaudeTask = new Map(logAgents.filter((a) => a.nativeAgentId)
    .map((a) => [a.sourceParent + ':' + a.nativeAgentId, a]));
  const threadMap = new Map(t3.threads.map((row) => [row.id, row]));
  const parents = new Map();
  for (const rel of t3.relations) {
    if (rel.childId && !parents.has(rel.childId)) parents.set(rel.childId, rel);
    if (!rel.childId && !rel.nativeId) continue;
    if (!rel.childId || (rel.childId.startsWith('thread:subagent:') && !threadMap.has(rel.childId))) {
      const id = rel.childId || rel.id;
      if (!threadMap.has(id)) {
        threadMap.set(id, { ...rel, id, nativeTaskId: rel.nativeId });
        parents.set(id, rel);
      }
    }
  }
  for (const row of t3.threads) {
    if (!parents.has(row.id) && row.lineageKind === 'subagent' && row.lineageParent) {
      parents.set(row.id, { parentId: row.lineageParent });
    }
    if (row.id.startsWith('thread:subagent:')) row.nativeTaskId = row.id.slice('thread:subagent:'.length);
  }

  const merged = new Map();
  const claimed = new Set();
  function fromT3(row, visiting = new Set()) {
    if (!row || visiting.has(row.id)) return null;
    if (merged.has(row.id)) return merged.get(row.id);
    visiting.add(row.id);
    const rel = parents.get(row.id);
    const parent = fromT3(threadMap.get(rel?.parentId), visiting);
    const provider = normalizeProvider(row.provider);
    const nativeLog = byNative.get(provider + ':' + row.nativeId)
      || (provider === 'claude' && parent?.sourcePath && row.nativeTaskId
        ? byClaudeTask.get(parent.sourcePath + ':' + row.nativeTaskId) : null);
    const knownProject = row.projectRoot && !/^no project$/i.test(row.projectTitle || '');
    const cwd = knownProject ? row.projectRoot : row.worktree || row.cwd;
    const title = humanizeSessionText(row.title) || nativeLog?.title || projectLabel('', cwd);
    const mtimeMs = Date.parse(rel?.updatedAt || row.updatedAt) || Date.now();
    const a = nativeLog || buildStandaloneAgent({ path: row.id, mtimeMs }, provider, {
      cwd, title, phase: 'thinking', action: 'thinking', icon: '💭', stepId: String(mtimeMs)
    });
    if (nativeLog) claimed.add(nativeLog.id);
    const status = rel?.status || row.status || (a.isBusy ? 'running' : 'idle');
    const isBusy = BUSY_STATUSES.has(status);
    const runDoneMs = Date.parse(row.completedAt || rel?.updatedAt || row.requestedAt || row.updatedAt) || mtimeMs;
    const runAgeSec = Math.max(0, Math.floor((Date.now() - runDoneMs) / 1000));
    const mergedUpdatedMs = Math.max(mtimeMs, Date.parse(a.updatedAt) || 0);
    const mergedAgeSec = Math.max(0, Math.floor((Date.now() - mergedUpdatedMs) / 1000));
    // Anchor error expiry strictly to the failed run's completed_at timestamp (runAgeSec), NOT thread metadata or later CLI touch!
    const isRecentError = status === 'failed' && runAgeSec <= 600;
    const label = isBusy ? '작업 중' : isRecentError ? '실행 오류' : status === 'failed' ? '이전 실행 실패' : status === 'completed' ? '완료' : '대기 중';
    const project = parent?.project || (row.customTitle ? humanizeSessionText(row.projectTitle) : '')
      || projectLabel('', cwd) || a.project;
    const projectId = parent?.projectId || (cwd ? workspaceKey(cwd) : a.projectId);
    const result = {
      ...a, title: title || a.title, project, projectId, isBusy, runStatus: status,
      sessionStatus: isBusy ? 'running' : 'ready',
      isSubagent: Boolean(rel), parentThreadId: parent?.id || null,
      // 사용자 확인을 기다리는 실행은 '확인 필요'(waiting_user)로 보낸다 — 상단 확인 필요 숫자·말풍선에 잡히게
      state: isRecentError ? 'error' : (status === 'waiting' || status === 'waiting_for_user') ? 'waiting_user' : isBusy ? 'working' : (status === 'completed' && mergedAgeSec <= 300) ? 'celebrating' : 'ready',
      runStartedAt: row.requestedAt || null,
      activity: { ...a.activity, label: isRecentError ? '실행 오류' : status === 'failed' ? '이전 실행 실패' : (nativeLog && nativeLog.isBusy === isBusy ? a.activity.label : label), detail: summarizeToolDetail(a.activity?.action, a.activity?.detail) },
      updatedAt: new Date(mergedUpdatedMs).toISOString(),
      ageSec: mergedAgeSec
    };
    merged.set(row.id, result);
    return result;
  }
  for (const row of threadMap.values()) {
    if (sourceToggles[normalizeProvider(row.provider)]) fromT3(row);
  }
  const t3ByLogId = new Map([...merged.values()].map((a) => [a.id, a]));
  const lookupParent = (a) => {
    const parent = byPath.get(a.sourceParent) || byNative.get(a.provider + ':' + a.nativeParentId);
    return parent && (t3ByLogId.get(parent.id) || parent);
  };
  const all = new Map(t3ByLogId);
  for (const a of logAgents) {
    if (claimed.has(a.id)) continue;
    const parent = lookupParent(a);
    a.isSubagent = Boolean(a.sourceParent || a.nativeParentId);
    a.parentThreadId = parent?.id || null;
    all.set(a.id, a);
  }
  for (const a of all.values()) {
    const visited = new Set([a.id]);
    let root = a;
    while (root.parentThreadId && all.has(root.parentThreadId) && !visited.has(root.parentThreadId)) {
      visited.add(root.parentThreadId);
      root = all.get(root.parentThreadId);
    }
    a.project = root.project;
    a.projectId = root.projectId;
  }
  const visible = [...all.values()].filter((a) => sourceToggles[a.provider]);
  const priority = (a, b) => Number(b.isBusy) - Number(a.isBusy) || a.ageSec - b.ageSec;
  const activeProjectIds = new Set(visible.filter((a) => a.isBusy).map((a) => a.projectId));
  const rootCandidates = visible.filter((a) => !a.isSubagent)
    .sort((a, b) => Number(activeProjectIds.has(b.projectId)) - Number(activeProjectIds.has(a.projectId)) || priority(a, b));
  // First guarantee ALL active/busy sessions AND their full ancestor chains are always retained!
  const visibleById = new Map(visible.map((a) => [a.id, a]));
  const protectedIds = new Set();
  for (const a of visible) {
    if (!a.isBusy) continue;
    let cur = a;
    while (cur && !protectedIds.has(cur.id)) {
      protectedIds.add(cur.id);
      cur = cur.parentThreadId ? visibleById.get(cur.parentThreadId) : null;
    }
  }
  // Deduplicate project IDs BEFORE slicing to 8 so fewer than 8 projects NEVER lose an errored project!
  const projectIds = new Set([...new Set([...activeProjectIds, ...rootCandidates.map((a) => a.projectId)])].slice(0, 8));
  for (const id of protectedIds) {
    const a = visibleById.get(id);
    if (a?.projectId) projectIds.add(a.projectId);
  }
  // Keep at most 4 recent root sessions per project (always keeping protected active roots!)
  const rootPerProj = new Map();
  const roots = [];
  for (const a of rootCandidates) {
    if (!projectIds.has(a.projectId)) continue;
    const cnt = rootPerProj.get(a.projectId) || 0;
    if (protectedIds.has(a.id) || cnt < 4) {
      roots.push(a);
      rootPerProj.set(a.projectId, cnt + 1);
    }
  }
  const included = new Set(roots.map((a) => a.id));
  // Include protected active chains + recent (<= 15 min) subagents, max 6 non-busy per project
  const pending = visible.filter((a) => a.isSubagent && (protectedIds.has(a.id) || a.ageSec <= 900)).sort(priority);
  const children = [];
  const subPerProj = new Map();
  for (let previous = -1; previous !== included.size;) {
    previous = included.size;
    for (const a of pending) {
      if (!included.has(a.id) && included.has(a.parentThreadId)) {
        const sc = subPerProj.get(a.projectId) || 0;
        if (!protectedIds.has(a.id) && sc >= 6) continue;
        included.add(a.id);
        children.push(a);
        subPerProj.set(a.projectId, sc + 1);
      }
    }
  }
  const counts = new Map();
  for (const a of children) if (a.isBusy) counts.set(a.parentThreadId, (counts.get(a.parentThreadId) || 0) + 1);
  const publicAgent = ({ sourcePath, sourceParent, sessionId, nativeParentId, nativeAgentId, ...a }) => ({
    ...a, project: a.project || ('프로젝트 ' + a.projectId.slice(-4).toUpperCase()),
    activeSubagentCount: counts.get(a.id) || 0
  });
  return { agents: roots.map(publicAgent), subagents: children.sort(priority).map(publicAgent) };
}

function queryStandaloneLocalCliState() {
  const claudeFiles = sourceToggles.claude ? collectRecentJsonl(SOURCE_ROOTS.claude, 3, 6) : [];
  const codexFiles = sourceToggles.codex ? collectCodexSessions(SOURCE_ROOTS.codex, 5) : [];
  const geminiFiles = sourceToggles.gemini ? collectRecentGeminiSessions(SOURCE_ROOTS.gemini, 5) : [];
  const agents = [];
  for (const f of claudeFiles) agents.push(parseStandaloneSession(f, 'claude'));
  for (const f of codexFiles) agents.push(parseStandaloneSession(f, 'codex'));
  for (const f of geminiFiles) agents.push(parseGeminiSession(f));

  const { agents: parents, subagents } = mergeSessions(agents, readT3Sessions());
  const officeAgents = [...parents, ...subagents];
  const workingCount = officeAgents.filter((a) => a.isBusy).length;
  const readyCount = officeAgents.filter((a) => !a.isBusy).length;
  const contexts = officeAgents.map((a) => a.contextPct).filter(Number.isFinite);
  const maxCtx = contexts.length ? Math.max(...contexts) : null;
  const feed = [...officeAgents]
    .sort((a, b) => a.ageSec - b.ageSec)
    .filter((a) => a.isBusy || a.activity?.detail || a.ageSec <= 3600)
    .slice(0, 12)
    .map((a) => {
      const cleanDet = summarizeToolDetail(a.activity?.action, a.activity?.detail);
      const lbl = a.activity?.label || (a.isBusy ? '작업 중' : '대기 중');
      return {
        id: `${a.id}:${a.liveStepId}`,
        threadId: a.id,
        threadTitle: a.title,
        provider: a.provider,
        project: a.project,
        icon: a.activity.icon,
        label: lbl,
        detail: cleanDet && cleanDet !== lbl ? cleanDet : '',
        status: a.isBusy ? 'running' : (a.state === 'error' || a.runStatus === 'failed') ? 'failed' : 'completed',
        updatedAt: a.updatedAt
      };
    });

  const providerTotals = Object.fromEntries(SOURCE_KEYS.map((key) => [key, officeAgents.filter((a) => a.provider === key).length]));
  const fakeThreads = officeAgents.map((a) => ({ project_id: a.projectId, title: `${a.title} ${a.activity.detail}`, default_provider: a.provider }));
  const fakeProjects = new Map(officeAgents.map((a) => [a.projectId, { title: a.project }]));

  return {
    ok: true,
    mode: 'standalone_cli',
    sources: describeSources(),
    timestamp: new Date().toISOString(),
    agents: parents,
    subagents,
    feed,
    worldStatus: {
      weather: workingCount > 0 ? 'rebuilding' : 'sunny',
      weatherLabel: workingCount > 0
        ? `단독 CLI 실시간 연동 (${workingCount}개 가동)`
        : (officeAgents.length ? '맑음 · 로컬 CLI 대기 중' : (SOURCE_KEYS.some((k) => sourceToggles[k]) ? '준비 완료 · Claude Code / Codex / Gemini 실행 시 자동 연동' : '연결된 소스 없음 · 프로필에서 Claude / Codex / Gemini 연결')),
      roofIntegrity: 100,
      tokenBurnRate: Math.min(80, workingCount * 22 + 12),
      floodTarget: 0,
      alertReason: null,
      recentErrors: 0,
      loopHits: 0,
      recentCompletions: readyCount,
      recentEdits: officeAgents.filter((a) => a.phase === 'coding').length,
      maxCtx
    },
    summary: {
      totalThreads: officeAgents.length,
      projects: fakeProjects.size,
      todayRuns: officeAgents.length,
      working: workingCount,
      waiting: 0,
      ready: readyCount,
      activeSubagents: subagents.filter((a) => a.isBusy).length,
      byProvider: providerTotals,
      workingByProvider: {
        claude: officeAgents.filter((a) => a.provider === 'claude' && a.isBusy).length,
        codex: officeAgents.filter((a) => a.provider === 'codex' && a.isBusy).length,
        gemini: officeAgents.filter((a) => a.provider === 'gemini' && a.isBusy).length
      }
    },
    domainProfile: computeDomainProfile(fakeThreads, fakeProjects, providerTotals)
  };
}

function queryState() {
  return queryStandaloneLocalCliState();
}

// SSE client registry
const clients = new Set();
let lastPayloadStr = '';
let lastGoodState = queryState();

function broadcastIfChanged(force = false) {
  const next = queryState();
  if (!next.ok) return;
  lastGoodState = next;
  // Compare without volatile ageSec/timestamp to avoid noisy repaints, OR broadcast every 1s for smooth timers
  const str = JSON.stringify(next);
  if (force || str !== lastPayloadStr) {
    lastPayloadStr = str;
    const msg = `data: ${str}\n\n`;
    for (const res of clients) {
      try {
        res.write(msg);
      } catch {
        clients.delete(res);
      }
    }
  }
}

// Poll local session logs every 1 second
setInterval(() => broadcastIfChanged(false), 1000);
setInterval(() => {
  for (const res of clients) {
    try { res.write(': heartbeat\n\n'); } catch { clients.delete(res); }
  }
}, 10000);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm'
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  // External tunnel privacy guard: require ?k=<ACCESS_TOKEN> once, then store in cookie
  if (!isLocalRequest(req)) {
    const cookies = parseCookies(req.headers.cookie);
    const qKey = url.searchParams.get('k');
    if (qKey && qKey === ACCESS_TOKEN) {
      url.searchParams.delete('k');
      const cleanDest = url.pathname + (url.search || '');
      res.writeHead(302, {
        'Set-Cookie': `fg_key=${ACCESS_TOKEN}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000`,
        'Location': cleanDest || '/'
      });
      res.end();
      return;
    }
    if (cookies.fg_key !== ACCESS_TOKEN) {
      res.writeHead(401, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Access denied. Please open with your private FOUNDRY GOD link.');
      return;
    }
  }

  if (url.pathname === '/api/save-trailer' && req.method === 'POST' && isLocalRequest(req)) {
    const ext = url.searchParams.get('ext') === 'webm' ? 'webm' : 'mp4';
    const rawName = String(url.searchParams.get('name') || 'foundry-god-trailer-4x3').replace(/[^a-zA-Z0-9_-]/g, '');
    const outPath = path.join(BASE_DIR,`${rawName || 'foundry-god-trailer-4x3'}.${ext}`);
    const ws = fs.createWriteStream(outPath);
    req.pipe(ws);
    ws.on('finish', () => {
      const size = fs.statSync(outPath).size;
      console.log(`Saved trailer (${size} bytes) -> ${outPath}`);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, path: outPath, size }));
    });
    ws.on('error', (err) => {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    });
    return;
  }

  if (url.pathname === '/api/sources') {
    if (req.method === 'POST') {
      if (!isLocalRequest(req)) { res.writeHead(403); res.end('Local only'); return; }
      const key = String(url.searchParams.get('key') || '').toLowerCase();
      const enabled = url.searchParams.get('enabled') !== '0';
      if (!setSourceToggle(key, enabled)) { res.writeHead(400); res.end('Unknown source'); return; }
      broadcastIfChanged(true);
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ sources: describeSources() }));
    return;
  }

  if (url.pathname === '/api/network') {
    const urls = getNetworkUrls();
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ port: PORT, local: `http://127.0.0.1:${PORT}`, urls }));
    return;
  }

  if (url.pathname === '/api/live-image') {
    const id = url.searchParams.get('id') || '';
    const filePath = liveImageRegistry.get(id);
    let st;
    try { st = filePath ? fs.statSync(filePath) : null; } catch { st = null; }
    if (!st || !st.isFile()) {
      res.writeHead(404); res.end('Not found'); return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : 'image/png';
    const rs = fs.createReadStream(filePath);
    rs.on('error', () => {
      if (!res.headersSent) res.writeHead(404);
      try { res.end(); } catch {}
    });
    rs.once('open', () => {
      res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'public, max-age=30' });
    });
    rs.pipe(res);
    return;
  }

  if (url.pathname === '/api/state') {
    const data = queryState();
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    });
    res.end(JSON.stringify(data.ok ? data : lastGoodState));
    return;
  }

  if (url.pathname === '/api/stream') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    });
    res.write(`data: ${JSON.stringify(lastGoodState)}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  let filePath = url.pathname === '/' ? '/index.html' : url.pathname;
  filePath = path.normalize(filePath).replace(/^(\.\.[/\\])+/, '');
  if (IS_SEA) {
    const key = filePath.split(path.sep).join('/').replace(/^\/+/, '');
    let buf = null;
    try { buf = Buffer.from(sea.getRawAsset(key)); } catch {}
    if (!buf) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(key).toLowerCase()] || 'application/octet-stream' });
    res.end(buf);
    return;
  }
  const abs = path.join(PUBLIC_DIR, filePath);
  if (!abs.startsWith(PUBLIC_DIR) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  const ext = path.extname(abs).toLowerCase();
  const mime = MIME[ext] || 'application/octet-stream';
  if (ext === '.mp4' || ext === '.webm') {
    const stat = fs.statSync(abs);
    const total = stat.size;
    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
      if (!m || (!m[1] && !m[2])) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        res.end();
        return;
      }
      let start, end;
      if (!m[1]) {
        const suffix = parseInt(m[2], 10);
        start = Math.max(0, total - suffix);
        end = total - 1;
      } else {
        start = parseInt(m[1], 10);
        end = m[2] ? Math.min(total - 1, parseInt(m[2], 10)) : total - 1;
      }
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': (end - start) + 1,
        'Content-Type': mime,
        'Cache-Control': 'public, max-age=3600'
      });
      const rs = fs.createReadStream(abs, { start, end });
      rs.on('error', () => { try { res.end(); } catch {} });
      rs.pipe(res);
      return;
    }
    res.writeHead(200, {
      'Content-Length': total,
      'Accept-Ranges': 'bytes',
      'Content-Type': mime,
      'Cache-Control': 'public, max-age=3600'
    });
    const rs = fs.createReadStream(abs);
    rs.on('error', () => { try { res.end(); } catch {} });
    rs.pipe(res);
    return;
  }
  const rs = fs.createReadStream(abs);
  rs.on('error', () => { if (!res.headersSent) res.writeHead(404); try { res.end(); } catch {} });
  res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-cache' });
  rs.pipe(res);
});

function openBrowser() {
  if (process.platform !== 'win32' || process.env.NO_OPEN) return;
  try {
    require('node:child_process').spawn('cmd', ['/c', 'start', '', `http://127.0.0.1:${PORT}`], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  } catch {}
}
server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.log(`이미 실행 중입니다 → http://127.0.0.1:${PORT} 를 엽니다.`);
    if (IS_SEA) openBrowser();
    setTimeout(() => process.exit(0), 1500);
    return;
  }
  console.error(err);
  if (IS_SEA) setTimeout(() => process.exit(1), 8000);
});

server.listen(PORT, HOST, () => {
  if (IS_SEA) openBrowser();
  const netUrls = getNetworkUrls();
  console.log(`FOUNDRY GOD running:`);
  console.log(`  PC:     http://127.0.0.1:${PORT}`);
  for (const u of netUrls) {
    console.log(`  Mobile: ${u.url} (${u.name})`);
  }
  for (const [k, v] of Object.entries(describeSources())) {
    console.log(`  ${v.enabled ? (v.detected ? '[ON] ' : '[--] ') : '[OFF]'} ${v.label.padEnd(12)} ${SOURCE_ROOTS[k]}`);
  }
});
