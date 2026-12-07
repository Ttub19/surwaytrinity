/* Trinity 2.0 · Survey engine (shared by every page) */
(function () {
  'use strict';

  const CFG = window.TRINITY_CONFIG || {};
  const STEPS = window.SURVEY_STEPS || [];
  const STORE_KEY = 'trinity_survey_v2';
  const LAST_KEY = 'trinity_last_submission_v2';
  const OTHER = 'อื่น ๆ';

  /* ---------------- helpers ---------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  const isScriptConfigured = () => /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test((CFG.SCRIPT_URL || '').trim());

  const ICON = {
    arrowR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    arrowL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>',
    ext: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4 10 14M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  };

  /* ---------------- state ---------------- */
  function load() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; } catch (e) { return {}; }
  }
  let state = Object.assign({ answers: {}, consent: false, startedAt: null, id: null }, load());
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage full / private mode */ }
  }
  function resetState() {
    state = { answers: {}, consent: false, startedAt: null, id: null };
    try { localStorage.removeItem(STORE_KEY); } catch (e) { /* ignore */ }
  }
  const A = () => state.answers;

  /* ---------------- question numbering ---------------- */
  let n = 0;
  STEPS.forEach((step, si) => step.questions.forEach((q) => { q.num = ++n; q.stepIndex = si; }));
  const ALL_Q = STEPS.flatMap((s) => s.questions);
  const REQUIRED_Q = ALL_Q.filter((q) => q.required);

  /* ---------------- answered checks ---------------- */
  function isAnswered(q) {
    const a = A();
    const v = a[q.key];
    switch (q.type) {
      case 'single':
        if (!v) return false;
        return v !== OTHER || !!(a[q.key + '__other'] || '').trim();
      case 'multi':
        if (!Array.isArray(v) || !v.length) return false;
        return !v.includes(OTHER) || !!(a[q.key + '__other'] || '').trim();
      case 'scale': case 'nps':
        return v !== undefined && v !== null && v !== '';
      case 'matrix':
        return q.rows.every((r) => !!a[r.key]);
      default:
        return !!String(v || '').trim();
    }
  }
  function errorText(q) {
    const a = A();
    if (q.type === 'matrix') {
      const left = q.rows.filter((r) => !a[r.key]).length;
      return `กรุณาตอบให้ครบทุกภารกิจ (เหลืออีก ${left} ข้อ)`;
    }
    if ((q.type === 'single' && a[q.key] === OTHER) || (q.type === 'multi' && (a[q.key] || []).includes(OTHER))) {
      if (!(a[q.key + '__other'] || '').trim()) return 'กรุณาระบุคำตอบในช่อง “อื่น ๆ”';
    }
    if (q.type === 'multi') return 'กรุณาเลือกอย่างน้อย 1 ข้อ';
    if (q.type === 'scale' || q.type === 'nps') return 'กรุณาเลือกคะแนน';
    if (q.type === 'single') return 'กรุณาเลือก 1 คำตอบ';
    return 'กรุณากรอกคำตอบ';
  }
  const stepComplete = (i) => STEPS[i].questions.every((q) => !q.required || isAnswered(q));
  const firstIncompleteStep = () => STEPS.findIndex((_, i) => !stepComplete(i));

  /* ---------------- shared chrome ---------------- */
  function renderTopProgress() {
    const done = REQUIRED_Q.filter(isAnswered).length;
    const pct = Math.round((done / REQUIRED_Q.length) * 100);
    const bar = $('#progress-bar');
    const txt = $('#progress-text');
    if (bar) bar.style.width = pct + '%';
    if (txt) txt.textContent = `ตอบแล้ว ${done}/${REQUIRED_Q.length} ข้อสำคัญ · ${pct}%`;
    const st = $('#nav-status');
    if (st) st.textContent = `บันทึกอัตโนมัติแล้ว · ${pct}%`;
  }

  let toastTimer;
  function toast(msg) {
    let el = $('#toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('is-on'), 2600);
  }

  function setupDemoLinks() {
    $$('[data-demo-link]').forEach((a) => { a.href = CFG.DEMO_URL; a.target = '_blank'; a.rel = 'noopener noreferrer'; });
    $$('[data-demo-text]').forEach((el) => { el.textContent = CFG.DEMO_URL.replace(/^https?:\/\//, ''); });
  }

  function setupDemoModal() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'ตัวอย่างเว็บ Demo');
    modal.innerHTML = `
      <div class="modal__box">
        <div class="modal__head">
          <span>Trinity 2.0 · Live Demo</span>
          <span class="row" style="gap:6px">
            <a class="btn btn--light btn--sm" data-demo-link>เปิดเต็มจอ ${ICON.ext}</a>
            <button type="button" class="icon-btn" data-close aria-label="ปิด">${ICON.close}</button>
          </span>
        </div>
        <iframe title="Trinity 2.0 Demo" loading="lazy"></iframe>
      </div>`;
    document.body.appendChild(modal);
    const iframe = $('iframe', modal);
    let lastFocus = null;
    const close = () => { modal.classList.remove('is-on'); document.body.style.overflow = ''; if (lastFocus) lastFocus.focus(); };
    $$('[data-open-demo]').forEach((b) => b.addEventListener('click', () => {
      lastFocus = b;
      if (!iframe.src) iframe.src = CFG.DEMO_URL;
      modal.classList.add('is-on');
      document.body.style.overflow = 'hidden';
      $('[data-close]', modal).focus();
    }));
    $('[data-close]', modal).addEventListener('click', close);
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('is-on')) close(); });
  }

  /* ---------------- question renderers ---------------- */
  function metaHtml(q) {
    const kind = {
      single: 'เลือก 1 ข้อ',
      multi: q.max ? `เลือกได้สูงสุด ${q.max} ข้อ` : 'เลือกได้หลายข้อ',
      scale: 'คะแนน 1 – 5',
      nps: 'คะแนน 0 – 10',
      matrix: 'ตอบทุกแถว',
      text: 'ปลายเปิด',
      input: 'ปลายเปิด',
    }[q.type];
    let html = `<span class="tag">${kind}</span>`;
    if (!q.required) html += '<span class="tag tag--opt">ไม่บังคับ</span>';
    if (q.type === 'multi' && q.max) html += `<span class="tag tag--count" data-count="${q.key}">เลือกแล้ว 0/${q.max}</span>`;
    return html;
  }

  function optionHtml(q, opt, i, kind) {
    const id = `${q.key}-${i}`;
    return `<label class="opt ${kind === 'checkbox' ? 'is-check' : ''}" for="${id}">
      <input type="${kind}" id="${id}" name="${q.key}" value="${esc(opt)}">
      <span class="mark" aria-hidden="true"></span>
      <span class="txt">${esc(opt)}</span>
    </label>`;
  }

  function bodyHtml(q) {
    switch (q.type) {
      case 'single':
      case 'multi': {
        const kind = q.type === 'single' ? 'radio' : 'checkbox';
        const opts = q.other ? [...q.options, OTHER] : q.options;
        const cols = q.cols ? ` cols-${q.cols}` : '';
        let h = `<div class="options${cols}" role="${q.type === 'single' ? 'radiogroup' : 'group'}" aria-labelledby="lbl-${q.key}">${opts.map((o, i) => optionHtml(q, o, i, kind)).join('')}</div>`;
        if (q.other) h += `<input class="field other-input" type="text" data-other="${q.key}" maxlength="200" placeholder="โปรดระบุ..." aria-label="ระบุคำตอบอื่น ๆ">`;
        return h;
      }
      case 'scale':
      case 'nps': {
        const from = q.type === 'nps' ? 0 : 1;
        const to = q.type === 'nps' ? 10 : 5;
        let h = `<div class="scale ${q.type === 'nps' ? 'is-nps' : ''}" role="radiogroup" aria-labelledby="lbl-${q.key}">`;
        for (let v = from; v <= to; v++) {
          h += `<label><input type="radio" name="${q.key}" value="${v}" aria-label="${v} คะแนน"><span>${v}</span></label>`;
        }
        h += `</div><div class="scale-labels" aria-hidden="true"><span>${from} · ${esc(q.low)}</span><span>${esc(q.high)} · ${to}</span></div>`;
        return h;
      }
      case 'matrix':
        return `<div class="matrix">${q.rows.map((r) => `
          <div class="matrix__row" data-row="${r.key}" role="radiogroup" aria-label="${esc(r.label)}">
            <div class="matrix__title"><span class="dot" aria-hidden="true"></span>${esc(r.label)}</div>
            <div class="seg">${q.columns.map((c, i) => `<label><input type="radio" name="${r.key}" value="${esc(c)}"><span>${esc(c)}</span></label>`).join('')}</div>
          </div>`).join('')}</div>`;
      case 'text':
        return `<textarea class="field" id="in-${q.key}" name="${q.key}" maxlength="1000" placeholder="${esc(q.placeholder || '')}" aria-labelledby="lbl-${q.key}"></textarea><div class="char-count" data-chars="${q.key}">0/1000</div>`;
      case 'input':
        return `<input class="field" type="text" id="in-${q.key}" name="${q.key}" maxlength="150" placeholder="${esc(q.placeholder || '')}" aria-labelledby="lbl-${q.key}">`;
      default:
        return '';
    }
  }

  function questionHtml(q) {
    return `<div class="q" id="q-${q.key}" data-key="${q.key}">
      <span class="q__label" id="lbl-${q.key}"><span class="q__num">${q.num}.</span>${esc(q.label)}${q.required ? '<span class="q__req" aria-label="จำเป็น">*</span>' : ''}</span>
      <div class="q__meta">${metaHtml(q)}</div>
      ${q.hint ? `<p class="q__hint">${esc(q.hint)}</p>` : ''}
      ${bodyHtml(q)}
      <p class="q__error" role="alert">${ICON.alert}<span></span></p>
    </div>`;
  }

  /* restore saved answers into the DOM */
  function hydrate(q, root) {
    const a = A();
    if (q.type === 'matrix') {
      q.rows.forEach((r) => { if (a[r.key]) { const inp = $(`input[name="${r.key}"][value="${CSS.escape(a[r.key])}"]`, root); if (inp) inp.checked = true; } });
    } else if (q.type === 'multi') {
      (a[q.key] || []).forEach((v) => { const inp = $(`input[name="${q.key}"][value="${CSS.escape(v)}"]`, root); if (inp) inp.checked = true; });
    } else if (q.type === 'single' || q.type === 'scale' || q.type === 'nps') {
      if (a[q.key] !== undefined) { const inp = $(`input[name="${q.key}"][value="${CSS.escape(String(a[q.key]))}"]`, root); if (inp) inp.checked = true; }
    } else {
      const f = $(`[name="${q.key}"]`, root);
      if (f && a[q.key]) f.value = a[q.key];
    }
    const other = $(`[data-other="${q.key}"]`, root);
    if (other) other.value = a[q.key + '__other'] || '';
    refreshQuestion(q, root);
  }

  /* update derived UI: other box, max limit, matrix dots, counters, error state */
  function refreshQuestion(q, root) {
    const a = A();
    const box = $(`#q-${q.key}`, root);
    if (!box) return;
    const other = $(`[data-other="${q.key}"]`, box);
    if (other) {
      const on = q.type === 'single' ? a[q.key] === OTHER : (a[q.key] || []).includes(OTHER);
      other.classList.toggle('is-on', on);
    }
    if (q.type === 'multi' && q.max) {
      const count = (a[q.key] || []).length;
      $$(`input[name="${q.key}"]`, box).forEach((i) => { i.disabled = !i.checked && count >= q.max; });
      const tag = $(`[data-count="${q.key}"]`, box);
      if (tag) { tag.textContent = `เลือกแล้ว ${count}/${q.max}`; tag.classList.toggle('is-full', count >= q.max); }
    }
    if (q.type === 'matrix') {
      q.rows.forEach((r) => {
        const row = $(`[data-row="${r.key}"]`, box);
        row.classList.toggle('is-answered', !!a[r.key]);
        if (a[r.key]) row.classList.remove('is-missing');
      });
    }
    if (q.type === 'text') {
      const c = $(`[data-chars="${q.key}"]`, box);
      if (c) c.textContent = `${(a[q.key] || '').length}/1000`;
    }
    if (box.classList.contains('is-invalid') && isAnswered(q)) box.classList.remove('is-invalid');
  }

  function bindQuestion(q, root) {
    const box = $(`#q-${q.key}`, root);
    box.addEventListener('input', (e) => onChange(q, e, root));
    box.addEventListener('change', (e) => onChange(q, e, root));
  }

  function onChange(q, e, root) {
    const t = e.target;
    const a = A();
    if (t.matches('[data-other]')) {
      a[q.key + '__other'] = t.value;
    } else if (q.type === 'matrix') {
      if (t.checked) a[t.name] = t.value;
    } else if (q.type === 'multi') {
      a[q.key] = $$(`input[name="${q.key}"]:checked`, root).map((i) => i.value);
      if (t.value === OTHER && t.checked) setTimeout(() => $(`[data-other="${q.key}"]`, root).focus(), 0);
    } else if (q.type === 'scale' || q.type === 'nps') {
      if (t.checked) a[q.key] = Number(t.value);
    } else if (q.type === 'single') {
      if (t.checked) a[q.key] = t.value;
      if (t.value === OTHER && t.checked) setTimeout(() => $(`[data-other="${q.key}"]`, root).focus(), 0);
    } else {
      a[q.key] = t.value;
    }
    save();
    refreshQuestion(q, root);
    renderTopProgress();
  }

  function validateStep(step, root) {
    const bad = step.questions.filter((q) => q.required && !isAnswered(q));
    bad.forEach((q) => {
      const box = $(`#q-${q.key}`, root);
      $('.q__error span', box).textContent = errorText(q);
      box.classList.remove('is-invalid');
      void box.offsetWidth; // restart shake animation
      box.classList.add('is-invalid');
      if (q.type === 'matrix') q.rows.forEach((r) => { if (!A()[r.key]) $(`[data-row="${r.key}"]`, box).classList.add('is-missing'); });
    });
    if (bad.length) {
      const first = $(`#q-${bad[0].key}`, root);
      first.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const focusable = $('input:not([disabled]), textarea', first);
      if (focusable) setTimeout(() => focusable.focus({ preventScroll: true }), 350);
      toast(`ยังเหลือ ${bad.length} ข้อที่ต้องตอบในหน้านี้`);
    }
    return bad.length === 0;
  }

  /* ---------------- stepper ---------------- */
  function renderStepper(current) {
    const el = $('#stepper');
    if (!el) return;
    el.innerHTML = STEPS.map((s, i) => {
      const cls = i === current ? 'current' : stepComplete(i) ? 'done' : '';
      const reachable = i <= current || STEPS.slice(0, i).every((_, j) => stepComplete(j));
      const inner = `<span class="bar"></span><span class="lbl">${i + 1}. ${esc(s.short)}</span>`;
      return `<li class="${cls}">${reachable && i !== current ? `<a href="${s.page}" aria-label="ไปยังส่วนที่ ${i + 1}: ${esc(s.short)}">${inner}</a>` : `<span class="step" ${i === current ? 'aria-current="step"' : ''}>${inner}</span>`}</li>`;
    }).join('');
  }

  /* ---------------- payload & submit ---------------- */
  function displayValue(q, a) {
    const v = a[q.key];
    if (q.type === 'multi') return (v || []).map((x) => (x === OTHER ? `${OTHER}: ${(a[q.key + '__other'] || '').trim()}` : x)).join(', ');
    if (q.type === 'single' && v === OTHER) return `${OTHER}: ${(a[q.key + '__other'] || '').trim()}`;
    return v === undefined || v === null ? '' : String(v).trim();
  }

  function buildPayload() {
    const a = A();
    const fields = [];
    const now = new Date();
    fields.push({ key: 'submission_id', label: 'รหัสคำตอบ', value: state.id });
    fields.push({ key: 'submitted_at', label: 'วันเวลาที่ส่ง', value: now.toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' }) });
    fields.push({ key: 'duration_sec', label: 'เวลาที่ใช้ (วินาที)', value: state.startedAt ? Math.round((now - state.startedAt) / 1000) : '' });
    ALL_Q.forEach((q) => {
      if (q.type === 'matrix') {
        q.rows.forEach((r) => fields.push({ key: r.key, label: `${q.num}. ภารกิจ: ${r.label}`, value: a[r.key] || '' }));
      } else {
        fields.push({ key: q.key, label: `${q.num}. ${q.label}`, value: displayValue(q, a) });
      }
    });
    return { version: 2, fields };
  }

  async function postToSheet(payload) {
    const url = CFG.SCRIPT_URL.trim();
    const body = JSON.stringify(payload);
    try {
      // text/plain avoids a CORS preflight, which Apps Script cannot answer
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body, redirect: 'follow' });
      const data = await res.json();
      if (data && data.ok) return 'confirmed';
      throw new Error((data && data.error) || 'Unexpected response');
    } catch (err) {
      if (err instanceof TypeError) {
        // Network/CORS hiccup: retry blind. The server de-duplicates by submission_id.
        await fetch(url, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body });
        return 'unconfirmed';
      }
      throw err;
    }
  }

  /* ---------------- page: question step ---------------- */
  function initStepPage(stepId) {
    const idx = STEPS.findIndex((s) => s.id === stepId);
    const step = STEPS[idx];
    if (!step) return;

    // Guard: must accept consent and finish earlier steps first
    if (!state.consent) { location.replace('index.html'); return; }
    const gap = firstIncompleteStep();
    if (gap !== -1 && gap < idx) { location.replace(STEPS[gap].page); return; }

    document.title = `ส่วนที่ ${idx + 1}: ${step.short} · Trinity 2.0 User Testing`;
    renderStepper(idx);

    $('#section-badge').textContent = idx + 1;
    $('#section-eyebrow').textContent = `ส่วนที่ ${idx + 1} จาก ${STEPS.length}`;
    $('#section-title').textContent = step.title;
    $('#section-subtitle').textContent = step.subtitle;
    const demo = $('#demo-box');
    if (demo) demo.hidden = !step.showDemo;

    const root = $('#questions');
    root.innerHTML = step.questions.map(questionHtml).join('');
    step.questions.forEach((q) => { hydrate(q, root); bindQuestion(q, root); });

    const isLast = idx === STEPS.length - 1;
    const back = $('#btn-back');
    back.href = idx === 0 ? 'index.html' : STEPS[idx - 1].page;
    const next = $('#btn-next');
    next.innerHTML = isLast ? `<span>ส่งแบบสอบถาม</span>${ICON.send}` : `<span>ถัดไป</span>${ICON.arrowR}`;

    const notice = $('#submit-notice');
    if (isLast && !isScriptConfigured() && notice) {
      notice.hidden = false;
      notice.className = 'alert alert--warn';
      notice.innerHTML = `${ICON.alert}<span><b>ยังไม่ได้เชื่อม Google Sheets</b> — ผู้ดูแลต้องใส่ <code>SCRIPT_URL</code> ใน <code>assets/js/config.js</code> ก่อนเปิดให้ตอบจริง</span>`;
    }

    next.addEventListener('click', async () => {
      if (!validateStep(step, root)) return;
      if (!isLast) { location.href = STEPS[idx + 1].page; return; }

      const gapNow = firstIncompleteStep();
      if (gapNow !== -1) { toast('ยังมีข้อที่ต้องตอบในส่วนก่อนหน้า'); setTimeout(() => { location.href = STEPS[gapNow].page; }, 900); return; }
      if (!isScriptConfigured()) { toast('ยังไม่ได้ตั้งค่า SCRIPT_URL สำหรับ Google Sheets'); notice && notice.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }

      next.disabled = true;
      back.setAttribute('aria-disabled', 'true');
      next.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>กำลังส่งคำตอบ...</span>';
      try {
        const payload = buildPayload();
        const status = await postToSheet(payload);
        try { localStorage.setItem(LAST_KEY, JSON.stringify({ status, fields: payload.fields })); } catch (e) { /* storage blocked */ }
        resetState();
        location.href = 'thanks.html';
      } catch (err) {
        console.error(err);
        next.disabled = false;
        back.removeAttribute('aria-disabled');
        next.innerHTML = `<span>ลองส่งอีกครั้ง</span>${ICON.send}`;
        if (notice) {
          notice.hidden = false;
          notice.className = 'alert alert--err';
          notice.innerHTML = `${ICON.alert}<span><b>ส่งไม่สำเร็จ</b> — คำตอบของคุณยังถูกเก็บไว้ในเครื่อง ตรวจสอบอินเทอร์เน็ตแล้วกด “ลองส่งอีกครั้ง” (${esc(err.message)})</span>`;
          notice.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    });
  }

  /* ---------------- page: landing ---------------- */
  function initLanding() {
    const total = ALL_Q.length;
    const t = $('#fact-questions'); if (t) t.textContent = total;
    const s = $('#fact-sections'); if (s) s.textContent = STEPS.length;
    const list = $('#section-list');
    if (list) {
      list.innerHTML = STEPS.map((st, i) => `<li><span class="num">${i + 1}</span><div><b>${esc(st.title)}</b><small>${st.questions.length} ข้อ · ${esc(st.subtitle)}</small></div></li>`).join('');
    }

    const consent = $('#consent');
    const box = $('#consent-box');
    consent.checked = !!state.consent;
    consent.addEventListener('change', () => { box.classList.remove('is-error'); });

    const started = Object.keys(A()).length > 0;
    const startBtn = $('#btn-start');
    const resumeHint = $('#resume-hint');
    if (started && state.consent) {
      const gap = firstIncompleteStep();
      $('span', startBtn).textContent = 'ทำต่อจากที่ค้างไว้';
      resumeHint.hidden = false;
      $('#btn-restart').addEventListener('click', () => { resetState(); location.reload(); });
      startBtn.dataset.target = gap === -1 ? STEPS[STEPS.length - 1].page : STEPS[gap].page;
    }

    startBtn.addEventListener('click', () => {
      if (!consent.checked) {
        box.classList.add('is-error');
        box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        consent.focus({ preventScroll: true });
        toast('กรุณายอมรับเงื่อนไขก่อนเริ่มทำแบบสอบถาม');
        return;
      }
      try { localStorage.removeItem(LAST_KEY); } catch (e) { /* ignore */ }
      state.consent = true;
      if (!state.id) state.id = uid();
      if (!state.startedAt) state.startedAt = Date.now();
      save();
      location.href = startBtn.dataset.target || STEPS[0].page;
    });
  }

  /* ---------------- page: thanks ---------------- */
  function initThanks() {
    let last = null;
    try { last = JSON.parse(localStorage.getItem(LAST_KEY) || sessionStorage.getItem(LAST_KEY)); } catch (e) { /* ignore */ }
    const status = $('#sync-status');
    const review = $('#review');
    if (!last) {
      // No local record (e.g. storage blocked by an in-app browser). The answer may still
      // have been saved, so don't show a warning — just hide the per-answer review.
      status.hidden = true;
      $('details.review-wrap').closest('.card').hidden = true;
      return;
    }
    status.className = last.status === 'confirmed' ? 'alert alert--ok' : 'alert alert--warn';
    status.innerHTML = last.status === 'confirmed'
      ? `${ICON.check}<span>บันทึกลง Google Sheets เรียบร้อย</span>`
      : `${ICON.alert}<span>ส่งข้อมูลแล้ว (ระบบไม่สามารถยืนยันผลจากเซิร์ฟเวอร์ได้ แต่ข้อมูลมักถูกบันทึกตามปกติ)</span>`;
    review.innerHTML = last.fields
      .filter((f) => !['submission_id', 'duration_sec'].includes(f.key) && f.value !== '')
      .map((f) => `<div class="review__item"><b>${esc(f.label)}</b><span>${esc(f.value)}</span></div>`).join('');
  }

  /* ---------------- boot ---------------- */
  document.addEventListener('DOMContentLoaded', () => {
    setupDemoLinks();
    setupDemoModal();
    renderTopProgress();
    const page = document.body.dataset.page;
    if (page === 'landing') initLanding();
    else if (page === 'thanks') initThanks();
    else if (page === 'step') initStepPage(document.body.dataset.step);
  });

  // exposed for admin page
  window.TRINITY = { STEPS, ALL_Q, esc, isScriptConfigured, CFG, ICON };
})();
