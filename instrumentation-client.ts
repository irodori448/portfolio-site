import { initBotId } from "botid/client/core";

// お問い合わせフォーム（Server Action）を bot 判定の対象にする。
// Server Action はフォームが置かれたページの URL に POST されるため、
// ContactForm を置いているページのパスをすべて列挙すること。
// ここに無いページから送信すると checkBotId() が常に isBot=true を返す。
initBotId({
  protect: [
    { path: "/", method: "POST" },
    { path: "/web-partner", method: "POST" },
    { path: "/web-partner/", method: "POST" },
  ],
});
