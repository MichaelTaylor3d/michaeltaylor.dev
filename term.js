/* michaeltaylor.dev: hero typing + a tiny shell. Content lives in the HTML;
   this file only adds motion and an optional way to navigate it. */
(function () {
  "use strict";
  var doc = document;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };

  $$(".js-only").forEach(function (el) { el.hidden = false; });

  /* ---- Hero typing: ~1s total, skipped by any key, click, scroll, or reduced motion ---- */
  var CHAR_MS = 28, PAUSE_MS = 110;
  var hero = $(".hero");
  var cmds = hero ? $$(".cmd", hero) : [];
  if (!reduce && cmds.length && window.scrollY < 40) {
    var steps = cmds.map(function (c) {
      var t = $(".typed", c);
      return { cmd: c, typed: t, text: t.textContent, out: c.nextElementSibling };
    });
    var done = false, timer = 0;
    var finish = function () {
      if (done) return;
      done = true;
      clearTimeout(timer);
      hero.classList.remove("typing");
      steps.forEach(function (s) {
        s.typed.textContent = s.text;
        s.cmd.classList.remove("pending", "cur");
        if (s.out) s.out.classList.remove("pending");
      });
      ["keydown", "pointerdown", "wheel", "touchstart"].forEach(function (e) {
        removeEventListener(e, finish, true);
      });
    };
    ["keydown", "pointerdown", "wheel", "touchstart"].forEach(function (e) {
      addEventListener(e, finish, { capture: true, passive: true });
    });
    steps.forEach(function (s, i) {
      if (i) s.cmd.classList.add("pending");
      s.typed.textContent = "";
      if (s.out) s.out.classList.add("pending");
    });
    hero.classList.add("typing");
    var si = 0, ci = 0;
    var tick = function () {
      if (done) return;
      var s = steps[si];
      s.cmd.classList.remove("pending");
      s.cmd.classList.add("cur");
      if (ci < s.text.length) {
        s.typed.textContent = s.text.slice(0, ++ci);
        timer = setTimeout(tick, CHAR_MS);
        return;
      }
      if (s.out) s.out.classList.remove("pending");
      s.cmd.classList.remove("cur");
      si++; ci = 0;
      if (si >= steps.length) return finish();
      timer = setTimeout(tick, PAUSE_MS);
    };
    timer = setTimeout(tick, 150);
  }

  /* ---- Shell ---- */
  var log = $("#term-log"), form = $("#term-form"), input = $("#term-in");
  if (!log || !form || !input) return;

  var text = function (el) { return el ? el.textContent.replace(/\s+/g, " ").trim() : ""; };
  var line = function (html, cls) {
    var d = doc.createElement("div");
    if (cls) d.className = cls;
    d.innerHTML = html;
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
    return d;
  };
  var esc = function (s) {
    return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  };
  var jump = function (id) { return '<span class="d">→</span> <a href="#' + id + '">#' + id + "</a>"; };
  var page = function (href) { return '<span class="d">→</span> <a href="' + href + '">' + href + "</a>"; };
  var headingOf = function (id) { return esc(text($("#" + id + " h2"))); };

  var COMMANDS = {
    help: { desc: "list commands (also: cd <section>)", run: function () {
      Object.keys(COMMANDS).forEach(function (k) {
        line('<span class="k">' + (k + "          ").slice(0, 10) + "</span>" + esc(COMMANDS[k].desc));
      });
    } },
    whoami: { desc: "who this is", run: function () {
      line(esc(text($("#name"))) + "\n" + esc(text($(".role-line"))) + "\n" + esc(text($(".tagline"))));
    } },
    approach: { desc: "how I work", run: function () {
      line(headingOf("approach"));
      $$("#approach .card h3").forEach(function (h) { line('<span class="k">##</span> ' + esc(text(h))); });
      line(jump("approach"));
    } },
    career: { desc: "git log --oneline career", run: function () {
      $$("#career .oneline li").forEach(function (li) {
        line('<span class="k">' + esc(text($("time", li))) + "</span>  " + esc(text($(".role", li))) + ' <span class="d">@</span> ' + esc(text($(".org", li))));
      });
      line(page("career.html"));
    } },
    projects: { desc: "ls ~/projects", run: function () {
      $$("#projects .strip-i").forEach(function (a) {
        line('<a href="' + esc(a.href) + '">' + esc(text($(".nm", a))) + '</a> <span class="d">-&gt; ' + esc(a.hostname) + "</span>  " + esc(text($(".what", a))));
      });
      line(page("projects.html"));
    } },
    stack: { desc: "cat stack.toml", run: function () {
      line('<span class="d">stack.toml lives on the engineering page.</span>');
      line(page("engineering.html#stack"));
    } },
    engineering: { desc: "how I build, test, and work on a team", run: function () {
      line(page("engineering.html"));
    } },
    contact: { desc: "how to reach me", run: function () {
      $$("#contact .btn").forEach(function (a) {
        line(esc(text(a)) + ' <span class="d">→</span> <a href="' + esc(a.href) + '">' + esc(a.hostname + a.pathname.replace(/\/$/, "")) + "</a>");
      });
    } },
    clear: { desc: "clear the screen", run: function () { log.innerHTML = ""; } }
  };
  var ALIASES = { ls: "projects", expertise: "stack", "?": "help" };
  var PAGES = { career: "career.html", projects: "projects.html", engineering: "engineering.html", stack: "engineering.html#stack", workflow: "engineering.html" };

  var hist = [], hi = 0;
  var exec = function (raw) {
    var cmd = raw.trim();
    line('<span class="ps1">guest@taylor:~$</span> ' + esc(cmd), "echo");
    if (!cmd) return;
    hist.push(cmd); hi = hist.length;
    var name = cmd.split(/\s+/)[0].toLowerCase();
    if (name === "cd") {
      var target = (cmd.split(/\s+/)[1] || "").replace(/^[~\/#.]+/, "").toLowerCase();
      target = ALIASES[target] || target;
      if (target && target !== "shell" && $("section#" + target)) { location.hash = target; return; }
      if (PAGES[target]) { location.href = PAGES[target]; return; }
      return void line("cd: no such section: " + esc(target || "(none)") + '. Try <span class="k">help</span>.', "err");
    }
    name = ALIASES[name] || name;
    if (COMMANDS[name]) COMMANDS[name].run();
    else line("command not found: " + esc(name) + '. Try <span class="k">help</span>.', "err");
  };

  line('<span class="d">Session started. Type</span> <span class="k">help</span> <span class="d">to list commands.</span>');

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    exec(input.value);
    input.value = "";
  });
  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowUp" && hist.length) {
      e.preventDefault(); hi = Math.max(0, hi - 1); input.value = hist[hi];
    } else if (e.key === "ArrowDown" && hist.length) {
      e.preventDefault(); hi = Math.min(hist.length, hi + 1); input.value = hist[hi] || "";
    } else if (e.key === "Tab" && input.value.trim()) {
      var p = input.value.trim().toLowerCase();
      var m = Object.keys(COMMANDS).filter(function (k) { return k.indexOf(p) === 0; });
      if (m.length === 1) { e.preventDefault(); input.value = m[0]; }
      else if (m.length > 1) { e.preventDefault(); line(m.join("  "), "d"); }
    } else if (e.key === "Escape") {
      input.blur();
    } else if (e.key === "l" && e.ctrlKey) {
      e.preventDefault(); log.innerHTML = "";
    }
  });
  $(".term").addEventListener("click", function (e) {
    if (e.target.tagName !== "A" && !getSelection().toString()) input.focus();
  });

  /* "/" opens the shell from anywhere, unless the user is typing in a field. */
  doc.addEventListener("keydown", function (e) {
    var tag = (doc.activeElement && doc.activeElement.tagName) || "";
    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && tag !== "INPUT" && tag !== "TEXTAREA") {
      e.preventDefault();
      $("#shell").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      input.focus({ preventScroll: true });
    }
  });
})();
