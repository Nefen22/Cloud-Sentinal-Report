// Generates the report figures as draw.io files (editable) and SVG files
// (rendered to PNG for LaTeX) from one specification, so both stay identical.
//
//   node drawio/build-figures.mjs
//
// Output: drawio/<name>.drawio and drawio/<name>.svg
// Edges carry explicit waypoints and anchors, so draw.io draws the same routes.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const FONT = "Helvetica";

// ---------------------------------------------------------------- palette
const P = {
  ext: { fill: "#dae8fc", stroke: "#6c8ebf" },
  ai: { fill: "#f8cecc", stroke: "#b85450" },
  aws: { fill: "#fff9e6", stroke: "#d6b656" },
  vpc: { fill: "#f5f5f5", stroke: "#999999" },
  subnet: { fill: "#fbfbfb", stroke: "#b3b3b3" },
  sg: { fill: "#f3edf7", stroke: "#9673a6" },
  ec2: { fill: "#eef7ec", stroke: "#82b366" },
  compute: { fill: "#d5e8d4", stroke: "#82b366" },
  storage: { fill: "#e1d5e7", stroke: "#9673a6" },
  sec: { fill: "#e1d5e7", stroke: "#9673a6" },
  mon: { fill: "#ffe6cc", stroke: "#d79b00" },
  logs: { fill: "#eeeeee", stroke: "#666666" },
  flow: { fill: "#e8e0ff", stroke: "#8b5cf6" },
  hash: { fill: "#d7f5ec", stroke: "#12b886" },
  ok: { fill: "#d3f9d8", stroke: "#40c057" },
  white: { fill: "#ffffff", stroke: "#666666" },
  plain: { fill: "#ffffff", stroke: "#333333" },
};
const EDGE = "#374151";

// ---------------------------------------------------------------- helpers
const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function polyLength(pts) {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return len;
}
function pointAt(pts, f) {
  const total = polyLength(pts);
  let target = total * f;
  for (let i = 1; i < pts.length; i++) {
    const seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (target <= seg || i === pts.length - 1) {
      const t = seg === 0 ? 0 : Math.min(1, target / seg);
      return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
    }
    target -= seg;
  }
  return pts[pts.length - 1];
}

// ---------------------------------------------------------------- SVG renderer
function svgText(x, y, lines, { size = 12, anchor = "middle", weight = "normal", color = "#1f2937", style = "normal" } = {}) {
  const lh = size * 1.25;
  const y0 = y - ((lines.length - 1) * lh) / 2;
  return lines
    .map((line, i) => {
      const isSub = typeof line === "object";
      const text = isSub ? line.t : line;
      const sz = isSub ? line.size ?? size - 2 : size;
      const col = isSub ? line.color ?? "#555555" : color;
      const fs_ = isSub && line.mono ? "Consolas, monospace" : FONT;
      return `<text x="${x}" y="${(y0 + i * lh).toFixed(1)}" font-family="${fs_}" font-size="${sz}" font-weight="${isSub ? "normal" : weight}" font-style="${style}" fill="${col}" text-anchor="${anchor}" dominant-baseline="central">${esc(text)}</text>`;
    })
    .join("");
}

