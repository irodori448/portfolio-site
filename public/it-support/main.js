// 社長、あとはやっておきます。 LP
// ・フォームを /api/contact（Vercel の関数）に送る
// ・Googleアナリティクスが入っていれば、CTAのクリックと送信完了を記録する

(function () {
  "use strict";

  function track(name, params) {
    if (typeof window.gtag === "function") window.gtag("event", name, params || {});
  }

  // CTAのクリック（data-cta に置き場所の名前を入れてある）
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-cta]");
    if (a) track("cta_click", { cta_position: a.getAttribute("data-cta") });
  });

  var form = document.getElementById("contact-form");
  if (!form) return;

  var statusEl = form.querySelector(".form-status");
  var submitBtn = form.querySelector(".form-submit");
  var submitHTML = submitBtn.innerHTML;
  var started = false;

  // JavaScript なしで送信されたとき、関数から ?sent=1 / ?sent=0 付きで戻ってくる
  var sent = new URLSearchParams(location.search).get("sent");
  if (sent === "1") setStatus("success", "送信しました。2営業日以内に、日程調整のメールをお送りします。");
  if (sent === "0") setStatus("error", "送信できませんでした。入力内容をご確認のうえ、再度お試しください。");

  form.addEventListener("input", function () {
    if (!started) { started = true; track("form_start"); }
  });

  function setStatus(type, text) {
    statusEl.className = "form-status" + (type ? " is-" + type : "");
    statusEl.textContent = text || "";
  }

  function clearErrors() {
    form.querySelectorAll(".field.has-error").forEach(function (f) { f.classList.remove("has-error"); });
    form.querySelectorAll(".field-error").forEach(function (el) { el.remove(); });
  }

  function showFieldErrors(errors) {
    var first = null;
    Object.keys(errors).forEach(function (name) {
      var input = form.elements[name];
      if (!input) return;
      var field = input.closest(".field");
      field.classList.add("has-error");
      var p = document.createElement("p");
      p.className = "field-error";
      p.textContent = errors[name];
      field.appendChild(p);
      if (!first) first = input;
    });
    if (first) first.focus();
  }

  // 送る前に、ブラウザ側でも同じ確認をする（サーバー側でも必ず確認する）
  function validate(data) {
    var errors = {};
    if (!data.name.trim()) errors.name = "お名前を入力してください。";
    if (!data.company.trim()) errors.company = "会社名・店名を入力してください。";
    if (!data.email.trim()) errors.email = "メールアドレスを入力してください。";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) errors.email = "メールアドレスの形式が正しくありません。";
    return errors;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    clearErrors();
    setStatus("", "");

    var data = Object.fromEntries(new FormData(form).entries());
    var errors = validate(data);
    if (Object.keys(errors).length) {
      showFieldErrors(errors);
      setStatus("error", "入力内容をご確認ください。");
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "送信しています…";

    fetch(form.action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (json) {
          return { ok: res.ok, json: json };
        });
      })
      .then(function (r) {
        if (r.ok && r.json.status === "success") {
          form.reset();
          started = false;
          setStatus("success", "送信しました。2営業日以内に、日程調整のメールをお送りします。");
          track("generate_lead", { form: "free_consultation" });
          return;
        }
        if (r.json.fieldErrors) showFieldErrors(r.json.fieldErrors);
        setStatus("error", r.json.message || "送信に失敗しました。時間をおいて再度お試しください。");
      })
      .catch(function () {
        setStatus("error", "送信に失敗しました。通信環境をご確認のうえ、再度お試しください。");
      })
      .then(function () {
        submitBtn.disabled = false;
        submitBtn.innerHTML = submitHTML;
      });
  });
})();
