(function () {
  "use strict";

  // Set this to a Formspree, Resend, Cloudflare Worker, or webhook URL once wired.
  var WEBHOOK_URL = "";

  var navBtn = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (navBtn && nav) {
    navBtn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      navBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  function status(el, kind, html) {
    el.className = "form-status " + kind;
    el.innerHTML = html;
  }

  function validate(form) {
    var ok = true;
    var reqs = form.querySelectorAll("[required]");
    for (var i = 0; i < reqs.length; i++) {
      var f = reqs[i];
      var val = (f.value || "").trim();
      var bad = !val;
      if (!bad && f.type === "email") bad = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
      if (!bad && f.type === "tel") bad = val.replace(/\D/g, "").length < 7;
      f.style.borderColor = bad ? "#b91c1c" : "";
      if (bad) ok = false;
    }
    return ok;
  }

  function collect(form) {
    var fd = new FormData(form);
    var now = new Date();
    var out = {
      site: "victoriahydroexcavation.com",
      page: window.location.href,
      submitted_at_iso: now.toISOString(),
      submitted_at_local: now.toLocaleString("en-US", { timeZone: "America/Chicago" }) + " CT"
    };
    fd.forEach(function (v, k) {
      if (k !== "company_website") out[k] = String(v).trim();
    });
    return out;
  }

  function saveLocal(lead) {
    try {
      var key = "vhx_leads_v1";
      var prev = JSON.parse(localStorage.getItem(key) || "[]");
      prev.push(lead);
      localStorage.setItem(key, JSON.stringify(prev.slice(-25)));
    } catch (e) {}
  }

  var forms = document.querySelectorAll("[data-lead-form]");
  forms.forEach(function (form) {
    form.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var statusEl = form.querySelector(".form-status");
      var btn = form.querySelector("button[type=submit]");
      if (!statusEl) return;

      var hp = form.querySelector("[name=company_website]");
      if (hp && hp.value) return;

      if (!validate(form)) {
        status(statusEl, "err", "Please complete the highlighted fields and try again.");
        return;
      }

      var lead = collect(form);
      if (btn) { btn.disabled = true; btn.dataset.label = btn.textContent; btn.textContent = "Sending..."; }
      function restore() { if (btn) { btn.disabled = false; btn.textContent = btn.dataset.label || "Request Local Hydrovac Quote"; } }

      if (!WEBHOOK_URL) {
        lead.delivery = "pending_endpoint_configuration";
        saveLocal(lead);
        form.reset();
        restore();
        status(statusEl, "ok", "<strong>Thank you. Your request details were recorded on " + lead.submitted_at_local + ".</strong><br>Online quote delivery is being connected. Please check back shortly or resubmit once live dispatch is active.");
        return;
      }

      fetch(WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(lead)
      }).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        lead.delivery = "sent";
        saveLocal(lead);
        form.reset();
        status(statusEl, "ok", "<strong>Thank you. Your quote request was received on " + lead.submitted_at_local + ".</strong><br>A local Victoria hydro excavation contractor will follow up using the contact details you provided.");
      }).catch(function () {
        lead.delivery = "failed_saved_locally";
        saveLocal(lead);
        status(statusEl, "err", "We could not send your request right now. Your details were saved on this device. Please try again in a few minutes.");
      }).then(restore);
    });
  });
})();
