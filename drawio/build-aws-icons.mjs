// Generates aws-deployment-icons.drawio: the AWS deployment diagram drawn with
// draw.io's AWS 2021+ (mxgraph.aws4) shapes. Run: node drawio/build-aws-icons.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const esc = (s) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const FONT = "fontFamily=Helvetica;fontSize=11;";
const GROUP = "shape=mxgraph.aws4.group;container=1;collapsible=0;recursiveResize=0;pointerEvents=0;outlineConnect=0;gradientColor=none;html=1;whiteSpace=wrap;verticalAlign=top;align=left;spacingLeft=30;dashed=0;fontStyle=1;" + FONT;
const ICON = "sketch=0;outlineConnect=0;gradientColor=none;strokeColor=none;dashed=0;verticalLabelPosition=bottom;verticalAlign=top;align=center;html=1;fontColor=#232F3E;aspect=fixed;pointerEvents=1;" + FONT;
const RES = (res, color) => `${ICON}shape=mxgraph.aws4.resourceIcon;resIcon=mxgraph.aws4.${res};fillColor=${color};strokeColor=#ffffff;`;
const SHP = (shape, color) => `${ICON}shape=mxgraph.aws4.${shape};fillColor=${color};`;
const BOX = (fill, stroke) => `rounded=1;whiteSpace=wrap;html=1;arcSize=12;fillColor=${fill};strokeColor=${stroke};fontStyle=1;${FONT}`;

