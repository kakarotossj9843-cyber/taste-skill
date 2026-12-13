(function () {
  // 1. Enlaces de WhatsApp y teléfono: solo se activan cuando el número real está configurado.
  var digits = function (v) { return (v || "").replace(/\D/g, ""); };
  var isPlaceholder = function (v) { return /\[.*\]/.test(v || ""); };

  document.querySelectorAll(".wa-link").forEach(function (a) {
    var raw = a.getAttribute("data-wa");
    if (!isPlaceholder(raw) && digits(raw).length >= 8) {
      a.href = "https://wa.me/" + digits(raw);
      a.target = "_blank";
      a.rel = "noopener";
    }
  });

  var tel = document.getElementById("tel-link");
  if (tel && !isPlaceholder(tel.dataset.tel) && digits(tel.dataset.tel).length >= 8) {
    tel.href = "tel:+" + digits(tel.dataset.tel);
  }

  // 2. Formulario: valida y avisa con honestidad. No simula envíos.
  var form = document.getElementById("quote-form");
  if (!form) return;
  var status = document.getElementById("form-status");
  var endpoint = (form.dataset.endpoint || "").trim();

  var rules = [
    { input: "f-name", err: "err-name", ok: function (v) { return v.length > 1; } },
    { input: "f-contact", err: "err-contact", ok: function (v) { return v.length > 5; } }
  ];

  function setError(rule, show) {
    var input = document.getElementById(rule.input);
    var err = document.getElementById(rule.err);
    err.hidden = !show;
    input.setAttribute("aria-invalid", show ? "true" : "false");
  }

  rules.forEach(function (rule) {
    var input = document.getElementById(rule.input);
    input.addEventListener("blur", function () {
      if (input.value.trim()) setError(rule, !rule.ok(input.value.trim()));
    });
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var valid = true;
    rules.forEach(function (rule) {
      var ok = rule.ok(document.getElementById(rule.input).value.trim());
      setError(rule, !ok);
      if (!ok && valid) document.getElementById(rule.input).focus();
      if (!ok) valid = false;
    });
    if (!valid) {
      status.textContent = "Revisa los campos marcados.";
      status.className = "status-msg";
      return;
    }

    if (!endpoint) {
      // Sin backend: abre WhatsApp con la solicitud escrita. No se finge un envío.
      var waEl = document.querySelector(".wa-link");
      var num = digits(waEl && waEl.dataset.wa);
      var v = function (id) { return document.getElementById(id).value.trim(); };
      var text = "Hola RuVolt, quiero una cotización.\n" +
        "Nombre: " + v("f-name") + "\n" +
        "Contacto: " + v("f-contact") + "\n" +
        "Servicio: " + (v("f-service") || "No indicado") + "\n" +
        "Trabajo: " + (v("f-msg") || "No indicado");
      window.open("https://wa.me/" + num + "?text=" + encodeURIComponent(text), "_blank", "noopener");
      status.textContent = "Se abrió WhatsApp con tu solicitud. Revisa el mensaje y envíalo para completarla.";
      status.className = "status-msg";
      return;
    }

    var button = form.querySelector("button[type=submit]");
    button.disabled = true;
    status.textContent = "Enviando…";
    status.className = "status-msg";
    fetch(endpoint, { method: "POST", body: new FormData(form), headers: { Accept: "application/json" } })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        status.textContent = "Recibimos tu solicitud. Te contactaremos pronto.";
        form.reset();
      })
      .catch(function () {
        status.textContent = "No pudimos enviar tu solicitud. Inténtalo de nuevo o escríbenos por WhatsApp.";
        status.className = "status-msg is-warn";
      })
      .finally(function () { button.disabled = false; });
  });
})();
