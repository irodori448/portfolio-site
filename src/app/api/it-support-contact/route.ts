import { Resend } from "resend";

// /it-support（外部IT担当サービスのLP「社長、あとはやっておきます。」）の無料相談フォームの送信先。
//
// LP本体は public/it-support/ の静的HTML（元ファイルは LP2027/lp-wireframe-kit/design、
// scripts/sync-to-portfolio.sh でコピー）。React を通らないページなので BotID のチャレンジは
// 動かせず、checkBotId() は使わない（使うと常に isBot=true になる）。ボット対策は
// 人には見えない入力欄（website）だけ。
//
// 送り方は2通り：
//   ・main.js から JSON で送る → JSON で返す
//   ・JavaScript が動かず、普通のフォーム送信 → /it-support?sent=1|0#contact に戻す

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const LIMITS = {
  name: 100,
  company: 200,
  email: 254,
  industry: 50,
  task: 5000,
} as const;

type FieldName = keyof typeof LIMITS;

type Result = {
  status: "success" | "error";
  message?: string;
  fieldErrors?: Partial<Record<FieldName, string>>;
};

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function readBody(request: Request, isJson: boolean) {
  if (isJson) {
    const json = await request.json().catch(() => ({}));
    return (key: string) => String((json as Record<string, unknown>)?.[key] ?? "").trim();
  }
  const formData = await request.formData().catch(() => new FormData());
  return (key: string) => String(formData.get(key) ?? "").trim();
}

function respond(request: Request, isJson: boolean, httpStatus: number, result: Result) {
  if (isJson) return Response.json(result, { status: httpStatus });
  const sent = result.status === "success" ? "1" : "0";
  return Response.redirect(new URL(`/it-support?sent=${sent}#contact`, request.url), 303);
}

export async function POST(request: Request) {
  const isJson = (request.headers.get("content-type") ?? "").includes("application/json");
  const get = await readBody(request, isJson);

  // ボット対策：人には見えない欄に入力があれば、成功したふりをして捨てる
  if (get("website")) {
    console.log("[it-support-contact] blocked: honeypot");
    return respond(request, isJson, 200, { status: "success" });
  }

  const data = Object.fromEntries(
    (Object.keys(LIMITS) as FieldName[]).map((key) => [key, get(key)]),
  ) as Record<FieldName, string>;

  // ブラウザ側の確認は信用せず、ここでもう一度確認する
  const fieldErrors: Partial<Record<FieldName, string>> = {};
  if (!data.name) fieldErrors.name = "お名前を入力してください。";
  if (!data.company) fieldErrors.company = "会社名・店名を入力してください。";
  if (!data.email) fieldErrors.email = "メールアドレスを入力してください。";
  else if (!isValidEmail(data.email)) fieldErrors.email = "メールアドレスの形式が正しくありません。";
  for (const key of Object.keys(LIMITS) as FieldName[]) {
    if (!fieldErrors[key] && data[key].length > LIMITS[key]) {
      fieldErrors[key] = `${LIMITS[key]}文字以内で入力してください。`;
    }
  }
  if (Object.keys(fieldErrors).length > 0) {
    return respond(request, isJson, 400, { status: "error", message: "入力内容をご確認ください。", fieldErrors });
  }

  const toEmail = process.env.CONTACT_TO_EMAIL;
  if (!resend || !toEmail) {
    console.warn("[it-support-contact] RESEND_API_KEY / CONTACT_TO_EMAIL が未設定です");
    return respond(request, isJson, 503, {
      status: "error",
      message: "現在フォームの送信を受け付けられません。恐れ入りますが、時間をおいて再度お試しください。",
    });
  }

  try {
    // Resend SDK は API のエラーで例外を投げず { data, error } を返すので、error を必ず確認する
    const { data: sent, error } = await resend.emails.send({
      from: process.env.CONTACT_FROM_EMAIL || "irodori Webサイト <onboarding@resend.dev>",
      to: toEmail,
      replyTo: data.email,
      subject: `【無料相談】${data.company} ${data.name} 様より`,
      text: [
        "LP「社長、あとはやっておきます。」（/it-support）から、無料相談の申し込みがありました。",
        "",
        `お名前: ${data.name}`,
        `会社名・店名: ${data.company}`,
        `メールアドレス: ${data.email}`,
        `業種: ${data.industry || "（未選択）"}`,
        "",
        "今いちばん手放したい作業:",
        data.task || "（未記入）",
      ].join("\n"),
    });
    if (error) {
      console.error("[it-support-contact] resend rejected the email", error);
      return respond(request, isJson, 502, { status: "error", message: "送信に失敗しました。時間をおいて再度お試しください。" });
    }
    console.log("[it-support-contact] sent", { id: sent?.id });
  } catch (err) {
    console.error("[it-support-contact] failed to send", err);
    return respond(request, isJson, 502, { status: "error", message: "送信に失敗しました。時間をおいて再度お試しください。" });
  }

  return respond(request, isJson, 200, { status: "success" });
}