// Absolute coordinates; children are converted to parent-relative on output.
const V = [
  { id: "title", v: "Cloud Sentinel - AWS deployment", x: 0, y: 0, w: 420, h: 30,
    s: "text;html=1;align=left;verticalAlign=middle;fontStyle=1;fontSize=20;fontFamily=Helvetica;" },
  { id: "aws", v: "AWS Cloud - ap-southeast-1", x: 210, y: 42, w: 1140, h: 890,
    s: GROUP + "grIcon=mxgraph.aws4.group_aws_cloud;strokeColor=#AAB7B8;fillColor=none;fontColor=#AAB7B8;" },
  { id: "vpc", p: "aws", v: "VPC 10.42.0.0/16", x: 260, y: 302, w: 700, h: 590,
    s: GROUP + "grIcon=mxgraph.aws4.group_vpc2;strokeColor=#8C4FFF;fillColor=none;fontColor=#8C4FFF;" },
  { id: "subnet", p: "vpc", v: "Public subnet 10.42.1.0/24", x: 300, y: 352, w: 620, h: 510,
    s: GROUP + "grIcon=mxgraph.aws4.group_security_group;grStroke=0;strokeColor=#7AA116;fillColor=#F2F6E8;fontColor=#248814;" },
  { id: "sg", p: "subnet", v: "Security group - port 80 from CloudFront edges only", x: 330, y: 412, w: 560, h: 420,
    s: "container=1;collapsible=0;recursiveResize=0;fillColor=none;strokeColor=#DD3522;dashed=1;verticalAlign=top;align=left;spacingLeft=10;html=1;whiteSpace=wrap;fontColor=#DD3522;fontStyle=1;" + FONT },
  { id: "ec2", p: "sg", v: "EC2 t3.micro - Ubuntu 24.04", x: 360, y: 472, w: 500, h: 330,
    s: GROUP + "grIcon=mxgraph.aws4.group_ec2_instance_contents;strokeColor=#D86613;fillColor=none;fontColor=#D86613;" },

  { id: "operator", v: "Operator<br>browser", x: 0, y: 193, w: 180, h: 70, s: BOX("#dae8fc", "#6c8ebf") },
  { id: "cloudfront", p: "aws", v: "CloudFront<br>TLS *.cloudfront.net", x: 270, y: 152, w: 78, h: 78,
    s: RES("cloudfront", "#8C4FFF") },

  { id: "nginx", p: "ec2", v: "Nginx<br>:80 origin", x: 385, y: 533, w: 200, h: 60, s: BOX("#d5e8d4", "#82b366") },
  { id: "api", p: "ec2", v: "Cloud Sentinel API<br>127.0.0.1:8501", x: 630, y: 533, w: 200, h: 60, s: BOX("#d5e8d4", "#82b366") },
  { id: "agent", p: "ec2", v: "Log agent<br>read, sanitize, batch", x: 385, y: 643, w: 200, h: 60, s: BOX("#d5e8d4", "#82b366") },
  { id: "sqlite", p: "ec2", v: "SQLite WAL<br>incidents", x: 630, y: 640, w: 200, h: 66,
    s: "shape=cylinder3;whiteSpace=wrap;html=1;boundedLbl=1;backgroundOutline=1;size=10;fillColor=#e1d5e7;strokeColor=#9673a6;" + FONT },
  { id: "logs", p: "ec2", v: "auth.log + nginx access.log - read-only", x: 385, y: 733, w: 445, h: 50,
    s: "shape=note;whiteSpace=wrap;html=1;backgroundOutline=1;size=12;fillColor=#fff2cc;strokeColor=#d6b656;" + FONT },

  { id: "ssm", p: "aws", v: "SSM Parameter Store<br>DeepSeek key, operator token", x: 1080, y: 302, w: 78, h: 78,
    s: SHP("parameter_store", "#E7157B") },
  { id: "iam", p: "aws", v: "IAM role<br>SSM, S3, CloudWatch", x: 1080, y: 445, w: 78, h: 50,
    s: SHP("role", "#DD344C") },
  { id: "s3", p: "aws", v: "S3 backups<br>private bucket", x: 1079, y: 541, w: 76, h: 78,
    s: SHP("bucket", "#7AA116") },
  { id: "cwlogs", p: "aws", v: "CloudWatch Logs<br>sanitized backend log", x: 1080, y: 668, w: 78, h: 60,
    s: SHP("cloudwatch_logs", "#E7157B") },
  { id: "sns", p: "aws", v: "SNS<br>HIGH / CRITICAL alerts", x: 1230, y: 672, w: 78, h: 78,
    s: RES("sns", "#E7157B") },
  { id: "budgets", p: "aws", v: "AWS Budgets<br>monthly guardrail", x: 1080, y: 782, w: 78, h: 78,
    s: RES("budgets", "#7AA116") },

  { id: "deepseek", v: "DeepSeek API<br>api.deepseek.com", x: 1390, y: 150, w: 140, h: 75,
    s: "ellipse;shape=cloud;whiteSpace=wrap;html=1;fillColor=#f5f5f5;strokeColor=#666666;fontStyle=1;" + FONT },
  { id: "email", v: "Operator email<br>SNS subscription", x: 1390, y: 712, w: 140, h: 70, s: BOX("#f5f5f5", "#666666") },

  { id: "legend", v: "Dashed: secrets, backup, webhook, and admin paths", x: 212, y: 945, w: 400, h: 24,
    s: "text;html=1;align=left;verticalAlign=middle;fontSize=11;fontColor=#333333;fontFamily=Helvetica;" },
];