function renderSvg(fig) {
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${fig.w}" height="${fig.h}" viewBox="0 0 ${fig.w} ${fig.h}">`);
  out.push(`<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${EDGE}"/></marker></defs>`);
  out.push(`<rect width="100%" height="100%" fill="#ffffff"/>`);

  for (const n of fig.nodes) {
    const c = P[n.pal ?? "white"];
    const dash = n.dashed ? ` stroke-dasharray="6 4"` : "";
    if (n.kind === "group") {
      out.push(`<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="8" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"${dash}/>`);
      out.push(svgText(n.x + 10, n.y + 14, [n.label], { size: 13, anchor: "start", weight: "bold", color: "#333333" }));
      continue;
    }
    if (n.kind === "lifeline") {
      out.push(`<line x1="${n.x + n.w / 2}" y1="${n.y + n.h}" x2="${n.x + n.w / 2}" y2="${n.y2}" stroke="#9ca3af" stroke-width="1.2" stroke-dasharray="5 4"/>`);
    }
    if (n.kind === "cyl") {
      const ry = 9;
      out.push(`<path d="M${n.x},${n.y + ry} L${n.x},${n.y + n.h - ry} A${n.w / 2},${ry} 0 0 0 ${n.x + n.w},${n.y + n.h - ry} L${n.x + n.w},${n.y + ry} A${n.w / 2},${ry} 0 0 0 ${n.x},${n.y + ry} Z" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"${dash}/>`);
      out.push(`<path d="M${n.x},${n.y + ry} A${n.w / 2},${ry} 0 0 0 ${n.x + n.w},${n.y + ry}" fill="none" stroke="${c.stroke}" stroke-width="1.5"/>`);
      out.push(svgText(n.x + n.w / 2, n.y + n.h / 2 + 5, n.lines, { size: n.size ?? 12 }));
      continue;
    }
    if (n.kind === "note") {
      out.push(`<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="4" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1"${dash}/>`);
      out.push(svgText(n.x + n.w / 2, n.y + n.h / 2, n.lines, { size: n.size ?? 11, color: "#444444" }));
      continue;
    }
    const rx = n.kind === "pill" ? n.h / 2 : 8;
    out.push(`<rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${rx}" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.5"${dash}/>`);
    out.push(svgText(n.x + n.w / 2, n.y + n.h / 2, n.lines, { size: n.size ?? 12, weight: n.bold ? "bold" : "normal" }));
  }

  for (const e of fig.edges) {
    const d = e.pts.map((p, i) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ");
    const dash = e.dashed ? ` stroke-dasharray="6 4"` : "";
    const start = e.bidir ? ` marker-start="url(#arr)"` : "";
    const end = e.noArrow ? "" : ` marker-end="url(#arr)"`;
    out.push(`<path d="${d}" fill="none" stroke="${EDGE}" stroke-width="1.5"${dash}${start}${end}/>`);
    if (e.label) {
      const [px, py] = pointAt(e.pts, e.lf ?? 0.5);
      const [dx, dy] = e.lo ?? [0, -10];
      const lines = Array.isArray(e.label) ? e.label : [e.label];
      const anchor = e.la ?? "middle";
      const size = e.ls ?? 11;
      // white halo behind the label
      const maxLen = Math.max(...lines.map((l) => l.length));
      const bw = maxLen * size * 0.52 + 6;
      const bh = lines.length * size * 1.25 + 2;
      const bx = anchor === "start" ? px + dx - 3 : anchor === "end" ? px + dx - bw + 3 : px + dx - bw / 2;
      out.push(`<rect x="${bx.toFixed(1)}" y="${(py + dy - bh / 2).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" fill="#ffffff" fill-opacity="0.9"/>`);
      out.push(svgText(px + dx, py + dy, lines, { size, anchor, color: "#374151", style: e.italic ? "italic" : "normal" }));
    }
  }
  out.push(`</svg>`);
  return out.join("\n");
}

// ---------------------------------------------------------------- draw.io writer
function drawioLabel(lines) {
  return lines
    .map((l) =>
      typeof l === "object"
        ? `<span style="font-size:${l.size ?? 10}px;color:${l.color ?? "#555555"}${l.mono ? ";font-family:Consolas" : ""}">${esc(l.t)}</span>`
        : esc(l),
    )
    .join("<br>");
}

function renderDrawio(fig) {
  const cells = [];
  const byId = Object.fromEntries(fig.nodes.map((n) => [n.id, n]));
  for (const n of fig.nodes) {
    const c = P[n.pal ?? "white"];
    let style;
    let value;
    if (n.kind === "group") {
      style = `rounded=1;arcSize=2;whiteSpace=wrap;html=1;fillColor=${c.fill};strokeColor=${c.stroke};strokeWidth=1.5;align=left;verticalAlign=top;spacingLeft=8;spacingTop=2;fontStyle=1;fontSize=13;fontFamily=${FONT};container=0;`;
      value = esc(n.label);
    } else {
      const shape =
        n.kind === "cyl"
          ? "shape=cylinder3;boundedLbl=1;backgroundOutline=1;size=9;"
          : n.kind === "pill"
            ? "rounded=1;arcSize=50;"
            : n.kind === "note"
              ? "rounded=1;arcSize=6;strokeWidth=1;fontColor=#444444;"
              : "rounded=1;arcSize=12;";
      style = `${shape}whiteSpace=wrap;html=1;fillColor=${c.fill};strokeColor=${c.stroke};strokeWidth=1.5;fontSize=${n.size ?? 12};fontFamily=${FONT};${n.bold ? "fontStyle=1;" : ""}`;
      value = drawioLabel(n.lines);
    }
    if (n.dashed) style += "dashed=1;";
    cells.push(
      `<mxCell id="${n.id}" value="${esc(value)}" style="${style}" vertex="1" parent="1"><mxGeometry x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" as="geometry"/></mxCell>`,
    );
    if (n.kind === "lifeline") {
      const x = n.x + n.w / 2;
      cells.push(
        `<mxCell id="${n.id}_line" style="endArrow=none;html=1;dashed=1;strokeColor=#9ca3af;strokeWidth=1.2;" edge="1" parent="1"><mxGeometry relative="1" as="geometry"><mxPoint x="${x}" y="${n.y + n.h}" as="sourcePoint"/><mxPoint x="${x}" y="${n.y2}" as="targetPoint"/></mxGeometry></mxCell>`,
      );
    }
  }

  fig.edges.forEach((e, i) => {
    const first = e.pts[0];
    const last = e.pts[e.pts.length - 1];
    const s = e.from && byId[e.from];
    const t = e.to && byId[e.to];
    let style = `edgeStyle=none;rounded=1;html=1;strokeColor=${EDGE};strokeWidth=1.5;fontSize=${e.ls ?? 11};fontFamily=${FONT};fontColor=#374151;labelBackgroundColor=#ffffff;`;
    style += e.noArrow ? "endArrow=none;" : "endArrow=block;endFill=1;";
    if (e.bidir) style += "startArrow=block;startFill=1;";
    if (e.dashed) style += "dashed=1;";
    if (e.italic) style += "fontStyle=2;";
    let attrs = "";
    if (s) {
      style += `exitX=${((first[0] - s.x) / s.w).toFixed(4)};exitY=${((first[1] - s.y) / s.h).toFixed(4)};exitDx=0;exitDy=0;`;
      attrs += ` source="${s.id}"`;
    }
    if (t) {
      style += `entryX=${((last[0] - t.x) / t.w).toFixed(4)};entryY=${((last[1] - t.y) / t.h).toFixed(4)};entryDx=0;entryDy=0;`;
      attrs += ` target="${t.id}"`;
    }
    const lines = e.label ? (Array.isArray(e.label) ? e.label : [e.label]) : [];
    const value = esc(lines.map(esc).join("<br>"));
    const waypoints = e.pts.slice(1, -1).map((p) => `<mxPoint x="${p[0]}" y="${p[1]}"/>`).join("");
    const lf = e.lf ?? 0.5;
    const [dx, dy] = e.lo ?? [0, -10];
    // label anchor in draw.io: relative x in [-1, 1] along the path, plus an absolute offset
    let ox = dx;
    if (e.la === "start") ox += (Math.max(...lines.map((l) => l.length), 0) * (e.ls ?? 11) * 0.52) / 2;
    if (e.la === "end") ox -= (Math.max(...lines.map((l) => l.length), 0) * (e.ls ?? 11) * 0.52) / 2;
    cells.push(
      `<mxCell id="e${i}_${e.from ?? "p"}_${e.to ?? "p"}" value="${value}" style="${style}" edge="1" parent="1"${attrs}><mxGeometry x="${(lf * 2 - 1).toFixed(3)}" relative="1" as="geometry"><mxPoint x="${ox.toFixed(1)}" y="${dy}" as="offset"/><mxPoint x="${first[0]}" y="${first[1]}" as="sourcePoint"/><mxPoint x="${last[0]}" y="${last[1]}" as="targetPoint"/>${waypoints ? `<Array as="points">${waypoints}</Array>` : ""}</mxGeometry></mxCell>`,
    );
  });

  return `<?xml version="1.0" encoding="UTF-8"?>
<mxfile host="app.diagrams.net" agent="Cloud Sentinel report figure generator" type="device">
  <diagram id="${fig.name}" name="${esc(fig.title)}">
    <mxGraphModel dx="${fig.w}" dy="${fig.h}" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="${fig.w}" pageHeight="${fig.h}" math="0" shadow="0">
      <root>
        <mxCell id="0"/>
        <mxCell id="1" parent="0"/>
        ${cells.join("\n        ")}
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>
`;
}

// ---------------------------------------------------------------- node helpers
const box = (id, x, y, w, h, pal, lines, extra = {}) => ({ id, x, y, w, h, pal, lines, ...extra });
const grp = (id, x, y, w, h, pal, label, extra = {}) => ({ id, kind: "group", x, y, w, h, pal, label, ...extra });
const sub = (t, extra = {}) => ({ t, ...extra });
const mid = (n, side, f = 0.5) => {
  if (side === "top") return [n.x + n.w * f, n.y];
  if (side === "bottom") return [n.x + n.w * f, n.y + n.h];
  if (side === "left") return [n.x, n.y + n.h * f];
  return [n.x + n.w, n.y + n.h * f];
};

// ================================================================ figure 1: AWS deployment
function awsFigure() {
  const N = {};
  const add = (n) => (N[n.id] = n);

  add(grp("g_ext", 20, 20, 1360, 135, "ext", "Internet và dịch vụ bên ngoài"));
  add(box("operator", 40, 62, 185, 66, "white", ["Trình duyệt", sub("người vận hành")]));
  add(box("webhook", 237, 62, 150, 66, "white", ["Discord / Slack", sub("webhook (tuỳ chọn)")], { dashed: true }));
  add(box("deepseek", 880, 55, 230, 80, "ai", ["DeepSeek API", sub("api.deepseek.com", { mono: true }), sub("/chat/completions, JSON mode")], { kind: "pill" }));
  add(box("email", 1160, 62, 190, 66, "white", ["Email cảnh báo", sub("SNS: alarm, budget")]));

  add(grp("g_aws", 20, 175, 1360, 560, "aws", "AWS Cloud — ap-southeast-1"));
  add(box("cloudfront", 40, 220, 250, 74, "ext", ["Amazon CloudFront", sub("TLS *.cloudfront.net", { mono: true }), sub("caching tắt, HTTPS bắt buộc")]));
  add(grp("g_vpc", 330, 210, 620, 505, "vpc", "VPC 10.42.0.0/16"));
  add(grp("g_subnet", 350, 245, 580, 455, "subnet", "Public subnet 10.42.1.0/24"));
  add(grp("g_sg", 370, 280, 540, 405, "sg", "Security group: 80 chỉ từ CloudFront; 8501, 443 đóng"));
  add(grp("g_ec2", 390, 315, 500, 355, "ec2", "EC2 t3.micro — Ubuntu 24.04, Elastic IP"));
  add(box("nginx", 420, 355, 180, 56, "compute", ["Nginx :80", sub("reverse proxy, rate limit")]));
  add(box("backend", 420, 440, 200, 76, "compute", ["Cloud Sentinel backend", sub("Node.js 22 + Hono, systemd"), sub("127.0.0.1:8501", { mono: true })], { bold: true }));
  add(box("logs", 660, 350, 205, 66, "logs", [sub("chỉ đọc (nhóm adm)", { size: 10 }), sub("/var/log/auth.log", { mono: true, color: "#1f2937", size: 11 }), sub("/var/log/nginx/access.log", { mono: true, color: "#1f2937", size: 11 })]));
  add(box("sqlite", 660, 440, 205, 76, "storage", ["SQLite WAL", sub("/var/lib/cloud-sentinel", { mono: true })], { kind: "cyl" }));
  add(box("imds", 660, 560, 205, 56, "sec", ["EC2 IMDSv2", sub("token bắt buộc, hop limit 1")]));
  add(box("cwagent", 420, 560, 200, 56, "mon", ["CloudWatch agent", sub("log backend đã làm sạch")]));

  add(grp("g_managed", 990, 210, 370, 505, "aws", "Dịch vụ AWS được quản lý"));
  add(box("ssm", 1010, 250, 330, 62, "sec", ["SSM Parameter Store", sub("DeepSeek key, operator token (SecureString)")]));
  add(box("iam", 1010, 325, 330, 56, "sec", ["IAM role + instance profile", sub("quyền tối thiểu: SSM, S3, CloudWatch")]));
  add(box("s3", 1010, 395, 330, 66, "storage", ["S3 bucket (private, mã hoá)", sub("artifacts/backend.zip, backups/")], { kind: "cyl" }));
  add(box("cw", 1010, 475, 330, 56, "mon", ["CloudWatch Logs + alarms", sub("CPU > 80%, status check")]));
  add(box("budget", 1010, 545, 330, 56, "mon", ["AWS Budgets", sub("ngưỡng 5 USD/tháng")]));
  add(box("session", 1010, 615, 330, 56, "sec", ["SSM Session Manager", sub("quản trị, port forwarding; không cần SSH")]));

  add(grp("g_dev", 20, 755, 1360, 85, "logs", "Máy của người triển khai"));
  add(box("terraform", 40, 775, 300, 52, "white", ["Terraform", sub("deploy/terraform/*.tf", { mono: true })]));
  add(box("tfnote", 380, 780, 960, 42, "white", ["terraform apply tạo VPC, subnet, security group, EC2 + Elastic IP, CloudFront, IAM, SSM, S3, CloudWatch, Budget;", "user_data tải backend.zip từ S3, đọc secrets từ SSM rồi bật dịch vụ systemd"], { kind: "note", size: 11 }));

  const E = [];
  const e = (o) => E.push(o);
  // operator -> cloudfront
  e({ from: "operator", to: "cloudfront", pts: [[218, 128], [218, 220]], label: "HTTPS 443", lf: 0.15, lo: [6, 0], la: "start", bidir: true, ls: 10 });
  // cloudfront -> nginx
  e({ from: "cloudfront", to: "nginx", pts: [[290, 257], [355, 257], [355, 383], [420, 383]], label: "HTTP 80", lf: 0.9, lo: [0, -10], ls: 10 });
  // nginx -> backend
  e({ from: "nginx", to: "backend", pts: [[510, 411], [510, 440]], label: "proxy", lo: [24, 0] });
  // logs -> backend
  e({ from: "logs", to: "backend", pts: [[660, 383], [642, 383], [642, 470], [620, 470]] });
  // backend -> sqlite
  e({ from: "backend", to: "sqlite", pts: [[620, 495], [660, 495]] });
  // imds -> backend
  e({ from: "imds", to: "backend", pts: [[660, 588], [632, 588], [632, 508], [620, 508]], label: "telemetry", lf: 0.5, lo: [4, 0], la: "start", ls: 10 });
  // backend -> cloudwatch agent
  e({ from: "backend", to: "cwagent", pts: [[520, 516], [520, 560]], label: "JSON log", lo: [32, 0], ls: 10 });
  // backend -> deepseek
  e({ from: "backend", to: "deepseek", pts: [[600, 440], [600, 425], [878, 425], [878, 165], [995, 165], [995, 135]], label: "HTTPS: log đã làm sạch + telemetry → verdict JSON", lf: 0.77, lo: [-150, -10], bidir: true });
  // backend -> webhook (optional)
  e({ from: "backend", to: "webhook", pts: [[420, 478], [312, 478], [312, 128]], label: ["HIGH /", "CRITICAL"], lf: 0.2, lo: [-6, 0], la: "end", dashed: true, ls: 10 });
  // ssm -> ec2
  e({ from: "ssm", to: "g_ec2", pts: [[1010, 281], [950, 281], [950, 335], [890, 335]], label: "secrets lúc boot", lf: 0.15, lo: [0, -10], ls: 10 });
  // s3 <-> ec2
  e({ from: "s3", to: "g_ec2", pts: [[1010, 428], [890, 428]], label: ["artifact ↓", "backup ↑"], lo: [0, -16], bidir: true, ls: 10 });
  // cw agent -> cloudwatch
  e({ from: "cwagent", to: "cw", pts: [[600, 616], [600, 645], [960, 645], [960, 503], [1010, 503]], label: "CloudWatch Logs", lf: 0.45, lo: [0, -10], ls: 10 });
  // cloudwatch -> email
  e({ from: "cw", to: "email", pts: [[1340, 503], [1366, 503], [1366, 160], [1255, 160], [1255, 128]], label: "alarm", lf: 0.85, lo: [0, -9], ls: 10 });
  // terraform -> aws
  e({ from: "terraform", to: "g_aws", pts: [[190, 775], [190, 735]], label: "terraform apply", lo: [52, 0], dashed: true, ls: 10 });

  return { name: "aws-deployment", title: "Cloud Sentinel trên AWS", w: 1400, h: 860, nodes: Object.values(N), edges: E };
}

// ================================================================ figure 2: backend pipeline
function pipelineFigure() {
  const N = {};
  const add = (n) => (N[n.id] = n);
  const W = 180, H = 66;
  const col = (i) => 20 + i * 225;
  const R1 = 50, R2 = 200, R3 = 350;

  add(grp("g_host", 10, 10, 1100, 440, "ec2", "Backend Cloud Sentinel (một tiến trình Node.js)"));
  add(box("files", col(0), R1, W, H, "logs", ["auth.log + access.log", sub("chỉ đọc")]));
  add(box("tailer", col(1), R1, W, H, "flow", ["Incremental tailer", sub("offset byte, xử lý xoay log"), sub("đọc mỗi 1 s")]));
  add(box("sanitize", col(2), R1, W, H, "flow", ["Sanitizer", sub("xoá bí mật, giữ IP nguồn")]));
  add(box("batch", col(3), R1, W, H, "flow", ["Batcher", sub("40 dòng hoặc 10 s"), sub("cách lần trước ≥ 30 s")]));
  add(box("window", col(4), R1, W, H, "hash", ["Cửa sổ 50 dòng", sub("+ băm SHA-256")]));

  add(box("triage", col(4), R2, W, H, "flow", ["Triage service", sub("single-flight"), sub("bỏ qua nếu băm đã có")], { bold: true }));
  add(box("llm", col(3), R2, W, H, "flow", ["LLM client", sub("retry + backoff, timeout"), sub("json_schema / json_object")]));
  add(box("provider", col(2), R2, W, H, "ai", ["DeepSeek API", sub("hoặc mock / vLLM")], { kind: "pill" }));
  add(box("zod", col(1), R2, W, H, "ok", ["Kiểm tra Zod", sub("lược đồ chặt, .strict()")]));
  add(box("sqlite", col(0), R2, W, H, "storage", ["SQLite WAL", sub("bảng incidents")], { kind: "cyl" }));

  add(box("sse", col(0), R3, W, H, "hash", ["SSE /api/stream", sub("new_incident")]));
  add(box("dash", col(1), R3, W, H, "ext", ["Dashboard", sub("HTML/CSS/JS tĩnh")], { bold: true }));
  add(box("live", col(3), R3, W, H, "hash", ["Bộ đệm 300 dòng", sub("SSE /api/logs/stream")]));
  add(box("hook", col(4), R3, W, H, "ai", ["Webhook", sub("Discord / Slack")], { dashed: true }));

  const E = [];
  const e = (o) => E.push(o);
  const r = (n) => mid(N[n], "right");
  const l = (n) => mid(N[n], "left");
  e({ from: "files", to: "tailer", pts: [r("files"), l("tailer")] });
  e({ from: "tailer", to: "sanitize", pts: [r("tailer"), l("sanitize")] });
  e({ from: "sanitize", to: "batch", pts: [r("sanitize"), l("batch")] });
  e({ from: "batch", to: "window", pts: [r("batch"), l("window")] });
  e({ from: "window", to: "triage", pts: [mid(N.window, "bottom"), mid(N.triage, "top")] });
  e({ from: "triage", to: "llm", pts: [l("triage"), r("llm")] });
  e({ from: "llm", to: "provider", pts: [l("llm"), r("provider")], label: "HTTPS", lf: 0.6, lo: [0, -10], bidir: true, ls: 10 });
  e({ from: "provider", to: "zod", pts: [l("provider"), r("zod")], label: "JSON", lo: [0, -10], ls: 10 });
  e({ from: "zod", to: "sqlite", pts: [l("zod"), r("sqlite")], label: "hợp lệ", lo: [0, -10], ls: 10 });
  e({ from: "sqlite", to: "sse", pts: [mid(N.sqlite, "bottom"), mid(N.sse, "top")] });
  e({ from: "sse", to: "dash", pts: [r("sse"), l("dash")] });
  const sb = mid(N.sanitize, "bottom", 0.5);
  e({ from: "sanitize", to: "live", pts: [sb, [sb[0], 150], [col(3) - 6, 150], [col(3) - 6, R3 + H / 2], l("live")], label: "dòng đã làm sạch", lf: 0.22, lo: [0, -9], ls: 10 });
  e({ from: "live", to: "dash", pts: [mid(N.live, "bottom"), [col(3) + W / 2, R3 + H + 20], [col(1) + W / 2, R3 + H + 20], mid(N.dash, "bottom")], label: "log trực tiếp", lf: 0.5, lo: [0, -9], ls: 10 });
  e({ from: "triage", to: "hook", pts: [mid(N.triage, "bottom"), mid(N.hook, "top")], label: "HIGH / CRITICAL", lo: [52, 0], dashed: true, ls: 10 });

  return { name: "pipeline", title: "Luồng xử lý trong backend", w: 1120, h: 460, nodes: Object.values(N), edges: E };
}

// ================================================================ figure 3: sequence diagram
function sequenceFigure() {
  const names = [
    ["src", ["sshd / Nginx", sub("ghi log")]],
    ["agent", ["Log agent", sub("tailer + batcher")]],
    ["triage", ["Triage service"]],
    ["db", ["SQLite"]],
    ["llm", ["DeepSeek API"]],
    ["ui", ["Dashboard", sub("SSE")]],
    ["hook", ["Webhook"]],
  ];
  const W = 130, H = 48, gap = 160, top = 20, bottom = 650;
  const nodes = names.map(([id, lines], i) => ({
    id, kind: "lifeline", x: 20 + i * gap, y: top, w: W, h: H, y2: bottom,
    pal: id === "llm" ? "ai" : id === "db" ? "storage" : id === "ui" ? "ext" : id === "hook" ? "white" : "flow", lines, bold: false,
  }));
  const X = Object.fromEntries(nodes.map((n) => [n.id, n.x + n.w / 2]));
  const E = [];
  let y = 100;
  const msg = (a, b, label, opts = {}) => {
    E.push({ pts: [[X[a] + (X[b] > X[a] ? 0 : 0), y], [X[b], y]], label, lo: [0, -9], ls: 11, ...opts });
    y += opts.step ?? 44;
  };
  const self = (a, label, opts = {}) => {
    E.push({ pts: [[X[a], y], [X[a] + 34, y], [X[a] + 34, y + 20], [X[a], y + 20]], label, lf: 0.5, lo: [6, 0], la: "start", ls: 11, ...opts });
    y += opts.step ?? 50;
  };

  msg("src", "agent", "1. ghi dòng mới (Failed password, GET /.env ...)");
  self("agent", "2. mỗi 1 s: đọc byte mới từ offset, làm sạch từng dòng");
  self("agent", "3. đủ 40 dòng hoặc 10 s, và cách lần trước ≥ 30 s");
  msg("agent", "triage", "4. cửa sổ 50 dòng + SHA-256");
  msg("triage", "db", "5. tìm sự cố theo băm");
  msg("db", "triage", "6. không có (nếu có: dừng, không gọi LLM)", { dashed: true });
  msg("triage", "llm", "7. POST /chat/completions (log + telemetry)", { bidir: false });
  msg("llm", "triage", "8. JSON verdict", { dashed: true });
  self("triage", "9. kiểm tra Zod; lỗi tạm thời thì thử lại");
  msg("triage", "db", "10. INSERT incident");
  msg("triage", "ui", "11. SSE new_incident", { lf: 0.75 });
  msg("triage", "hook", "12. nếu HIGH / CRITICAL", { dashed: true, lf: 0.8 });

  return { name: "sequence", title: "Trình tự một lần phân tích", w: 1130, h: 665, nodes, edges: E };
}

// ---------------------------------------------------------------- main
for (const fig of [awsFigure(), pipelineFigure(), sequenceFigure()]) {
  fs.writeFileSync(path.join(DIR, `${fig.name}.drawio`), renderDrawio(fig));
  fs.writeFileSync(path.join(DIR, `${fig.name}.svg`), renderSvg(fig));
  console.log(`wrote ${fig.name}.drawio and ${fig.name}.svg (${fig.w}x${fig.h})`);
}
