import nodemailer from "nodemailer";

/**
 * Contact inquiry -> the studio's Gmail inbox, over Gmail SMTP.
 *
 * Required server environment (never exposed to the browser, never committed):
 *   GMAIL_USER          the Gmail address that sends the mail
 *   GMAIL_APP_PASSWORD  a Google "App password" for that account (needs 2-step verification)
 *   CONTACT_TO_EMAIL    where inquiries are delivered (optional; defaults to GMAIL_USER)
 * Without them the route answers 503 and the form shows an honest error.
 */

const MAX = { name: 120, email: 200, message: 5000 };
const TOPICS = new Set([
  "Brand Identity",
  "Digital Experience",
  "Campaign & Content",
  "Print & Collateral",
  "Motion & Video",
  "Social Media",
  "Other",
]);

// Small in-memory throttle (per server instance): 5 inquiries / 10 min / IP.
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 600_000);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > 5;
}

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c);
const clean = (v: unknown, max: number) =>
  (typeof v === "string" ? v : "").replace(/[\r\n]+/g, (m) => (m.length ? "\n" : "")).trim().slice(0, max);

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  // Honeypot: real visitors never fill this hidden field. Pretend success.
  if (typeof body.company === "string" && body.company.trim() !== "") {
    return Response.json({ ok: true });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (limited(ip)) {
    return Response.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const name = clean(body.name, MAX.name).replace(/\n/g, " ");
  const email = clean(body.email, MAX.email).replace(/\n/g, " ");
  const message = clean(body.message, MAX.message);
  const topics = (Array.isArray(body.topics) ? body.topics : [])
    .filter((t): t is string => typeof t === "string" && TOPICS.has(t))
    .slice(0, TOPICS.size);

  if (!name || !message || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ error: "Please complete every field." }, { status: 422 });
  }

  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;
  const to = process.env.CONTACT_TO_EMAIL || user;
  if (!user || !pass || !to) {
    return Response.json({ error: "Messaging is not configured yet." }, { status: 503 });
  }

  try {
    const transport = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass },
    });
    const topicLine = topics.length ? topics.join(", ") : "Not specified";
    await transport.sendMail({
      from: `"Creative Cat website" <${user}>`,
      to,
      replyTo: `"${name.replace(/"/g, "")}" <${email}>`,
      subject: `New inquiry from ${name} — ${topicLine}`,
      text: `Name: ${name}\nEmail: ${email}\nLooking for: ${topicLine}\n\n${message}`,
      html: `<p><b>Name:</b> ${esc(name)}<br><b>Email:</b> ${esc(email)}<br><b>Looking for:</b> ${esc(topicLine)}</p><p style="white-space:pre-wrap">${esc(message)}</p>`,
    });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "We couldn't send your message. Please try again." }, { status: 502 });
  }
}