// e: [id, from, to, label, {exit/entry anchors, waypoints, dashed, both, noArrow}]
const E = [
  ["e1", "operator", "cloudfront", "HTTPS 443", { ex: [1, 0.5], en: [0, 0.5], pts: [[225, 228], [225, 191]] }],
  ["e2", "cloudfront", "nginx", "HTTP 80 - prefix list", { ex: [1, 0.5], en: [0.5, 0], pts: [[485, 191]] }],
  ["e3", "nginx", "api", "proxy", { ex: [1, 0.5], en: [0, 0.5] }],
  ["e4", "api", "deepseek", "HTTPS JSON", { ex: [0.5, 0], en: [0, 0.5], pts: [[730, 186]] }],
  ["e5", "ssm", "api", "secrets at boot", { ex: [0, 0.5], en: [0.6, 0], pts: [[750, 341]], dashed: true }],
  ["e6", "iam", "api", "instance profile", { ex: [0, 0.5], en: [0.7, 0], pts: [[770, 468]], noArrow: true }],
  ["e7", "operator", "api", "SSM port forward (admin)", { ex: [0.5, 1], en: [0.4, 0], pts: [[90, 397], [710, 397]], dashed: true }],
  ["e8", "api", "s3", "SQLite backup", { ex: [1, 0.5], en: [0, 0.5], pts: [[968, 563], [968, 580]], dashed: true }],
  ["e9", "api", "cwlogs", "sanitized logs", { ex: [1, 0.7], en: [0, 0.5], pts: [[940, 575], [940, 701]], lx: 0.55 }],
  ["e10", "api", "sns", "webhook", { ex: [1, 0.85], en: [0.5, 0], pts: [[955, 584], [955, 657], [1269, 657]], dashed: true }],
  ["e11", "cwlogs", "sns", "alarms", { ex: [1, 0.5], en: [0, 0.5] }],
  ["e12", "sns", "email", "email", { ex: [1, 0.5], en: [0, 0.5], pts: [[1350, 711], [1350, 747]] }],
  ["e13", "agent", "api", "sanitized batch", { ex: [0.5, 0], en: [0.4, 1], pts: [[485, 615], [710, 615]] }],
  ["e14", "api", "sqlite", "store incidents", { ex: [0.5, 1], en: [0.5, 0], both: true }],
  ["e15", "logs", "agent", "read-only", { ex: [0.5, 0], en: [1, 0.5], pts: [[607, 673]] }],
];

const byId = Object.fromEntries(V.map((n) => [n.id, n]));
const cells = ['<mxCell id="0" />', '<mxCell id="1" parent="0" />'];
for (const n of V) {
  const parent = n.p ? byId[n.p] : null;
  const x = n.x - (parent ? parent.x : 0);
  const y = n.y - (parent ? parent.y : 0);
  cells.push(
    `<mxCell id="${n.id}" value="${esc(n.v)}" style="${esc(n.s)}" vertex="1" parent="${n.p ?? 1}">` +
      `<mxGeometry x="${x}" y="${y}" width="${n.w}" height="${n.h}" as="geometry" /></mxCell>`,
  );
}
for (const [id, from, to, label, o] of E) {
  const style = [
    "edgeStyle=orthogonalEdgeStyle;rounded=0;html=1;orthogonalLoop=1;jettySize=auto;",
    "strokeColor=#333333;strokeWidth=1;fontSize=10;fontFamily=Helvetica;fontColor=#333333;labelBackgroundColor=#ffffff;",
    `exitX=${o.ex[0]};exitY=${o.ex[1]};exitDx=0;exitDy=0;entryX=${o.en[0]};entryY=${o.en[1]};entryDx=0;entryDy=0;`,
    o.dashed ? "dashed=1;dashPattern=6 4;" : "",
    o.noArrow ? "endArrow=none;" : "endArrow=block;endFill=1;endSize=6;",
    o.both ? "startArrow=block;startFill=1;startSize=6;" : "",
  ].join("");
  const pts = (o.pts ?? []).map(([x, y]) => `<mxPoint x="${x}" y="${y}" />`).join("");
  cells.push(
    `<mxCell id="${id}" value="${esc(label)}" style="${esc(style)}" edge="1" parent="1" source="${from}" target="${to}">` +
      `<mxGeometry${o.lx !== undefined ? ` x="${o.lx}"` : ""} relative="1" as="geometry">${pts ? `<Array as="points">${pts}</Array>` : ""}</mxGeometry></mxCell>`,
  );
}

const xml = `<mxfile host="app.diagrams.net" agent="Cloud Sentinel report generator" type="device">
  <diagram id="aws-icons" name="AWS deployment">
    <mxGraphModel dx="1600" dy="1000" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1560" pageHeight="990" math="0" shadow="0">
      <root>
        ${cells.join("\n        ")}
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>
`;
const out = path.join(here, "aws-deployment-icons.drawio");
fs.writeFileSync(out, xml);
console.log("wrote", out);
