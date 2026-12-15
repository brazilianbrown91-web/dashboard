/* =====================================================================
   Enterprise Dashboard — الواجهة (Vanilla JS + Supabase)
   الحماية الحقيقية في قاعدة البيانات (RLS) ودالة السيرفر admin-users؛
   الواجهة تخفي وتوجّه فقط.
   ===================================================================== */
'use strict';
const CFG = window.APP_CONFIG;
// الجلسة محفوظة في sessionStorage: كل تبويب/نافذة جديدة تبدأ بتسجيل دخول، وتنتهي بإغلاقها.
// "تكرار التبويب" في المتصفح ينسخ sessionStorage، فالتبويبين يتشاركون نفس رمز التجديد ويطيّحون بعض.
// الحل: كل تبويب له معرّف؛ لو لقينا تبويب حي ثاني بنفس المعرّف، هذي نسخة → نمسح جلستها ونبدأ نظيف.
const TAB_CH = 'BroadcastChannel' in window ? new BroadcastChannel('lawha-tabs') : null;
let TAB_ID = sessionStorage.getItem('tab-id');
if (TAB_CH) TAB_CH.onmessage = (e) => { if (e.data && e.data.q === TAB_ID) TAB_CH.postMessage({ a: TAB_ID }); };
const tabCheck = () => new Promise((res) => {
  const fresh = () => { TAB_ID = (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2)); sessionStorage.setItem('tab-id', TAB_ID); };
  if (!TAB_ID || !TAB_CH) { fresh(); return res(); }
  const mine = TAB_ID; let dup = false;
  const h = (e) => { if (e.data && e.data.a === mine) dup = true; };
  TAB_CH.addEventListener('message', h); TAB_CH.postMessage({ q: mine });
  setTimeout(() => {
    TAB_CH.removeEventListener('message', h);
    if (dup) { Object.keys(sessionStorage).filter((k) => k.startsWith('sb-')).forEach((k) => sessionStorage.removeItem(k)); fresh(); }
    res();
  }, 180);
});
let sb; // يتجهز في boot بعد فحص التبويب
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toEn = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));

const S = { company: null, me: null, team: [], route: '' };

/* ---------- أيقونات (خط رفيع، بدون مكتبات) ---------- */
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  tasks: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 10 2 2 4-4M7 16h10"/>',
  crm: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
  money: '<rect x="2.5" y="6" width="19" height="13" rx="2"/><circle cx="12" cy="12.5" r="2.5"/><path d="M6 9.5v6M18 9.5v6"/>',
  audit: '<path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  dl: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  clip: '<path d="m21 11-8.6 8.6a5 5 0 0 1-7-7l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l8-8"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  team: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M19 8v6M16 11h6"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  build: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6M9 10h.01M15 10h.01"/>',
  invoice: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  print: '<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7" rx="1"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
};
const ic = (n, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg>`;

/* ---------- أدوات عامة ---------- */
function toast(t, bad) {
  const el = document.createElement('div');
  el.className = 'toast' + (bad ? ' bad' : ''); el.textContent = t;
  let box = $('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
  [...box.children].forEach((x) => { if (x.textContent === t) x.remove(); });  // نفس الرسالة ما تتكرر فوق بعض
  box.appendChild(el); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => el.remove(), 3200);
}
function arErr(e) {
  const m = String((e && (e.message || e.error_description || e.error)) || e || '').toLowerCase();
  if (m.includes('invalid login credentials')) return 'بيانات الدخول غير صحيحة';
  if (m.includes('banned') || m.includes('user is banned')) return 'هذا الحساب معطّل — راجع مدير النظام';
  if (m.includes('rate limit') || m.includes('too many')) return 'محاولات كثيرة — انتظر شوي وجرّب';
  if (m.includes('should be different')) return 'كلمة السر الجديدة لازم تختلف عن القديمة';
  if (m.includes('password') && (m.includes('least') || m.includes('weak') || m.includes('short'))) return 'كلمة السر ضعيفة — ٨ أحرف على الأقل';
  if (m.includes('invalid totp') || m.includes('invalid mfa') || (m.includes('code') && m.includes('invalid'))) return 'الرمز غلط — تأكد من التطبيق وجرّب مرة ثانية';
  if (m.includes('duplicate key') && m.includes('number')) return 'رقم الفاتورة مستخدم من قبل';
  if (m.includes('row-level security') || m.includes('permission denied')) return 'ما عندك صلاحية لهذي العملية';
  if (m.includes('failed to fetch') || m.includes('network')) return 'تأكد من اتصالك بالإنترنت';
  return (e && (e.message || e.error)) || 'صار خطأ، جرّب مرة ثانية';
}
const money = (v) => {
  const c = (S.company && S.company.currency) || 'SAR';
  try { return new Intl.NumberFormat('ar-SA-u-nu-latn', { style: 'currency', currency: c, minimumFractionDigits: (+v || 0) % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(+v || 0); }
  catch { return (+v || 0).toFixed(2) + ' ' + c; }
};
const numf = (v) => new Intl.NumberFormat('ar-SA-u-nu-latn').format(+v || 0);
const tz = () => (S.company && S.company.timezone) || 'Asia/Riyadh';
const dateF = (d) => d ? new Intl.DateTimeFormat('ar-SA-u-nu-latn-ca-gregory', { year: 'numeric', month: 'short', day: 'numeric', timeZone: d.length === 10 ? 'UTC' : tz() }).format(new Date(d)) : '—';
const dtF = (d) => d ? new Intl.DateTimeFormat('ar-SA-u-nu-latn-ca-gregory', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: tz() }).format(new Date(d)) : '—';
const ago = (d) => {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return 'الحين'; if (s < 3600) return `قبل ${Math.floor(s / 60)} د`;
  if (s < 86400) return `قبل ${Math.floor(s / 3600)} س`; return dtF(d);
};
const todayISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: tz() }).format(new Date());
const monthKey = (d) => String(d).slice(0, 7);
const debounce = (f, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const initials = (n) => String(n || '?').trim().charAt(0).toUpperCase();
const avatar = (p, cls = '') => `<span class="av ${cls}">${p && p.avatar_url ? `<img src="${esc(p.avatar_url)}" alt="">` : esc(initials(p && (p.full_name || p.username)))}</span>`;
const personName = (id) => { const p = S.team.find((x) => x.id === id); return p ? (p.full_name || p.username) : '—'; };
const genPw = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#%'; const r = crypto.getRandomValues(new Uint32Array(12)); return [...r].map((x) => a[x % a.length]).join(''); };

async function q(promise) {
  const { data, error, count } = await promise;
  if (error) { toast(arErr(error), true); throw error; }
  return count != null && data == null ? count : data;
}
function csv(name, rows, cols) {
  // نمنع Excel يفسّر النص كمعادلة (CSV injection) — الأرقام السالبة تبقى أرقام
  const cell = (v) => { let s = String(v ?? ''); if (/^[=+@\t\r]/.test(s) || (/^-/.test(s) && isNaN(+s))) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const out = [cols.map((c) => cell(c.label)).join(',')].concat(rows.map((r) => cols.map((c) => cell(c.get(r))).join(','))).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + out], { type: 'text/csv;charset=utf-8' }));
  a.download = `${name}-${todayISO()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const pwField = (id, label, ac) => `<label class="field"><span>${label}</span><div class="pwrow"><input class="in" id="${id}" type="password" autocomplete="${ac}" required><button type="button" class="eye" data-eye="${id}" aria-label="إظهار">${ic('eye')}</button></div></label>`;
document.addEventListener('click', (e) => { const b = e.target.closest('[data-eye]'); if (b) { const i = document.getElementById(b.dataset.eye); i.type = i.type === 'password' ? 'text' : 'password'; } });
function busy(btn, on, label) { if (!btn) return; btn.disabled = on; if (label) { btn.dataset.l = btn.dataset.l || btn.textContent; btn.textContent = on ? label : btn.dataset.l; } }

/* ---------- القوائم الثابتة ---------- */
const L = {
  taskStatus: { todo: 'للعمل', in_progress: 'قيد التنفيذ', review: 'مراجعة', done: 'منجزة' },
  taskTone: { todo: '', in_progress: 'acc', review: 'warn', done: 'ok' },
  priority: { low: 'منخفضة', medium: 'متوسطة', high: 'عالية', urgent: 'عاجلة' },
  priTone: { low: '', medium: 'acc', high: 'warn', urgent: 'bad' },
  projStatus: { active: 'نشط', on_hold: 'متوقف', completed: 'مكتمل', archived: 'مؤرشف' },
  projTone: { active: 'acc', on_hold: 'warn', completed: 'ok', archived: '' },
  clientStatus: { lead: 'محتمل', active: 'نشط', inactive: 'غير نشط' },
  clientTone: { lead: 'warn', active: 'ok', inactive: '' },
  stage: { new: 'جديدة', qualified: 'مؤهلة', proposal: 'عرض سعر', negotiation: 'تفاوض', won: 'مكسوبة', lost: 'خاسرة' },
  stageTone: { new: '', qualified: 'acc', proposal: 'acc', negotiation: 'warn', won: 'ok', lost: 'bad' },
  invStatus: { draft: 'مسودة', sent: 'مرسلة', paid: 'مدفوعة', overdue: 'متأخرة', cancelled: 'ملغاة' },
  invTone: { draft: '', sent: 'acc', paid: 'ok', overdue: 'bad', cancelled: '' },
  entity: { projects: 'مشروع', tasks: 'مهمة', clients: 'عميل', contacts: 'جهة اتصال', deals: 'صفقة', invoices: 'فاتورة', expenses: 'مصروف', revenues: 'إيراد', company_settings: 'إعدادات الشركة', profiles: 'ملف شخصي', employees: 'موظف' },
  action: { insert: 'أضاف', update: 'عدّل', delete: 'حذف', setup: 'أسّس', login: 'دخل' },
};
const pill = (map, tone, v) => `<span class="pill ${tone[v] || ''}">${esc(map[v] || v)}</span>`;
const opts = (map, cur) => Object.entries(map).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(v)}</option>`).join('');

function emptyState(icon, title, text, btnLabel, btnId) {
  return `<div class="empty"><div class="ic">${ic(icon)}</div><h4>${esc(title)}</h4><p>${esc(text)}</p>${btnLabel ? `<button class="btn pri" id="${btnId}">${ic('plus')}${esc(btnLabel)}</button>` : ''}</div>`;
}

/* ---------- النوافذ ---------- */
function modal({ title, body, size = '', onOpen, foot }) {
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = `<div class="modal card ${size}" role="dialog" aria-modal="true"><header><h4>${esc(title)}</h4><button class="btn ghost icon" data-x aria-label="إغلاق">${ic('x')}</button></header><div class="body">${body}</div>${foot ? `<footer>${foot}</footer>` : ''}</div>`;
  const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
  ov.querySelector('[data-x]').onclick = close;
  document.addEventListener('keydown', onKey);
  document.body.appendChild(ov);
  const first = ov.querySelector('input:not([type=hidden]),select,textarea'); if (first) setTimeout(() => first.focus(), 30);
  if (onOpen) onOpen(ov, close);
  return { el: ov, close };
}
function confirmBox(text, okLabel = 'حذف', danger = true) {
  return new Promise((res) => {
    const m = modal({ title: 'تأكيد', body: `<p style="line-height:1.8">${esc(text)}</p>`,
      foot: `<div class="r"><button class="btn" data-no>إلغاء</button><button class="btn ${danger ? 'danger' : 'pri'}" data-ok>${esc(okLabel)}</button></div>` });
    m.el.querySelector('[data-no]').onclick = () => { m.close(); res(false); };
    m.el.querySelector('[data-ok]').onclick = () => { m.close(); res(true); };
  });
}
/* نموذج عام من وصف الحقول */
function fieldHTML(f, v) {
  const val = v ?? f.default ?? '';
  const req = f.required ? 'required' : '';
  const label = `<span>${esc(f.label)}${f.required ? ' *' : ''}</span>`;
  let input;
  if (f.type === 'select') input = `<select class="in" name="${f.k}" ${req}>${f.blank ? `<option value="">${esc(f.blank)}</option>` : ''}${(typeof f.options === 'function' ? f.options() : Array.isArray(f.options) ? f.options : Object.entries(f.options)).map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(val) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  else if (f.type === 'textarea') input = `<textarea class="in" name="${f.k}" ${req} maxlength="${f.max || 4000}">${esc(val)}</textarea>`;
  else input = `<input class="in ${f.ltr ? 'ltr' : ''}" name="${f.k}" type="${f.type === 'money' ? 'number' : (f.type || 'text')}" ${f.type === 'money' ? 'step="0.01" min="0" inputmode="decimal"' : ''} value="${esc(val)}" ${req} maxlength="${f.max || 200}" ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''}>`;
  return `<label class="field" style="${f.full ? 'grid-column:1/-1' : ''}">${label}${input}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</label>`;
}
function formModal({ title, fields, values = {}, onSave, onDelete, extra = '', size, after }) {
  const body = `<form id="mf" novalidate><div class="grid2">${fields.map((f) => fieldHTML(f, values[f.k])).join('')}</div>${extra}<p class="msg" id="mfMsg"></p></form>`;
  const foot = `${onDelete ? '<button class="btn danger" data-del>حذف</button>' : ''}<div class="r"><button class="btn" data-cancel>إلغاء</button><button class="btn pri" data-save>حفظ</button></div>`;
  return modal({ title, body, foot, size, onOpen(ov, close) {
    ov.querySelector('[data-cancel]').onclick = close;
    const save = async () => {
      const fd = new FormData(ov.querySelector('#mf')); const out = {};
      for (const f of fields) {
        let v = (fd.get(f.k) ?? '').toString().trim();
        if (f.type === 'money' || f.type === 'number') v = v === '' ? null : +toEn(v);
        else if ((f.type === 'date' || f.type === 'select') && v === '') v = null;
        if (f.required && (v === null || v === '')) { ov.querySelector('#mfMsg').className = 'msg bad'; ov.querySelector('#mfMsg').textContent = `«${f.label}» مطلوب`; return; }
        out[f.k] = v;
      }
      const b = ov.querySelector('[data-save]'); busy(b, true, 'جاري الحفظ…');
      try { await onSave(out, ov); close(); } catch (e) { ov.querySelector('#mfMsg').className = 'msg bad'; ov.querySelector('#mfMsg').textContent = arErr(e); }
      finally { busy(b, false, 'حفظ'); }
    };
    ov.querySelector('[data-save]').onclick = save;
    ov.querySelector('#mf').onsubmit = (e) => { e.preventDefault(); save(); };
    if (onDelete) ov.querySelector('[data-del]').onclick = async () => { if (await confirmBox('متأكد تبي تحذف هذا السجل؟ ما يمكن التراجع.')) { try { await onDelete(); close(); } catch (e) { toast(arErr(e), true); } } };
    if (after) after(ov, close);
  } });
}

/* =====================================================================
   بوابة الدخول: تأسيس → دخول → (تحقق 2FA) → (تغيير كلمة السر) → (ربط 2FA) → التطبيق
   ===================================================================== */
const root = () => $('#root');
function brandHTML() {
  const c = S.company || {}; const name = c.name || CFG.DEFAULT_NAME;
  return `<div class="brand"><div class="logo${c.logo_url ? '' : ' def'}"><img src="${esc(c.logo_url || 'logo.png')}" alt=""></div><b>${esc(name)}</b></div>`;
}
function gateScreen(inner, step) {
  const steps = step ? `<div class="steps">${[1, 2].map((i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div>` : '';
  root().innerHTML = `<div class="gate"><div class="box"><div class="card">${brandHTML()}${steps}${inner}</div><p class="foot">اتصال مشفّر • الحسابات تنشأ من مدير النظام فقط</p></div></div>`;
}

async function loadCompany() {
  const { data } = await sb.from('company_settings').select('*').eq('id', 1).maybeSingle();
  S.company = data || {};
  document.title = S.company.name || CFG.DEFAULT_NAME;
  // أيقونة التبويب: شعار الشركة لو مرفوع، وإلا الشعار الافتراضي
  $$('link[rel="icon"]').forEach((l) => { l.href = S.company.logo_url || (l.type === 'image/svg+xml' ? 'icon.svg' : l.type === 'image/png' ? 'favicon-32.png' : 'favicon.ico'); });
}

function renderSetup() {
  gateScreen(`
    <h1>تأسيس النظام</h1>
    <p class="sub">أول مرة تشغّل النظام. أنشئ حساب <b>المدير العام</b> — هذي الشاشة تطلع مرة وحدة بس.</p>
    <form id="f" novalidate>
      <label class="field"><span>اسم الشركة</span><input class="in" id="company" maxlength="120" placeholder="مثلاً: شركة الأفق"></label>
      <div class="grid2">
        <label class="field"><span>اسمك</span><input class="in" id="full_name" maxlength="80" autocomplete="name" required></label>
        <label class="field"><span>اسم المستخدم</span><input class="in ltr" id="username" maxlength="30" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="admin" required></label>
      </div>
      <label class="field"><span>الإيميل</span><input class="in" id="email" type="email" autocomplete="email" required></label>
      ${pwField('pw', 'كلمة السر', 'new-password')}
      ${pwField('pw2', 'تأكيد كلمة السر', 'new-password')}
      <button class="btn pri wide" id="go">إنشاء حساب المدير</button>
      <p class="msg" id="m"></p>
    </form>`);
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    const m = $('#m'); m.className = 'msg bad';
    const v = { company: $('#company').value.trim(), full_name: $('#full_name').value.trim(), username: toEn($('#username').value.trim().toLowerCase()), email: $('#email').value.trim().toLowerCase(), password: $('#pw').value };
    if (!v.full_name) return (m.textContent = 'اكتب اسمك');
    if (!/^[a-z0-9_.]{3,30}$/.test(v.username)) return (m.textContent = 'اسم المستخدم: ٣–٣٠ حرف إنجليزي صغير أو رقم أو _ .');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return (m.textContent = 'الإيميل غير صحيح');
    if (v.password.length < 8) return (m.textContent = 'كلمة السر لازم ٨ أحرف على الأقل');
    if (v.password !== $('#pw2').value) return (m.textContent = 'كلمتا السر غير متطابقتين');
    busy($('#go'), true, 'جاري الإنشاء…');
    const { data, error } = await sb.functions.invoke('admin-users', { body: { action: 'setup', ...v } });
    const err = error ? await fnErr(error) : data && data.error;
    if (err) { busy($('#go'), false, 'إنشاء حساب المدير'); m.textContent = err; return; }
    const r = await sb.auth.signInWithPassword({ email: v.email, password: v.password });
    if (r.error) { busy($('#go'), false, 'إنشاء حساب المدير'); m.textContent = arErr(r.error); return; }
    await loadCompany();
  };
}
async function fnErr(error) {
  try { const j = await error.context.json(); return j.error || arErr(error); } catch { return arErr(error); }
}

/* ---------- أصوات الدخول (تتولد بالكود، بدون ملفات) ----------
   tick: نقرة خفيفة مع كل حرف • step: انتقال لخطوة الرمز • success: نغمة النجاح • error: تنبيه هادي */
const sfx = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, lastTick = 0;
  // المتصفحات (خصوصاً آيفون) ما تسمح بالصوت إلا بعد لمسة أو ضغطة زر من المستخدم:
  // مع كل تفاعل نتأكد إن الصوت "مفتوح"
  const unlock = () => {
    if (!AC) return;
    try {
      if (!ctx) ctx = new AC();
      if (ctx.state !== 'running') ctx.resume();
      const b = ctx.createBuffer(1, 1, 22050), src = ctx.createBufferSource(); src.buffer = b; src.connect(ctx.destination); src.start(0);
    } catch {}
  };
  ['pointerdown', 'touchstart', 'keydown'].forEach((t) => document.addEventListener(t, unlock, { capture: true, passive: true }));
  const tone = (f, at, dur, vol, type = 'sine') => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.05); return o;
  };
  const play = (fn) => { try { if (!ctx) unlock(); if (!ctx) return; if (ctx.state !== 'running') ctx.resume(); fn(); } catch {} };
  return {
    tick: () => { const n = performance.now(); if (n - lastTick < 35) return; lastTick = n; play(() => tone(1900 + Math.random() * 300, 0, 0.045, 0.05, 'triangle')); },
    step: () => play(() => { const o = tone(520, 0, 0.28, 0.12); o.frequency.exponentialRampToValueAtTime(980, ctx.currentTime + 0.22); tone(1960, 0.05, 0.2, 0.03); }),
    success: () => play(() => { [[880, 0], [1108.7, 0.09], [1318.5, 0.18]].forEach(([f, d]) => { tone(f, d, 0.9, 0.22); tone(f * 2, d, 0.35, 0.05); }); }),
    error: () => play(() => { tone(330, 0, 0.18, 0.16, 'triangle'); tone(247, 0.12, 0.26, 0.16, 'triangle'); }),
  };
})();

function renderLogin(note) {
  gateScreen(`
    <h1 id="lt">تسجيل الدخول</h1>
    <p class="sub" id="ls">ادخل باسم المستخدم أو الإيميل وكلمة السر اللي عطاك إياها مدير النظام</p>
    <form id="f" novalidate>
      <label class="field"><span>اسم المستخدم أو الإيميل</span><input class="in ltr" id="email" type="text" inputmode="email" autocomplete="off" autocapitalize="off" spellcheck="false" required></label>
      <div class="field morph" id="pwf">
        <div class="flabel"><span id="pl">كلمة السر</span><button type="button" class="link" id="back" hidden>رجوع لكلمة السر</button></div>
        <div class="slot" id="slot">
          <div class="pwrow" id="pwbox"><input class="in" id="pw" type="password" autocomplete="new-password" required><button type="button" class="eye" data-eye="pw" aria-label="إظهار">${ic('eye')}</button></div>
        </div>
      </div>
      <button class="btn pri wide" id="go">دخول</button>
      <p class="msg ${note && note.ok ? 'ok' : 'bad'}" id="m">${esc(note ? note.text || note : '')}</p>
    </form>`);
  // نمنع المتصفح يعبّي بيانات آخر حساب تلقائياً: الحقول تبدأ فاضية دايماً
  let touched = false; ['focusin', 'keydown', 'pointerdown', 'paste'].forEach((t) => $('#f').addEventListener(t, () => { touched = true; }, { once: true }));
  const clr = () => { const e = $('#email'), p = $('#pw'); if (e && p && !touched) { e.value = ''; p.value = ''; } };
  clr(); setTimeout(clr, 120); setTimeout(clr, 600);
  // نقرة خفيفة مع كل حرف ينكتب (اليوزر، كلمة السر، ومربعات الرمز)
  $('#f').addEventListener('input', (e) => { if (e.isTrusted && e.target.matches('input') && (!e.inputType || e.inputType.startsWith('insert'))) sfx.tick(); });

  let mode = 'pw', factorId = null, otp = null, running = false;
  const msg = (t, ok) => { $('#m').className = 'msg ' + (ok ? 'ok' : 'bad'); $('#m').textContent = t || ''; };
  const btn = (label, loading) => { const b = $('#go'); b.disabled = !!loading; b.innerHTML = loading ? `<span class="spin"></span>${label}` : label; };

  // الخطوة ٢: خانة كلمة السر تتحول لمربعات الرمز في نفس المكان
  const toOtp = () => {
    sfx.step();
    mode = 'otp'; msg('');
    $('#lt').textContent = 'التحقق بخطوتين'; $('#ls').textContent = 'اكتب الرمز المكوّن من ٦ أرقام من تطبيق المصادقة في جوالك';
    $('#email').readOnly = true; $('#email').classList.add('locked');
    $('#pl').textContent = 'رمز التحقق'; $('#back').hidden = false;
    const slot = $('#slot'); slot.classList.add('splitting');
    setTimeout(() => {
      slot.innerHTML = '<div class="otp split" id="otp"></div>'; slot.classList.remove('splitting');
      otp = otpBoxes($('#otp'), verify);
    }, 220);
    btn('تحقق');
  };
  // الرجوع: نطلع من الجلسة المؤقتة ونرجع خانة كلمة السر
  const toPw = async () => {
    mode = 'pw'; S.inlineAuth = true; await sb.auth.signOut({ scope: 'local' }); S.inlineAuth = false;
    $('#lt').textContent = 'تسجيل الدخول'; $('#ls').textContent = 'ادخل باسم المستخدم أو الإيميل وكلمة السر اللي عطاك إياها مدير النظام';
    $('#email').readOnly = false; $('#email').classList.remove('locked');
    $('#pl').textContent = 'كلمة السر'; $('#back').hidden = true;
    $('#slot').innerHTML = `<div class="pwrow" id="pwbox"><input class="in" id="pw" type="password" autocomplete="new-password" required><button type="button" class="eye" data-eye="pw" aria-label="إظهار">${ic('eye')}</button></div>`;
    btn('دخول'); msg(''); $('#pw').focus();
  };
  $('#back').onclick = toPw;

  // دخول ناجح: علامة خضراء، "جاري الدخول"، وبعدها انتقال ناعم للوحة
  const success = () => {
    sfx.success();
    $('#lt').textContent = 'تم التحقق'; $('#ls').textContent = 'أهلاً بك من جديد';
    $('#back').hidden = true;
    $('#slot').innerHTML = `<div class="verified">${ic('check')}تم التحقق</div>`;
    btn('جاري الدخول…', true);
    setTimeout(() => { const g = $('.gate'); if (g) g.classList.add('leaving'); }, 650);
    setTimeout(() => { S.inlineAuth = false; S.enterAnim = true; gate(); }, 1000);
  };

  async function verify(code) {
    if (running || !code || code.length !== 6) return; running = true;
    $('#otp').classList.add('busy'); btn('جاري التحقق…', true); msg('');
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
    running = false; $('#otp') && $('#otp').classList.remove('busy');
    if (error) { sfx.error(); btn('تحقق'); msg(arErr(error)); const o = $('#otp'); o.classList.add('shake'); setTimeout(() => o.classList.remove('shake'), 400); otp.clear(); return; }
    success();
  }

  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    if (mode === 'otp') return verify(otp && otp.get());
    const id = toEn($('#email').value).trim().toLowerCase().replace(/^@/, ''), password = $('#pw').value;
    if (!id || !password) { msg('اكتب اسم المستخدم أو الإيميل وكلمة السر'); return; }
    btn('جاري الدخول…', true); msg('');
    const failMsg = (t) => { sfx.error(); S.inlineAuth = false; btn('دخول'); msg(t); };
    S.inlineAuth = true;   // نمسك الشاشة هنا بدل ما ينتقل تلقائياً
    if (id.includes('@')) {   // إيميل: دخول مباشر
      const { error } = await sb.auth.signInWithPassword({ email: id, password });
      if (error) return failMsg(arErr(error));
    } else {
      // اسم مستخدم: الخادم يحوّله لإيميل ويرجع الجلسة بدون ما يكشف الإيميل
      const { data, error } = await sb.functions.invoke('admin-users', { body: { action: 'login', username: id, password } });
      if (error || !data || !data.access_token) return failMsg(error ? await fnErr(error) : (data && data.error) || 'بيانات الدخول غير صحيحة');
      const { error: e2 } = await sb.auth.setSession({ access_token: data.access_token, refresh_token: data.refresh_token });
      if (e2) return failMsg(arErr(e2));
    }
    // عنده مصادقة ثنائية مربوطة؟ نكمل في نفس البطاقة. ما عنده (أول دخول)؟ نكمل الإعداد العادي
    const { data: f } = await sb.auth.mfa.listFactors();
    const totp = ((f && f.totp) || []).find((x) => x.status === 'verified');
    if (totp) { factorId = totp.id; toOtp(); return; }
    S.inlineAuth = false; gate();
  };
}

function otpBoxes(container, onFull) {
  const boxes = [];
  for (let i = 0; i < 6; i++) {
    const inp = document.createElement('input');
    inp.inputMode = 'numeric'; inp.maxLength = 1; inp.autocomplete = i ? 'off' : 'one-time-code'; inp.setAttribute('aria-label', 'رقم ' + (i + 1));
    inp.oninput = () => {
      const v = toEn(inp.value).replace(/\D/g, '');
      if (v.length > 1) return fill(v);
      inp.value = v; if (v && i < 5) boxes[i + 1].focus();
      if (get().length === 6) onFull(get());
    };
    inp.onkeydown = (e) => { if (e.key === 'Backspace' && !inp.value && i) boxes[i - 1].focus(); };
    inp.onpaste = (e) => { e.preventDefault(); fill(e.clipboardData.getData('text')); };
    boxes.push(inp); container.appendChild(inp);
  }
  const get = () => boxes.map((b) => b.value).join('');
  const fill = (v) => { v = toEn(v).replace(/\D/g, '').slice(0, 6); boxes.forEach((b, i) => (b.value = v[i] || '')); boxes[Math.min(v.length, 5)].focus(); if (v.length === 6) onFull(v); };
  const clear = () => { boxes.forEach((b) => (b.value = '')); boxes[0].focus(); };
  setTimeout(() => boxes[0].focus(), 30);
  return { get, clear };
}

function renderVerify(factorId) {
  gateScreen(`
    <h1>المصادقة الثنائية</h1>
    <p class="sub">افتح تطبيق المصادقة في جوالك (Google Authenticator أو كلمات السر في آيفون) واكتب الرمز المكوّن من ٦ أرقام</p>
    <form id="f" novalidate><div class="otp" id="otp"></div>
      <button class="btn pri wide" id="go" style="margin-top:14px">تحقق</button><p class="msg bad" id="m"></p></form>
    <button class="btn ghost wide" id="out" style="margin-top:6px">تسجيل خروج</button>`);
  let running = false;
  const submit = async (code) => {
    if (running || code.length !== 6) return; running = true; busy($('#go'), true, 'جاري التحقق…');
    const { error } = await sb.auth.mfa.challengeAndVerify({ factorId, code });
    running = false; busy($('#go'), false, 'تحقق');
    if (error) { $('#m').textContent = arErr(error); o.clear(); return; }
    gate();
  };
  const o = otpBoxes($('#otp'), submit);
  $('#f').onsubmit = (e) => { e.preventDefault(); submit(o.get()); };
  $('#out').onclick = () => sb.auth.signOut({ scope: 'local' });
}

function renderChangePw(step) {
  gateScreen(`
    <h1>غيّر كلمة السر المؤقتة</h1>
    <p class="sub">هذا أول دخول لك. اختر كلمة سر جديدة خاصة فيك — محد يعرفها غيرك، حتى المدير.</p>
    <form id="f" novalidate>
      ${pwField('pw', 'كلمة السر الجديدة', 'new-password')}
      ${pwField('pw2', 'تأكيدها', 'new-password')}
      <small class="muted">٨ أحرف على الأقل، ويفضل تخلط حروف وأرقام ورموز</small>
      <button class="btn pri wide" id="go" style="margin-top:14px">حفظ والمتابعة</button><p class="msg bad" id="m"></p>
    </form>
    <button class="btn ghost wide" id="out" style="margin-top:6px">تسجيل خروج</button>`, step);
  $('#out').onclick = () => sb.auth.signOut({ scope: 'local' });
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    const pw = $('#pw').value;
    if (pw.length < 8) return ($('#m').textContent = 'كلمة السر لازم ٨ أحرف على الأقل');
    if (pw !== $('#pw2').value) return ($('#m').textContent = 'كلمتا السر غير متطابقتين');
    busy($('#go'), true, 'جاري الحفظ…');
    const u = await sb.auth.updateUser({ password: pw });
    if (u.error) { busy($('#go'), false, 'حفظ والمتابعة'); $('#m').textContent = arErr(u.error); return; }
    const r = await sb.rpc('complete_password_change');
    if (r.error) { busy($('#go'), false, 'حفظ والمتابعة'); $('#m').textContent = arErr(r.error); return; }
    toast('تم تغيير كلمة السر ✓');
    gate();
  };
}

async function renderEnroll(step) {
  gateScreen('<div class="loading">جاري تجهيز رمز الربط…</div>', step);
  const lf = await sb.auth.mfa.listFactors();
  for (const f of (lf.data && lf.data.all) || []) if (f.status !== 'verified') await sb.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'App ' + Date.now(), issuer: (S.company && S.company.name) || CFG.DEFAULT_NAME });
  if (error) { gateScreen(`<h1>تعذّر تجهيز المصادقة الثنائية</h1><p class="sub">${esc(arErr(error))}</p><button class="btn pri wide" onclick="location.reload()">إعادة المحاولة</button>`); return; }
  gateScreen(`
    <h1>اربط المصادقة الثنائية</h1>
    <p class="sub">خطوة إجبارية لحماية حسابك. امسح الرمز بتطبيق المصادقة في جوالك:
      <b>كلمات السر</b> في آيفون، أو <b>Google Authenticator</b>، أو <b>Microsoft Authenticator</b>.</p>
    <div class="qr"><img id="qrimg" alt="رمز QR للربط">
      <div><small class="muted">ما تقدر تمسح؟ اكتب هذا المفتاح يدوياً في التطبيق:</small><code id="secret">${esc(data.totp.secret)}</code>
      <button class="btn sm" id="copy" style="margin-top:8px">نسخ المفتاح</button>
      ${data.totp.uri ? `<a class="btn sm pri" href="${esc(data.totp.uri)}" style="margin-top:8px">فتح في تطبيق المصادقة (من الجوال)</a>` : ''}</div></div>
    <form id="f" novalidate><span class="muted" style="font-size:12.5px">بعد الربط، اكتب الرمز اللي يطلع في التطبيق:</span>
      <div class="otp" id="otp"></div>
      <button class="btn pri wide" id="go" style="margin-top:14px">تأكيد الربط والدخول</button><p class="msg bad" id="m"></p></form>
    <button class="btn ghost wide" id="out" style="margin-top:6px">تسجيل خروج</button>`, step);
  { // qr_code ممكن يكون SVG خام داخل data URI، نرمّزه عشان ما يكسر الصورة
    let qr = String(data.totp.qr_code || '');
    const mm = qr.match(/^data:image\/svg\+xml;(?:utf-?8,|charset=utf-?8,)?(.*)$/is);
    if (mm && !qr.includes(';base64,')) qr = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(mm[1].trim().startsWith('<') ? mm[1] : decodeURIComponent(mm[1]));
    else if (qr.trim().startsWith('<svg')) qr = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(qr);
    $('#qrimg').src = qr;
  }
  $('#copy').onclick = () => navigator.clipboard.writeText(data.totp.secret).then(() => toast('تم النسخ'));
  $('#out').onclick = () => sb.auth.signOut({ scope: 'local' });
  let running = false;
  const submit = async (code) => {
    if (running || code.length !== 6) return; running = true; busy($('#go'), true, 'جاري التحقق…');
    const { error: e2 } = await sb.auth.mfa.challengeAndVerify({ factorId: data.id, code });
    running = false; busy($('#go'), false, 'تأكيد الربط والدخول');
    if (e2) { $('#m').textContent = arErr(e2); o.clear(); return; }
    toast('تم ربط المصادقة الثنائية ✓');
    gate();
  };
  const o = otpBoxes($('#otp'), submit);
  $('#f').onsubmit = (e) => { e.preventDefault(); submit(o.get()); };
}

let gating = false;
async function gate() {
  if (gating) return; gating = true;
  try {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
      const { data: needs } = await sb.rpc('needs_setup');
      if (needs === true) return renderSetup();
      renderLogin(gate.note); gate.note = null; return;
    }
    const { data: me } = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
    if (!me || !me.active) { gate.note = 'هذا الحساب معطّل — راجع مدير النظام'; await sb.auth.signOut({ scope: 'local' }); return; }
    S.me = me;
    const [{ data: aal }, { data: lf }] = await Promise.all([sb.auth.mfa.getAuthenticatorAssuranceLevel(), sb.auth.mfa.listFactors()]);
    const verified = ((lf && lf.totp) || []).filter((f) => f.status === 'verified');
    const steps = me.must_change_password ? 2 : 0;
    if (verified.length && aal.currentLevel !== 'aal2') return renderVerify(verified[0].id);
    if (me.must_change_password) return renderChangePw(steps ? 1 : 0);
    if (!verified.length) return renderEnroll(me.role === 'employee' && steps ? 2 : 0);
    await startApp();
  } finally { gating = false; }
}

/* =====================================================================
   التطبيق
   ===================================================================== */
const NAV = [
  { r: 'overview', t: 'الرئيسية', i: 'home' },
  { r: 'projects', t: 'المشاريع والمهام', i: 'tasks' },
  { r: 'crm', t: 'العملاء والمبيعات', i: 'crm' },
  { r: 'finance', t: 'المالية والفواتير', i: 'money' },
  { r: 'audit', t: 'سجل التدقيق', i: 'audit' },
  { sep: true },
  { r: 'settings', t: 'الإعدادات', i: 'gear' },
];
const isAdmin = () => S.me && S.me.role === 'admin';

async function loadTeam() {
  S.team = (await q(sb.from('profiles').select('id, username, full_name, email, role, active, must_change_password, avatar_url, created_at').order('created_at'))) || [];
}

async function startApp() {
  await loadTeam();
  const c = S.company || {};
  const enter = S.enterAnim; S.enterAnim = false;
  root().innerHTML = `<div class="shell${enter ? ' entering' : ''}">
    <aside class="side" id="side">
      ${brandHTML()}
      <nav class="nav">${NAV.map((n) => n.sep ? '<div class="sep"></div>' : `<a href="#/${n.r}" data-r="${n.r}">${ic(n.i)}${esc(n.t)}</a>`).join('')}</nav>
      <div class="grow"></div>
      <div class="me">${avatar(S.me)}<div class="who"><b>${esc(S.me.full_name || S.me.username)}</b><small>${isAdmin() ? 'مدير النظام' : 'موظف'}</small></div>
        <button class="btn ghost icon" id="logout" title="تسجيل خروج">${ic('out')}</button></div>
    </aside>
    <div class="main">
      <div class="topbar"><button class="btn ghost icon menuBtn" id="menu" aria-label="القائمة">${ic('menu')}</button><h2 id="ptitle"></h2>
        <button class="btn ghost icon" id="theme" title="تبديل الوضع">${ic(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon')}</button></div>
      <div class="page" id="page"></div>
    </div></div>`;
  document.title = c.name || CFG.DEFAULT_NAME;
  $('#logout').onclick = async () => { if (await confirmBox('تبي تسجل خروج؟', 'تسجيل خروج', false)) sb.auth.signOut({ scope: 'local' }); };
  $('#theme').onclick = () => {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t; localStorage.setItem('theme', t);
    $('#theme').innerHTML = ic(t === 'dark' ? 'sun' : 'moon'); route();
  };
  $('#menu').onclick = () => toggleSide(true);
  window.onhashchange = route;
  route();
}
function toggleSide(open) {
  $('#side').classList.toggle('open', open);
  const s = $('.scrim'); if (s) s.remove();
  if (open) { const d = document.createElement('div'); d.className = 'scrim'; d.onclick = () => toggleSide(false); document.body.appendChild(d); }
}

function route() {
  if (!$('#page')) return;
  const [r, sub] = (location.hash.replace(/^#\/?/, '') || 'overview').split('/');
  const nav = NAV.find((n) => n.r === r) || NAV[0];
  S.route = nav.r;
  $$('.nav a').forEach((a) => a.classList.toggle('on', a.dataset.r === nav.r));
  $('#ptitle').textContent = nav.t;
  toggleSide(false);
  const page = $('#page');
  page.innerHTML = '<div class="loading">جاري التحميل…</div>';
  const views = { overview: viewOverview, projects: viewProjects, crm: viewCRM, finance: viewFinance, audit: viewAudit, settings: viewSettings };
  views[nav.r](page, sub).catch((e) => { console.error(e); page.innerHTML = `<div class="card">${emptyState('audit', 'تعذّر تحميل الصفحة', arErr(e))}</div>`; });
}

/* ---------- الرئيسية ---------- */
async function viewOverview(page) {
  const since = new Date(); since.setMonth(since.getMonth() - 5); since.setDate(1);
  const sinceISO = since.toISOString().slice(0, 10);
  const [rev, exp, inv, tasks, clients, deals, logs] = await Promise.all([
    q(sb.from('revenues').select('amount,date').gte('date', sinceISO)),
    q(sb.from('expenses').select('amount,date').gte('date', sinceISO)),
    q(sb.from('invoices').select('status,total,issue_date,due_date')),
    q(sb.from('tasks').select('status,due_date')),
    q(sb.from('clients').select('status')),
    q(sb.from('deals').select('stage,value')),
    q(sb.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(8)),
  ]);
  const today = todayISO(), mk = monthKey(today);
  const months = []; for (let i = 5; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); months.push(new Intl.DateTimeFormat('en-CA', { timeZone: tz(), year: 'numeric', month: '2-digit' }).format(d)); }
  const byM = (rows, dk, vk) => { const m = Object.fromEntries(months.map((k) => [k, 0])); rows.forEach((r) => { const k = monthKey(r[dk]); if (k in m) m[k] += +r[vk] || 0; }); return m; };
  const paid = inv.filter((i) => i.status === 'paid');
  const revM = byM(rev, 'date', 'amount'), paidM = byM(paid, 'issue_date', 'total'), expM = byM(exp, 'date', 'amount');
  months.forEach((k) => (revM[k] += paidM[k]));
  const revNow = revM[mk] || 0, expNow = expM[mk] || 0;
  const due = inv.filter((i) => i.status === 'sent' || i.status === 'overdue');
  const open = tasks.filter((t) => t.status !== 'done');
  const late = open.filter((t) => t.due_date && t.due_date < today).length;
  const openDeals = deals.filter((d) => !['won', 'lost'].includes(d.stage));
  const kpi = (t, v, s) => `<div class="card kpi"><span>${t}</span><b class="num">${v}</b><small>${s}</small></div>`;
  const hello = new Date().getHours() < 12 ? 'صباح الخير' : 'مساء الخير';
  page.innerHTML = `
    <div class="phead"><div><h3>${hello}، ${esc((S.me.full_name || S.me.username).split(' ')[0])}</h3><p>ملخص أعمال ${esc(S.company.name || 'شركتك')} — يتحدث تلقائياً من بياناتك</p></div>
      <div class="actions"><a class="btn" href="#/projects">${ic('plus')}مهمة</a><a class="btn" href="#/crm">${ic('plus')}عميل</a><a class="btn pri" href="#/finance">${ic('plus')}فاتورة</a></div></div>
    <div class="kpis">
      ${kpi('إيرادات هذا الشهر', money(revNow), 'إيرادات + فواتير مدفوعة')}
      ${kpi('مصروفات هذا الشهر', money(expNow), 'كل المصروفات المسجلة')}
      ${kpi('صافي الشهر', money(revNow - expNow), revNow - expNow >= 0 ? 'ربح' : 'خسارة')}
      ${kpi('فواتير مستحقة', money(due.reduce((s, i) => s + (+i.total || 0), 0)), `${numf(due.length)} فاتورة بانتظار الدفع`)}
      ${kpi('مهام مفتوحة', numf(open.length), late ? `${numf(late)} متأخرة` : 'لا يوجد تأخير')}
      ${kpi('صفقات مفتوحة', money(openDeals.reduce((s, d) => s + (+d.value || 0), 0)), `${numf(openDeals.length)} صفقة • ${numf(clients.filter((c) => c.status === 'active').length)} عميل نشط`)}
    </div>
    <div class="cols">
      <div class="card pad"><div class="chead"><h4>الإيرادات مقابل المصروفات</h4><div class="legend"><span><i style="background:var(--acc)"></i>إيرادات</span><span><i style="background:var(--line2)"></i>مصروفات</span></div></div>
        ${barChart(months, months.map((k) => revM[k]), months.map((k) => expM[k]))}</div>
      <div class="card pad"><div class="chead"><h4>مسار الصفقات</h4></div>${stageBars(deals)}</div>
    </div>
    <div class="card pad"><div class="chead"><h4>آخر النشاطات</h4><a href="#/audit" class="btn sm ghost">عرض الكل</a></div>
      ${logs.length ? `<ul class="feed">${logs.map(feedItem).join('')}</ul>` : `<div class="empty sm"><div class="ic">${ic('audit')}</div><p>أول ما تضيف أو تعدّل أي شي، يتسجّل هنا مين سوّاه ومتى.</p></div>`}</div>`;
}
function feedItem(l) {
  return `<li><span class="dot ${esc(l.action)}"></span><div><b>${esc(l.actor_name || 'النظام')}</b> ${esc(L.action[l.action] || l.action)} ${esc(L.entity[l.entity] || l.entity)}${l.summary ? `: <span class="muted">${esc(l.summary)}</span>` : ''}</div><time>${ago(l.created_at)}</time></li>`;
}
function barChart(labels, a, b) {
  const max = Math.max(...a, ...b);
  if (!max) return `<div class="chart-empty"><div>بانتظار البيانات — سجّل إيراداتك ومصروفاتك وتطلع هنا</div></div>`;
  const W = 640, H = 240, pl = 8, pr = 56, pt = 10, pb = 28, cw = (W - pl - pr) / labels.length, bw = Math.min(22, cw / 3.2);
  const y = (v) => pt + (H - pt - pb) * (1 - v / max);
  const mname = (k) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory', { month: 'short', timeZone: 'UTC' }).format(new Date(k + '-01'));
  let s = '';
  for (let i = 0; i <= 4; i++) { const v = (max / 4) * i, yy = y(v); s += `<line class="gl" x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}"/><text x="${W - pr + 6}" y="${yy + 4}">${numf(Math.round(v))}</text>`; }
  labels.forEach((k, i) => {
    const cx = pl + cw * i + cw / 2;
    s += `<rect x="${cx - bw - 2}" y="${y(a[i])}" width="${bw}" height="${H - pb - y(a[i])}" rx="4" fill="var(--acc)"><title>${money(a[i])}</title></rect>`;
    s += `<rect x="${cx + 2}" y="${y(b[i])}" width="${bw}" height="${H - pb - y(b[i])}" rx="4" fill="var(--line2)"><title>${money(b[i])}</title></rect>`;
    s += `<text x="${cx}" y="${H - 8}" text-anchor="middle">${mname(k)}</text>`;
  });
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="رسم الإيرادات والمصروفات">${s}</svg>`;
}
function stageBars(deals) {
  if (!deals.length) return `<div class="chart-empty"><div>بانتظار أول صفقة</div></div>`;
  const sum = {}; deals.forEach((d) => (sum[d.stage] = (sum[d.stage] || 0) + (+d.value || 0)));
  const max = Math.max(1, ...Object.values(sum));
  return `<div class="bars-h">${Object.keys(L.stage).map((k) => `<div class="row"><span>${L.stage[k]}</span><div class="track"><i style="width:${((sum[k] || 0) / max) * 100}%;${k === 'lost' ? 'background:var(--bad)' : k === 'won' ? 'background:var(--ok)' : ''}"></i></div><span class="num muted" style="text-align:left">${money(sum[k] || 0)}</span></div>`).join('')}</div>`;
}

/* ---------- المشاريع والمهام ---------- */
const teamOpts = () => [['', 'بدون إسناد'], ...S.team.filter((p) => p.active).map((p) => [p.id, p.full_name || p.username])];
async function viewProjects(page, sub) {
  const tab = sub === 'tasks' ? 'tasks' : (sub === 'list' ? 'projects' : (viewProjects.tab || 'tasks'));
  viewProjects.tab = tab;
  const [projects, tasks] = await Promise.all([
    q(sb.from('projects').select('*').order('created_at', { ascending: false })),
    q(sb.from('tasks').select('*').order('position').order('created_at')),
  ]);
  const st = viewProjects.state || (viewProjects.state = { mode: 'kanban', project: '', assignee: '', search: '' });
  page.innerHTML = `
    <div class="phead"><div><h3>المشاريع والمهام</h3><p>نظّم شغل الفريق، أسند المهام، وتابع الإنجاز</p></div>
      <div class="actions"><button class="btn" id="newProj">${ic('folder')}مشروع جديد</button><button class="btn pri" id="newTask">${ic('plus')}مهمة جديدة</button></div></div>
    <div class="tabs"><button data-t="tasks" class="${tab === 'tasks' ? 'on' : ''}">المهام (${numf(tasks.length)})</button><button data-t="projects" class="${tab === 'projects' ? 'on' : ''}">المشاريع (${numf(projects.length)})</button></div>
    <div id="pv"></div>`;
  $$('.tabs button', page).forEach((b) => (b.onclick = () => { viewProjects.tab = b.dataset.t; viewProjects(page); }));
  $('#newProj').onclick = () => projectForm();
  $('#newTask').onclick = () => taskForm({ project_id: st.project || null });
  const pv = $('#pv');
  if (tab === 'projects') {
    if (!projects.length) { pv.innerHTML = `<div class="card">${emptyState('folder', 'ما فيه مشاريع للحين', 'المشروع يجمع مهام مرتبطة ببعض — مثلاً «إطلاق الموقع» أو «عميل الأفق». أنشئ أول مشروع وابدأ أضف مهامه.', 'أنشئ أول مشروع', 'e1')}</div>`; $('#e1').onclick = () => projectForm(); return; }
    pv.innerHTML = `<div class="pgrid">${projects.map((p) => {
      const t = tasks.filter((x) => x.project_id === p.id), d = t.filter((x) => x.status === 'done').length, pct = t.length ? Math.round((d / t.length) * 100) : 0;
      return `<div class="card pcard" data-id="${p.id}"><div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start"><h5>${esc(p.name)}</h5>${pill(L.projStatus, L.projTone, p.status)}</div>
        <p>${esc(p.description) || '<span class="muted">بدون وصف</span>'}</p><div class="prog"><i style="width:${pct}%"></i></div>
        <footer><span>${numf(d)} من ${numf(t.length)} مهمة • ${numf(pct)}٪</span><span>${p.end_date ? 'ينتهي ' + dateF(p.end_date) : ''}</span></footer>
        <div style="display:flex;gap:6px;margin-top:12px"><button class="btn sm" data-open="${p.id}">المهام</button><button class="btn sm ghost" data-edit="${p.id}">تعديل</button></div></div>`;
    }).join('')}</div>`;
    pv.onclick = (e) => {
      const ed = e.target.closest('[data-edit]'); if (ed) return projectForm(projects.find((p) => p.id === ed.dataset.edit));
      const op = e.target.closest('[data-open],.pcard'); if (op) { st.project = op.dataset.open || op.dataset.id; viewProjects.tab = 'tasks'; viewProjects(page); }
    };
    return;
  }
  // تبويب المهام
  pv.innerHTML = `<div class="toolbar">
      <label class="search">${ic('search')}<input class="in" id="ts" placeholder="ابحث في المهام…" value="${esc(st.search)}"></label>
      <select class="in" id="tp"><option value="">كل المشاريع</option>${projects.map((p) => `<option value="${p.id}" ${p.id === st.project ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select>
      <select class="in" id="ta"><option value="">كل الفريق</option><option value="me" ${st.assignee === 'me' ? 'selected' : ''}>مهامي أنا</option>${S.team.map((p) => `<option value="${p.id}" ${p.id === st.assignee ? 'selected' : ''}>${esc(p.full_name || p.username)}</option>`).join('')}</select>
      <div class="seg"><button data-m="kanban" class="${st.mode === 'kanban' ? 'on' : ''}">لوحة</button><button data-m="list" class="${st.mode === 'list' ? 'on' : ''}">قائمة</button></div>
      <button class="btn sm" id="tcsv">${ic('dl')}تصدير</button>
    </div><div id="tl"></div>`;
  const draw = () => {
    const s = st.search.toLowerCase();
    const list = tasks.filter((t) => (!st.project || t.project_id === st.project)
      && (!st.assignee || t.assignee_id === (st.assignee === 'me' ? S.me.id : st.assignee))
      && (!s || (t.title + ' ' + t.description).toLowerCase().includes(s)));
    const tl = $('#tl');
    if (!tasks.length) { tl.innerHTML = `<div class="card">${emptyState('tasks', 'ما فيه مهام للحين', 'أضف مهمة، حدد أولويتها وتاريخها، وأسندها لأحد من الفريق. تقدر تنقلها بين المراحل بالسحب.', 'أضف أول مهمة', 'e2')}</div>`; $('#e2').onclick = () => taskForm({ project_id: st.project || null }); return; }
    const pname = (id) => (projects.find((p) => p.id === id) || {}).name || '';
    const due = (t) => t.due_date ? `<span style="${t.status !== 'done' && t.due_date < todayISO() ? 'color:var(--bad)' : ''}">${dateF(t.due_date)}</span>` : '';
    if (st.mode === 'list') {
      tl.innerHTML = list.length ? `<div class="card tablewrap"><table><thead><tr><th>المهمة</th><th>الحالة</th><th>الأولوية</th><th>المسؤول</th><th>الاستحقاق</th></tr></thead><tbody>${list.map((t) => `<tr class="click" data-id="${t.id}"><td><b>${esc(t.title)}</b><span class="sub">${esc(pname(t.project_id))}${t.attachments.length ? ` • ${numf(t.attachments.length)} مرفق` : ''}</span></td><td>${pill(L.taskStatus, L.taskTone, t.status)}</td><td>${pill(L.priority, L.priTone, t.priority)}</td><td>${t.assignee_id ? esc(personName(t.assignee_id)) : '<span class="muted">—</span>'}</td><td>${due(t) || '<span class="muted">—</span>'}</td></tr>`).join('')}</tbody></table></div>`
        : `<div class="card"><div class="empty sm"><p>ما فيه نتائج للفلتر الحالي</p></div></div>`;
      tl.onclick = (e) => { const r = e.target.closest('tr[data-id]'); if (r) taskForm(tasks.find((t) => t.id === r.dataset.id)); };
      return;
    }
    tl.innerHTML = `<div class="kanban">${Object.keys(L.taskStatus).map((k) => { const col = list.filter((t) => t.status === k); return `<section class="kcol" data-s="${k}"><header>${L.taskStatus[k]}<span>${numf(col.length)}</span></header>${col.map((t) => `<article class="kcard" draggable="true" data-id="${t.id}"><b>${esc(t.title)}</b><div class="meta">${pill(L.priority, L.priTone, t.priority)}${t.assignee_id ? `<span>${esc(personName(t.assignee_id))}</span>` : ''}${due(t)}${t.attachments.length ? `<span>${ic('clip')}</span>` : ''}</div>${t.project_id ? `<div class="meta" style="margin-top:6px">${ic('folder')} ${esc(pname(t.project_id))}</div>` : ''}</article>`).join('') || '<div class="kempty">اسحب مهمة هنا</div>'}</section>`; }).join('')}</div>`;
    $$('.kcard', tl).forEach((c) => {
      c.onclick = () => taskForm(tasks.find((t) => t.id === c.dataset.id));
      c.ondragstart = (e) => { e.dataTransfer.setData('text/plain', c.dataset.id); c.classList.add('drag'); };
      c.ondragend = () => c.classList.remove('drag');
    });
    $$('.kcol', tl).forEach((col) => {
      col.ondragover = (e) => { e.preventDefault(); col.classList.add('over'); };
      col.ondragleave = () => col.classList.remove('over');
      col.ondrop = async (e) => {
        e.preventDefault(); col.classList.remove('over');
        const id = e.dataTransfer.getData('text/plain'), t = tasks.find((x) => x.id === id);
        if (!t || t.status === col.dataset.s) return;
        const prev = t.status; t.status = col.dataset.s; draw();
        const { error } = await sb.from('tasks').update({ status: t.status }).eq('id', id);
        if (error) { t.status = prev; draw(); toast(arErr(error), true); }
      };
    });
  };
  $('#ts').oninput = debounce((e) => { st.search = e.target.value; draw(); });
  $('#tp').onchange = (e) => { st.project = e.target.value; draw(); };
  $('#ta').onchange = (e) => { st.assignee = e.target.value; draw(); };
  $$('.seg button', pv).forEach((b) => (b.onclick = () => { st.mode = b.dataset.m; $$('.seg button', pv).forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
  $('#tcsv').onclick = () => csv('tasks', tasks, [
    { label: 'المهمة', get: (t) => t.title }, { label: 'المشروع', get: (t) => (projects.find((p) => p.id === t.project_id) || {}).name || '' },
    { label: 'الحالة', get: (t) => L.taskStatus[t.status] }, { label: 'الأولوية', get: (t) => L.priority[t.priority] },
    { label: 'المسؤول', get: (t) => t.assignee_id ? personName(t.assignee_id) : '' }, { label: 'الاستحقاق', get: (t) => t.due_date || '' }, { label: 'الوصف', get: (t) => t.description }]);
  draw();
}
function projectForm(p) {
  formModal({
    title: p ? 'تعديل المشروع' : 'مشروع جديد', values: p || { status: 'active' },
    fields: [
      { k: 'name', label: 'اسم المشروع', required: true, full: true, max: 120 },
      { k: 'status', label: 'الحالة', type: 'select', options: Object.entries(L.projStatus) },
      { k: 'start_date', label: 'تاريخ البداية', type: 'date' },
      { k: 'end_date', label: 'تاريخ الانتهاء', type: 'date' },
      { k: 'description', label: 'الوصف', type: 'textarea', full: true },
    ],
    async onSave(v) { await q(p ? sb.from('projects').update(v).eq('id', p.id) : sb.from('projects').insert(v)); toast('تم الحفظ ✓'); route(); },
    onDelete: p ? async () => { await q(sb.from('projects').delete().eq('id', p.id)); toast('تم حذف المشروع ومهامه'); route(); } : null,
  });
}
async function taskForm(t) {
  const isNew = !t || !t.id;
  const projects = await q(sb.from('projects').select('id,name').order('name'));
  let files = (t && t.attachments) || [];
  const fileList = () => files.length ? `<ul class="files">${files.map((f, i) => `<li>${ic('clip')}<a href="#" data-dl="${i}">${esc(f.name)}</a><span class="muted">${(f.size / 1024).toFixed(0)} ك.ب</span><button type="button" class="btn ghost sm" data-rm="${i}">حذف</button></li>`).join('')}</ul>` : '<p class="muted" style="font-size:12.5px;margin-top:6px">ما فيه مرفقات</p>';
  formModal({
    title: isNew ? 'مهمة جديدة' : 'تعديل المهمة', size: 'lg', values: { status: 'todo', priority: 'medium', ...(t || {}) },
    fields: [
      { k: 'title', label: 'عنوان المهمة', required: true, full: true, max: 200 },
      { k: 'project_id', label: 'المشروع', type: 'select', blank: 'بدون مشروع', options: () => projects.map((p) => [p.id, p.name]) },
      { k: 'assignee_id', label: 'المسؤول', type: 'select', options: teamOpts },
      { k: 'status', label: 'الحالة', type: 'select', options: Object.entries(L.taskStatus) },
      { k: 'priority', label: 'الأولوية', type: 'select', options: Object.entries(L.priority) },
      { k: 'due_date', label: 'تاريخ الاستحقاق', type: 'date' },
      { k: 'description', label: 'التفاصيل', type: 'textarea', full: true },
    ],
    extra: isNew ? '<p class="muted" style="font-size:12.5px">تقدر تضيف مرفقات بعد ما تحفظ المهمة.</p>' : `<div class="field"><span>المرفقات</span><div id="flist">${fileList()}</div><label class="btn sm" style="margin-top:8px;align-self:flex-start">${ic('clip')}إرفاق ملف<input type="file" id="fup" hidden multiple></label><small>حد أقصى ٢٥ ميجا للملف</small></div>`,
    async onSave(v) {
      if (v.assignee_id === '') v.assignee_id = null;
      await q(isNew ? sb.from('tasks').insert(v) : sb.from('tasks').update(v).eq('id', t.id));
      toast('تم الحفظ ✓'); route();
    },
    onDelete: isNew ? null : async () => {
      if (files.length) await sb.storage.from('files').remove(files.map((f) => f.path));
      await q(sb.from('tasks').delete().eq('id', t.id)); toast('تم الحذف'); route();
    },
    after(ov) {
      if (isNew) return;
      const sync = async () => { await q(sb.from('tasks').update({ attachments: files }).eq('id', t.id)); t.attachments = files; $('#flist', ov).innerHTML = fileList(); };
      $('#fup', ov).onchange = async (e) => {
        const before = files.length;
        for (const f of e.target.files) {
          if (f.size > 25 * 1024 * 1024) { toast(`${f.name}: أكبر من ٢٥ ميجا`, true); continue; }
          const path = `tasks/${t.id}/${Date.now()}-${f.name.replace(/[^\w.\-]+/g, '_')}`;
          const { error } = await sb.storage.from('files').upload(path, f);
          if (error) { toast(arErr(error), true); continue; }
          files = files.concat({ path, name: f.name, size: f.size });
        }
        const added = files.length - before; e.target.value = ''; if (added) { await sync(); toast(added > 1 ? `تم رفع ${added} مرفقات ✓` : 'تم رفع المرفق ✓'); }
      };
      $('#flist', ov).onclick = async (e) => {
        const dl = e.target.closest('[data-dl]'), rm = e.target.closest('[data-rm]');
        if (dl) { e.preventDefault(); const f = files[+dl.dataset.dl]; const { data, error } = await sb.storage.from('files').createSignedUrl(f.path, 60, { download: f.name }); if (error) return toast(arErr(error), true); location.href = data.signedUrl; }
        if (rm && await confirmBox('حذف المرفق؟')) { const f = files[+rm.dataset.rm]; await sb.storage.from('files').remove([f.path]); files = files.filter((x) => x !== f); await sync(); }
      };
    },
  });
}

/* ---------- العملاء والمبيعات ---------- */
async function viewCRM(page) {
  const tab = viewCRM.tab || 'clients';
  const [clients, deals] = await Promise.all([
    q(sb.from('clients').select('*').order('created_at', { ascending: false })),
    q(sb.from('deals').select('*').order('created_at', { ascending: false })),
  ]);
  const st = viewCRM.state || (viewCRM.state = { search: '', status: '', dmode: 'kanban' });
  const cname = (id) => (clients.find((c) => c.id === id) || {}).name || '';
  page.innerHTML = `
    <div class="phead"><div><h3>العملاء والمبيعات</h3><p>سجل العملاء وجهات الاتصال، وتابع صفقاتك من أول تواصل لين الإغلاق</p></div>
      <div class="actions"><button class="btn" id="nDeal">${ic('plus')}صفقة</button><button class="btn pri" id="nClient">${ic('plus')}عميل جديد</button></div></div>
    <div class="tabs"><button data-t="clients" class="${tab === 'clients' ? 'on' : ''}">العملاء (${numf(clients.length)})</button><button data-t="deals" class="${tab === 'deals' ? 'on' : ''}">الصفقات (${numf(deals.length)})</button></div><div id="cv"></div>`;
  $$('.tabs button', page).forEach((b) => (b.onclick = () => { viewCRM.tab = b.dataset.t; viewCRM(page); }));
  $('#nClient').onclick = () => clientForm();
  $('#nDeal').onclick = () => dealForm(null, clients);
  const cv = $('#cv');
  if (tab === 'clients') {
    if (!clients.length) { cv.innerHTML = `<div class="card">${emptyState('crm', 'ما فيه عملاء للحين', 'أضف عملاءك (أفراد أو شركات) وجهات الاتصال عندهم، وتابع حالة كل عميل من «محتمل» إلى «نشط».', 'أضف أول عميل', 'e1')}</div>`; $('#e1').onclick = () => clientForm(); return; }
    cv.innerHTML = `<div class="toolbar"><label class="search">${ic('search')}<input class="in" id="cs" placeholder="ابحث بالاسم أو الشركة أو الإيميل…" value="${esc(st.search)}"></label>
      <select class="in" id="cst"><option value="">كل الحالات</option>${opts(L.clientStatus, st.status)}</select><button class="btn sm" id="ccsv">${ic('dl')}تصدير</button></div><div id="ct"></div>`;
    const draw = () => {
      const s = st.search.toLowerCase();
      const list = clients.filter((c) => (!st.status || c.status === st.status) && (!s || [c.name, c.company, c.email, c.phone].join(' ').toLowerCase().includes(s)));
      $('#ct').innerHTML = list.length ? `<div class="card tablewrap"><table><thead><tr><th>العميل</th><th>التواصل</th><th>الحالة</th><th>الصفقات</th><th>أضيف</th></tr></thead><tbody>${list.map((c) => {
        const ds = deals.filter((d) => d.client_id === c.id);
        return `<tr class="click" data-id="${c.id}"><td><b>${esc(c.name)}</b><span class="sub">${esc(c.company)}</span></td><td><span class="ltr">${esc(c.email) || '—'}</span><span class="sub ltr">${esc(c.phone)}</span></td><td>${pill(L.clientStatus, L.clientTone, c.status)}</td><td class="num">${numf(ds.length)}${ds.length ? `<span class="sub">${money(ds.reduce((a, d) => a + (+d.value || 0), 0))}</span>` : ''}</td><td class="muted">${dateF(c.created_at)}</td></tr>`;
      }).join('')}</tbody></table></div>` : '<div class="card"><div class="empty sm"><p>ما فيه نتائج</p></div></div>';
    };
    $('#cs').oninput = debounce((e) => { st.search = e.target.value; draw(); });
    $('#cst').onchange = (e) => { st.status = e.target.value; draw(); };
    $('#ct').onclick = (e) => { const r = e.target.closest('tr[data-id]'); if (r) clientDrawer(clients.find((c) => c.id === r.dataset.id), deals, clients); };
    $('#ccsv').onclick = () => csv('clients', clients, [{ label: 'الاسم', get: (c) => c.name }, { label: 'الشركة', get: (c) => c.company }, { label: 'الإيميل', get: (c) => c.email }, { label: 'الجوال', get: (c) => c.phone }, { label: 'الحالة', get: (c) => L.clientStatus[c.status] }, { label: 'ملاحظات', get: (c) => c.notes }]);
    draw(); return;
  }
  if (!deals.length) { cv.innerHTML = `<div class="card">${emptyState('chart', 'ما فيه صفقات للحين', 'سجّل الفرص البيعية بقيمتها ومرحلتها، وانقلها بين المراحل لين تكسبها. قيمة الصفقات المفتوحة تطلع في الرئيسية.', 'أضف أول صفقة', 'e1')}</div>`; $('#e1').onclick = () => dealForm(null, clients); return; }
  cv.innerHTML = `<div class="toolbar"><div class="seg"><button data-m="kanban" class="${st.dmode === 'kanban' ? 'on' : ''}">مسار</button><button data-m="list" class="${st.dmode === 'list' ? 'on' : ''}">قائمة</button></div><button class="btn sm" id="dcsv">${ic('dl')}تصدير</button></div><div id="dv"></div>`;
  $$('.seg button', cv).forEach((b) => (b.onclick = () => { st.dmode = b.dataset.m; viewCRM(page); }));
  $('#dcsv').onclick = () => csv('deals', deals, [{ label: 'الصفقة', get: (d) => d.title }, { label: 'العميل', get: (d) => cname(d.client_id) }, { label: 'القيمة', get: (d) => d.value }, { label: 'المرحلة', get: (d) => L.stage[d.stage] }, { label: 'الإغلاق المتوقع', get: (d) => d.expected_close || '' }, { label: 'المسؤول', get: (d) => d.owner_id ? personName(d.owner_id) : '' }]);
  const dv = $('#dv');
  if (st.dmode === 'list') {
    dv.innerHTML = `<div class="card tablewrap"><table><thead><tr><th>الصفقة</th><th>العميل</th><th>القيمة</th><th>المرحلة</th><th>الإغلاق المتوقع</th></tr></thead><tbody>${deals.map((d) => `<tr class="click" data-id="${d.id}"><td><b>${esc(d.title)}</b>${d.owner_id ? `<span class="sub">${esc(personName(d.owner_id))}</span>` : ''}</td><td>${esc(cname(d.client_id)) || '—'}</td><td class="num">${money(d.value)}</td><td>${pill(L.stage, L.stageTone, d.stage)}</td><td class="muted">${dateF(d.expected_close)}</td></tr>`).join('')}</tbody></table></div>`;
    dv.onclick = (e) => { const r = e.target.closest('tr[data-id]'); if (r) dealForm(deals.find((d) => d.id === r.dataset.id), clients); };
    return;
  }
  dv.innerHTML = `<div class="kanban k6">${Object.keys(L.stage).map((k) => { const col = deals.filter((d) => d.stage === k); return `<section class="kcol" data-s="${k}"><header>${L.stage[k]}<span>${money(col.reduce((a, d) => a + (+d.value || 0), 0))}</span></header>${col.map((d) => `<article class="kcard" draggable="true" data-id="${d.id}"><b>${esc(d.title)}</b><div class="meta"><span class="num">${money(d.value)}</span>${d.client_id ? `<span>${esc(cname(d.client_id))}</span>` : ''}</div></article>`).join('') || '<div class="kempty">اسحب صفقة هنا</div>'}</section>`; }).join('')}</div>`;
  $$('.kcard', dv).forEach((c) => { c.onclick = () => dealForm(deals.find((d) => d.id === c.dataset.id), clients); c.ondragstart = (e) => e.dataTransfer.setData('text/plain', c.dataset.id); });
  $$('.kcol', dv).forEach((col) => {
    col.ondragover = (e) => { e.preventDefault(); col.classList.add('over'); };
    col.ondragleave = () => col.classList.remove('over');
    col.ondrop = async (e) => { e.preventDefault(); col.classList.remove('over'); const id = e.dataTransfer.getData('text/plain'); const { error } = await sb.from('deals').update({ stage: col.dataset.s }).eq('id', id); if (error) return toast(arErr(error), true); viewCRM(page); };
  });
}
function clientForm(c, after) {
  formModal({
    title: c ? 'تعديل العميل' : 'عميل جديد', values: c || { status: 'lead' },
    fields: [
      { k: 'name', label: 'اسم العميل', required: true, max: 160 },
      { k: 'company', label: 'الشركة', max: 160 },
      { k: 'email', label: 'الإيميل', type: 'email', ltr: true },
      { k: 'phone', label: 'الجوال', type: 'tel', ltr: true, max: 30 },
      { k: 'status', label: 'الحالة', type: 'select', options: Object.entries(L.clientStatus) },
      { k: 'notes', label: 'ملاحظات', type: 'textarea', full: true },
    ],
    async onSave(v) { await q(c ? sb.from('clients').update(v).eq('id', c.id) : sb.from('clients').insert(v)); toast('تم الحفظ ✓'); if (after) after(); route(); },
    onDelete: c ? async () => { await q(sb.from('clients').delete().eq('id', c.id)); closeDrawer(); toast('تم الحذف'); route(); } : null,
  });
}
function dealForm(d, clients, preset = {}) {
  formModal({
    title: d ? 'تعديل الصفقة' : 'صفقة جديدة', values: d || { stage: 'new', owner_id: S.me.id, ...preset },
    fields: [
      { k: 'title', label: 'عنوان الصفقة', required: true, full: true, max: 160 },
      { k: 'client_id', label: 'العميل', type: 'select', blank: 'بدون عميل', options: () => clients.map((c) => [c.id, c.name]) },
      { k: 'value', label: 'القيمة', type: 'money', required: true },
      { k: 'stage', label: 'المرحلة', type: 'select', options: Object.entries(L.stage) },
      { k: 'expected_close', label: 'الإغلاق المتوقع', type: 'date' },
      { k: 'owner_id', label: 'المسؤول', type: 'select', options: teamOpts },
      { k: 'notes', label: 'ملاحظات', type: 'textarea', full: true },
    ],
    async onSave(v) { if (v.owner_id === '') v.owner_id = null; await q(d ? sb.from('deals').update(v).eq('id', d.id) : sb.from('deals').insert(v)); toast('تم الحفظ ✓'); closeDrawer(); route(); },
    onDelete: d ? async () => { await q(sb.from('deals').delete().eq('id', d.id)); toast('تم الحذف'); route(); } : null,
  });
}
function closeDrawer() { $$('.drawer, .drawer-scrim').forEach((e) => e.remove()); }
async function clientDrawer(c, deals, clients) {
  closeDrawer();
  const sc = document.createElement('div'); sc.className = 'scrim drawer-scrim'; sc.onclick = closeDrawer; document.body.appendChild(sc);
  const dr = document.createElement('aside'); dr.className = 'drawer'; document.body.appendChild(dr);
  const draw = async () => {
    const contacts = await q(sb.from('contacts').select('*').eq('client_id', c.id).order('created_at'));
    const ds = deals.filter((d) => d.client_id === c.id);
    dr.innerHTML = `<header><h4>${esc(c.name)}</h4><div class="actions"><button class="btn sm" id="ce">تعديل</button><button class="btn ghost icon" id="cx">${ic('x')}</button></div></header>
      <div class="body"><dl class="dl"><dt>الشركة</dt><dd>${esc(c.company) || '—'}</dd><dt>الإيميل</dt><dd class="ltr">${esc(c.email) || '—'}</dd><dt>الجوال</dt><dd class="ltr">${esc(c.phone) || '—'}</dd><dt>الحالة</dt><dd>${pill(L.clientStatus, L.clientTone, c.status)}</dd><dt>ملاحظات</dt><dd style="white-space:pre-wrap">${esc(c.notes) || '—'}</dd></dl>
      <div class="chead"><h4>جهات الاتصال</h4><button class="btn sm" id="ac">${ic('plus')}إضافة</button></div>
      ${contacts.length ? `<div class="card tablewrap" style="margin-bottom:18px"><table><tbody>${contacts.map((x) => `<tr class="click" data-cid="${x.id}"><td><b>${esc(x.name)}</b><span class="sub">${esc(x.title)}</span></td><td><span class="ltr">${esc(x.email)}</span><span class="sub ltr">${esc(x.phone)}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty sm"><p>ما فيه جهات اتصال لهذا العميل</p></div>'}
      <div class="chead"><h4>الصفقات</h4><button class="btn sm" id="ad">${ic('plus')}صفقة</button></div>
      ${ds.length ? `<div class="card tablewrap"><table><tbody>${ds.map((d) => `<tr><td><b>${esc(d.title)}</b></td><td class="num">${money(d.value)}</td><td>${pill(L.stage, L.stageTone, d.stage)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty sm"><p>ما فيه صفقات لهذا العميل</p></div>'}</div>`;
    $('#cx', dr).onclick = closeDrawer;
    $('#ce', dr).onclick = () => clientForm(c);
    $('#ad', dr).onclick = () => dealForm(null, clients, { client_id: c.id });
    const contactForm = (x) => formModal({ title: x ? 'تعديل جهة الاتصال' : 'جهة اتصال جديدة', values: x || {},
      fields: [{ k: 'name', label: 'الاسم', required: true, max: 120 }, { k: 'title', label: 'المسمى الوظيفي', max: 120 }, { k: 'email', label: 'الإيميل', type: 'email', ltr: true }, { k: 'phone', label: 'الجوال', type: 'tel', ltr: true, max: 30 }],
      async onSave(v) { await q(x ? sb.from('contacts').update(v).eq('id', x.id) : sb.from('contacts').insert({ ...v, client_id: c.id })); toast('تم الحفظ ✓'); draw(); },
      onDelete: x ? async () => { await q(sb.from('contacts').delete().eq('id', x.id)); draw(); } : null });
    $('#ac', dr).onclick = () => contactForm();
    $$('[data-cid]', dr).forEach((r) => (r.onclick = () => contactForm(contacts.find((x) => x.id === r.dataset.cid))));
  };
  dr.innerHTML = '<div class="loading">جاري التحميل…</div>';
  draw();
}

/* ---------- المالية ---------- */
async function viewFinance(page) {
  const tab = viewFinance.tab || 'invoices';
  const [invoices, expenses, revenues, clients] = await Promise.all([
    q(sb.from('invoices').select('*').order('issue_date', { ascending: false }).order('created_at', { ascending: false })),
    q(sb.from('expenses').select('*').order('date', { ascending: false })),
    q(sb.from('revenues').select('*').order('date', { ascending: false })),
    q(sb.from('clients').select('id,name,company,email,phone').order('name')),
  ]);
  const sum = (a, k) => a.reduce((s, r) => s + (+r[k] || 0), 0);
  const paid = sum(invoices.filter((i) => i.status === 'paid'), 'total'), due = sum(invoices.filter((i) => ['sent', 'overdue'].includes(i.status)), 'total');
  const totalRev = sum(revenues, 'amount') + paid, totalExp = sum(expenses, 'amount');
  const st = viewFinance.state || (viewFinance.state = { search: '', status: '' });
  page.innerHTML = `
    <div class="phead"><div><h3>المالية والفواتير</h3><p>الفواتير والمصروفات والإيرادات في مكان واحد — والأرقام بعملة ${esc(S.company.currency || 'SAR')}</p></div>
      <div class="actions"><button class="btn" id="nExp">${ic('plus')}مصروف</button><button class="btn" id="nRev">${ic('plus')}إيراد</button><button class="btn pri" id="nInv">${ic('plus')}فاتورة جديدة</button></div></div>
    <div class="kpis"><div class="card kpi"><span>إجمالي الإيرادات</span><b class="num">${money(totalRev)}</b><small>إيرادات + فواتير مدفوعة</small></div>
      <div class="card kpi"><span>إجمالي المصروفات</span><b class="num">${money(totalExp)}</b><small>${numf(expenses.length)} مصروف</small></div>
      <div class="card kpi"><span>الصافي</span><b class="num">${money(totalRev - totalExp)}</b><small>${totalRev - totalExp >= 0 ? 'ربح' : 'خسارة'}</small></div>
      <div class="card kpi"><span>مستحق التحصيل</span><b class="num">${money(due)}</b><small>فواتير مرسلة أو متأخرة</small></div></div>
    <div class="tabs"><button data-t="invoices" class="${tab === 'invoices' ? 'on' : ''}">الفواتير (${numf(invoices.length)})</button><button data-t="expenses" class="${tab === 'expenses' ? 'on' : ''}">المصروفات (${numf(expenses.length)})</button><button data-t="revenues" class="${tab === 'revenues' ? 'on' : ''}">الإيرادات (${numf(revenues.length)})</button></div><div id="fv"></div>`;
  $$('.tabs button', page).forEach((b) => (b.onclick = () => { viewFinance.tab = b.dataset.t; viewFinance(page); }));
  $('#nInv').onclick = () => invoiceForm(null, clients, invoices);
  $('#nExp').onclick = () => expenseForm();
  $('#nRev').onclick = () => revenueForm();
  const fv = $('#fv');
  const cname = (id) => (clients.find((c) => c.id === id) || {}).name || '';
  if (tab === 'invoices') {
    if (!invoices.length) { fv.innerHTML = `<div class="card">${emptyState('invoice', 'ما فيه فواتير للحين', 'أنشئ فاتورة بالبنود والكميات، والضريبة تنحسب تلقائياً. تقدر تطبعها أو تحفظها PDF وتتابع حالة الدفع.', 'أنشئ أول فاتورة', 'e1')}</div>`; $('#e1').onclick = () => invoiceForm(null, clients, invoices); return; }
    fv.innerHTML = `<div class="toolbar"><label class="search">${ic('search')}<input class="in" id="is" placeholder="ابحث برقم الفاتورة أو العميل…" value="${esc(st.search)}"></label><select class="in" id="ist"><option value="">كل الحالات</option>${opts(L.invStatus, st.status)}</select><button class="btn sm" id="icsv">${ic('dl')}تصدير</button></div><div id="it"></div>`;
    const draw = () => {
      const s = st.search.toLowerCase();
      const list = invoices.filter((i) => (!st.status || i.status === st.status) && (!s || (i.number + ' ' + cname(i.client_id)).toLowerCase().includes(s)));
      $('#it').innerHTML = list.length ? `<div class="card tablewrap"><table><thead><tr><th>الرقم</th><th>العميل</th><th>التاريخ</th><th>الاستحقاق</th><th>الإجمالي</th><th>الحالة</th><th></th></tr></thead><tbody>${list.map((i) => `<tr class="click" data-id="${i.id}"><td class="ltr"><b>${esc(i.number)}</b></td><td>${esc(cname(i.client_id)) || '—'}</td><td class="muted">${dateF(i.issue_date)}</td><td class="muted">${dateF(i.due_date)}</td><td class="num">${money(i.total)}</td><td>${pill(L.invStatus, L.invTone, i.status)}</td><td class="act"><button class="btn sm ghost" data-print="${i.id}">${ic('print')}</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="card"><div class="empty sm"><p>ما فيه نتائج</p></div></div>';
    };
    $('#is').oninput = debounce((e) => { st.search = e.target.value; draw(); });
    $('#ist').onchange = (e) => { st.status = e.target.value; draw(); };
    $('#it').onclick = (e) => {
      const p = e.target.closest('[data-print]'); if (p) { e.stopPropagation(); return printInvoice(invoices.find((i) => i.id === p.dataset.print), clients); }
      const r = e.target.closest('tr[data-id]'); if (r) invoiceForm(invoices.find((i) => i.id === r.dataset.id), clients, invoices);
    };
    $('#icsv').onclick = () => csv('invoices', invoices, [{ label: 'الرقم', get: (i) => i.number }, { label: 'العميل', get: (i) => cname(i.client_id) }, { label: 'التاريخ', get: (i) => i.issue_date }, { label: 'الاستحقاق', get: (i) => i.due_date || '' }, { label: 'قبل الضريبة', get: (i) => i.subtotal }, { label: 'الضريبة٪', get: (i) => i.tax_rate }, { label: 'الإجمالي', get: (i) => i.total }, { label: 'الحالة', get: (i) => L.invStatus[i.status] }]);
    draw(); return;
  }
  const isExp = tab === 'expenses', rows = isExp ? expenses : revenues;
  if (!rows.length) {
    fv.innerHTML = `<div class="card">${isExp ? emptyState('money', 'ما فيه مصروفات للحين', 'سجّل مصروفات الشركة (رواتب، إيجار، اشتراكات…) بتصنيفاتها، وتطلع لك في الرسم البياني والتقارير.', 'سجّل أول مصروف', 'e1') : emptyState('chart', 'ما فيه إيرادات للحين', 'سجّل الإيرادات اللي ما لها فاتورة (مبيعات نقدية، دعم، …). الفواتير المدفوعة تنحسب إيراد تلقائياً.', 'سجّل أول إيراد', 'e1')}</div>`;
    $('#e1').onclick = () => (isExp ? expenseForm() : revenueForm()); return;
  }
  fv.innerHTML = `<div class="toolbar"><label class="search">${ic('search')}<input class="in" id="xs" placeholder="بحث…"></label><button class="btn sm" id="xcsv">${ic('dl')}تصدير</button></div><div id="xt"></div>`;
  const draw = (s = '') => {
    const list = rows.filter((r) => !s || JSON.stringify([r.category, r.vendor, r.source, r.notes]).toLowerCase().includes(s.toLowerCase()));
    $('#xt').innerHTML = `<div class="card tablewrap"><table><thead><tr><th>التاريخ</th><th>${isExp ? 'التصنيف' : 'المصدر'}</th>${isExp ? '<th>المورد</th>' : ''}<th>المبلغ</th><th>ملاحظات</th></tr></thead><tbody>${list.map((r) => `<tr class="click" data-id="${r.id}"><td class="muted">${dateF(r.date)}</td><td><b>${esc(isExp ? r.category || 'عام' : r.source)}</b></td>${isExp ? `<td>${esc(r.vendor) || '—'}</td>` : ''}<td class="num">${money(r.amount)}</td><td class="muted">${esc(r.notes).slice(0, 80)}</td></tr>`).join('')}</tbody></table><div class="pager"><span>${numf(list.length)} سجل</span><b class="num">${money(list.reduce((a, r) => a + (+r.amount || 0), 0))}</b></div></div>`;
  };
  $('#xs').oninput = debounce((e) => draw(e.target.value));
  $('#xt').onclick = (e) => { const r = e.target.closest('tr[data-id]'); if (r) { const row = rows.find((x) => x.id === r.dataset.id); isExp ? expenseForm(row) : revenueForm(row); } };
  $('#xcsv').onclick = () => csv(tab, rows, isExp
    ? [{ label: 'التاريخ', get: (r) => r.date }, { label: 'التصنيف', get: (r) => r.category }, { label: 'المورد', get: (r) => r.vendor }, { label: 'المبلغ', get: (r) => r.amount }, { label: 'ملاحظات', get: (r) => r.notes }]
    : [{ label: 'التاريخ', get: (r) => r.date }, { label: 'المصدر', get: (r) => r.source }, { label: 'المبلغ', get: (r) => r.amount }, { label: 'ملاحظات', get: (r) => r.notes }]);
  draw();
}
function expenseForm(r) {
  formModal({ title: r ? 'تعديل المصروف' : 'مصروف جديد', values: r || { date: todayISO() },
    fields: [{ k: 'amount', label: 'المبلغ', type: 'money', required: true }, { k: 'date', label: 'التاريخ', type: 'date', required: true },
      { k: 'category', label: 'التصنيف', max: 60, placeholder: 'رواتب، إيجار، تسويق…' }, { k: 'vendor', label: 'المورد / الجهة', max: 120 }, { k: 'notes', label: 'ملاحظات', type: 'textarea', full: true }],
    async onSave(v) { await q(r ? sb.from('expenses').update(v).eq('id', r.id) : sb.from('expenses').insert(v)); toast('تم الحفظ ✓'); route(); },
    onDelete: r ? async () => { await q(sb.from('expenses').delete().eq('id', r.id)); route(); } : null });
}
function revenueForm(r) {
  formModal({ title: r ? 'تعديل الإيراد' : 'إيراد جديد', values: r || { date: todayISO() },
    fields: [{ k: 'source', label: 'المصدر', required: true, max: 120 }, { k: 'amount', label: 'المبلغ', type: 'money', required: true }, { k: 'date', label: 'التاريخ', type: 'date', required: true }, { k: 'notes', label: 'ملاحظات', type: 'textarea', full: true }],
    async onSave(v) { await q(r ? sb.from('revenues').update(v).eq('id', r.id) : sb.from('revenues').insert(v)); toast('تم الحفظ ✓'); route(); },
    onDelete: r ? async () => { await q(sb.from('revenues').delete().eq('id', r.id)); route(); } : null });
}
function nextInvoiceNumber(invoices) {
  const n = invoices.map((i) => +(String(i.number).match(/(\d+)\s*$/) || [0, 0])[1]).reduce((a, b) => Math.max(a, b), 0);
  return 'INV-' + String(n + 1).padStart(4, '0');
}
function invoiceForm(inv, clients, invoices) {
  let items = inv ? JSON.parse(JSON.stringify(inv.items || [])) : [{ description: '', qty: 1, price: 0 }];
  if (!items.length) items.push({ description: '', qty: 1, price: 0 });
  const rowsHTML = () => items.map((it, i) => `<tr><td><input class="in" data-i="${i}" data-k="description" value="${esc(it.description)}" placeholder="وصف البند" maxlength="200"></td><td style="width:80px"><input class="in" data-i="${i}" data-k="qty" type="number" min="0" step="any" value="${it.qty}"></td><td style="width:120px"><input class="in" data-i="${i}" data-k="price" type="number" min="0" step="0.01" value="${it.price}"></td><td style="width:110px" class="num" data-line="${i}">${money((+it.qty || 0) * (+it.price || 0))}</td><td style="width:36px"><button type="button" class="btn ghost icon sm" data-rmi="${i}" aria-label="حذف البند">${ic('x')}</button></td></tr>`).join('');
  const extra = `<div class="field" style="margin-top:4px"><span>البنود</span><table class="items"><thead><tr><th>الوصف</th><th>الكمية</th><th>السعر</th><th>المجموع</th><th></th></tr></thead><tbody id="irows">${rowsHTML()}</tbody></table>
    <button type="button" class="btn sm" id="addi" style="align-self:flex-start">${ic('plus')}إضافة بند</button></div><div class="totals" id="tot"></div>`;
  const calc = (rate) => { const sub = items.reduce((s, it) => s + (+it.qty || 0) * (+it.price || 0), 0); const tax = sub * (+rate || 0) / 100; return { sub: Math.round(sub * 100) / 100, total: Math.round((sub + tax) * 100) / 100, tax }; };
  formModal({
    title: inv ? `فاتورة ${inv.number}` : 'فاتورة جديدة', size: 'lg',
    values: inv || { number: nextInvoiceNumber(invoices), issue_date: todayISO(), status: 'draft', tax_rate: S.company.tax_rate ?? 0 },
    fields: [
      { k: 'number', label: 'رقم الفاتورة', required: true, ltr: true, max: 40 },
      { k: 'client_id', label: 'العميل', type: 'select', blank: 'اختر العميل', options: () => clients.map((c) => [c.id, c.name]) },
      { k: 'issue_date', label: 'تاريخ الإصدار', type: 'date', required: true },
      { k: 'due_date', label: 'تاريخ الاستحقاق', type: 'date' },
      { k: 'status', label: 'الحالة', type: 'select', options: Object.entries(L.invStatus) },
      { k: 'tax_rate', label: 'نسبة الضريبة ٪', type: 'number' },
      { k: 'notes', label: 'ملاحظات تطلع في الفاتورة', type: 'textarea', full: true },
    ],
    extra,
    async onSave(v, ov) {
      $$('#irows input[data-i]', ov).forEach((el) => { const it = items[+el.dataset.i]; if (it) it[el.dataset.k] = el.dataset.k === 'description' ? el.value : toEn(el.value); });
      const clean = items.filter((it) => it.description.trim() || +it.price);
      if (!clean.length) throw new Error('أضف بند واحد على الأقل');
      const c = calc(v.tax_rate);
      const row = { ...v, tax_rate: +v.tax_rate || 0, items: clean.map((it) => ({ description: it.description.trim(), qty: +it.qty || 0, price: +it.price || 0 })), subtotal: c.sub, total: c.total };
      await q(inv ? sb.from('invoices').update(row).eq('id', inv.id) : sb.from('invoices').insert(row));
      toast('تم حفظ الفاتورة ✓'); route();
    },
    onDelete: inv ? async () => { await q(sb.from('invoices').delete().eq('id', inv.id)); route(); } : null,
    after(ov) {
      const rateIn = ov.querySelector('[name=tax_rate]');
      const tot = () => { pull(); const c = calc(rateIn.value); $('#tot', ov).innerHTML = `<div><span>المجموع</span><b class="num">${money(c.sub)}</b></div><div><span>الضريبة (${numf(+rateIn.value || 0)}٪)</span><b class="num">${money(c.tax)}</b></div><div class="t"><span>الإجمالي</span><span class="num">${money(c.total)}</span></div>`; };
      // نقرأ القيم من الحقول نفسها قبل أي إعادة رسم، عشان ما يضيع شي انكتب بسرعة
      const pull = () => $$('#irows input[data-i]', ov).forEach((el) => { const it = items[+el.dataset.i]; if (it) it[el.dataset.k] = el.dataset.k === 'description' ? el.value : toEn(el.value); });
      const redraw = () => { $('#irows', ov).innerHTML = rowsHTML(); tot(); };
      $('#irows', ov).oninput = (e) => { const i = e.target.dataset.i; if (i == null) return; items[i][e.target.dataset.k] = e.target.dataset.k === 'description' ? e.target.value : toEn(e.target.value); $(`[data-line="${i}"]`, ov).textContent = money((+items[i].qty || 0) * (+items[i].price || 0)); tot(); };
      $('#irows', ov).onclick = (e) => { const b = e.target.closest('[data-rmi]'); if (b) { pull(); items.splice(+b.dataset.rmi, 1); if (!items.length) items.push({ description: '', qty: 1, price: 0 }); redraw(); } };
      $('#addi', ov).onclick = () => { pull(); items.push({ description: '', qty: 1, price: 0 }); redraw(); $$('#irows input[data-k=description]', ov).pop().focus(); };
      rateIn.oninput = tot; tot();
      if (inv) { const pb = document.createElement('button'); pb.type = 'button'; pb.className = 'btn'; pb.innerHTML = ic('print') + 'طباعة / PDF'; pb.onclick = () => printInvoice(inv, clients); ov.querySelector('footer .r').prepend(pb); }
    },
  });
}
function printInvoice(inv, clients) {
  const c = clients.find((x) => x.id === inv.client_id) || {}, co = S.company;
  const tax = (+inv.total || 0) - (+inv.subtotal || 0);
  $('#printArea').innerHTML = `<div class="inv" dir="rtl">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:28px">
      <div>${co.logo_url ? `<img src="${esc(co.logo_url)}" style="height:56px;margin-bottom:8px">` : ''}<h2 style="font-size:18px">${esc(co.name || '')}</h2></div>
      <div style="text-align:left"><h1>فاتورة</h1><div class="ltr" style="font-size:15px">${esc(inv.number)}</div><div>${pill(L.invStatus, L.invTone, inv.status)}</div></div></div>
    <div style="display:flex;justify-content:space-between;margin-bottom:24px;font-size:13px;line-height:1.9">
      <div><b>إلى:</b><br>${esc(c.name || '—')}<br>${esc(c.company || '')}<br><span class="ltr">${esc(c.email || '')}</span><br><span class="ltr">${esc(c.phone || '')}</span></div>
      <div><b>تاريخ الإصدار:</b> ${dateF(inv.issue_date)}<br><b>تاريخ الاستحقاق:</b> ${dateF(inv.due_date)}</div></div>
    <table><thead><tr><th>#</th><th>الوصف</th><th>الكمية</th><th>السعر</th><th>المجموع</th></tr></thead><tbody>${(inv.items || []).map((it, i) => `<tr><td>${i + 1}</td><td>${esc(it.description)}</td><td class="num">${numf(it.qty)}</td><td class="num">${money(it.price)}</td><td class="num">${money(it.qty * it.price)}</td></tr>`).join('')}</tbody></table>
    <div class="totals" style="margin-top:18px"><div><span>المجموع</span><span class="num">${money(inv.subtotal)}</span></div><div><span>الضريبة (${numf(inv.tax_rate)}٪)</span><span class="num">${money(tax)}</span></div><div class="t"><span>الإجمالي</span><span class="num">${money(inv.total)}</span></div></div>
    ${inv.notes ? `<p style="margin-top:28px;font-size:13px;white-space:pre-wrap"><b>ملاحظات:</b><br>${esc(inv.notes)}</p>` : ''}</div>`;
  setTimeout(() => window.print(), 50);
}

/* ---------- سجل التدقيق ---------- */
async function viewAudit(page) {
  const st = viewAudit.state || (viewAudit.state = { entity: '', actor: '', page: 0 });
  const PER = 50;
  let qy = sb.from('audit_logs').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(st.page * PER, st.page * PER + PER - 1);
  if (st.entity) qy = qy.eq('entity', st.entity);
  if (st.actor) qy = qy.eq('actor_id', st.actor);
  const { data: rows, count, error } = await qy;
  if (error) throw error;
  page.innerHTML = `
    <div class="phead"><div><h3>سجل التدقيق</h3><p>كل عملية في النظام تتسجّل تلقائياً باسم اللي سوّاها — السجل ما ينعدّل ولا ينحذف</p></div></div>
    <div class="toolbar"><select class="in" id="ae"><option value="">كل الأقسام</option>${opts(L.entity, st.entity)}</select>
      <select class="in" id="aa"><option value="">كل الأشخاص</option>${S.team.map((p) => `<option value="${p.id}" ${p.id === st.actor ? 'selected' : ''}>${esc(p.full_name || p.username)}</option>`).join('')}</select>
      <button class="btn sm" id="acsv">${ic('dl')}تصدير الصفحة</button></div>
    ${rows.length ? `<div class="card tablewrap"><table><thead><tr><th>الوقت</th><th>الشخص</th><th>العملية</th><th>القسم</th><th>التفاصيل</th></tr></thead><tbody>${rows.map((l) => `<tr><td class="muted" style="white-space:nowrap">${dtF(l.created_at)}</td><td><b>${esc(l.actor_name || 'النظام')}</b></td><td>${pill(L.action, { insert: 'ok', update: 'acc', delete: 'bad', setup: 'warn' }, l.action)}</td><td>${esc(L.entity[l.entity] || l.entity)}</td><td class="muted">${esc(l.summary)}</td></tr>`).join('')}</tbody></table>
      <div class="pager"><span>${numf(count)} عملية</span><div class="actions"><button class="btn sm" id="pp" ${st.page ? '' : 'disabled'}>السابق</button><span>صفحة ${numf(st.page + 1)} من ${numf(Math.max(1, Math.ceil(count / PER)))}</span><button class="btn sm" id="pn" ${(st.page + 1) * PER < count ? '' : 'disabled'}>التالي</button></div></div></div>`
      : `<div class="card">${emptyState('audit', st.entity || st.actor ? 'ما فيه عمليات بهذا الفلتر' : 'السجل فاضي', 'أول ما أحد من الفريق يضيف أو يعدّل أو يحذف أي شي، يتسجّل هنا بالاسم والوقت.')}</div>`}`;
  $('#ae').onchange = (e) => { st.entity = e.target.value; st.page = 0; viewAudit(page); };
  $('#aa').onchange = (e) => { st.actor = e.target.value; st.page = 0; viewAudit(page); };
  if ($('#pp')) { $('#pp').onclick = () => { st.page--; viewAudit(page); }; $('#pn').onclick = () => { st.page++; viewAudit(page); }; }
  $('#acsv').onclick = () => csv('audit', rows, [{ label: 'الوقت', get: (l) => l.created_at }, { label: 'الشخص', get: (l) => l.actor_name }, { label: 'العملية', get: (l) => L.action[l.action] || l.action }, { label: 'القسم', get: (l) => L.entity[l.entity] || l.entity }, { label: 'التفاصيل', get: (l) => l.summary }]);
}

/* ---------- الإعدادات ---------- */
async function viewSettings(page, sub) {
  const tabs = [['profile', 'الملف الشخصي', 'user'], ['security', 'الأمان', 'lock'], ['company', 'هوية الشركة', 'build']];
  if (isAdmin()) tabs.push(['team', 'إدارة الموظفين', 'team']);      // الموظف ما يشوفها أبداً
  let tab = tabs.find((t) => t[0] === sub) ? sub : 'profile';
  page.innerHTML = `<div class="phead"><div><h3>الإعدادات</h3><p>ملفك الشخصي، الأمان، هوية الشركة${isAdmin() ? '، والفريق' : ''}</p></div></div>
    <div class="tabs">${tabs.map(([k, t]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div><div id="sv"></div>`;
  $$('.tabs button', page).forEach((b) => (b.onclick = () => { location.hash = '#/settings/' + b.dataset.t; }));
  const sv = $('#sv');
  if (tab === 'profile') return settingsProfile(sv);
  if (tab === 'security') return settingsSecurity(sv);
  if (tab === 'company') return settingsCompany(sv);
  if (tab === 'team' && isAdmin()) return settingsTeam(sv);
}
function settingsProfile(sv) {
  const me = S.me;
  sv.innerHTML = `<div class="card pad" style="max-width:640px">
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:18px">${avatar(me, 'lg')}<div><label class="btn sm">${ic('user')}تغيير الصورة<input type="file" id="avf" accept="image/*" hidden></label>${me.avatar_url ? '<button class="btn sm ghost" id="avr">إزالة</button>' : ''}<p class="muted" style="font-size:12px;margin-top:6px">PNG أو JPG، أقل من ٢ ميجا</p></div></div>
    <form id="pf"><div class="grid2"><label class="field"><span>الاسم الكامل</span><input class="in" id="fn" value="${esc(me.full_name)}" maxlength="80"></label>
      <label class="field"><span>اسم المستخدم</span><input class="in ltr" value="${esc(me.username)}" disabled></label>
      <label class="field" style="grid-column:1/-1"><span>الإيميل</span><input class="in" type="email" value="${esc(me.email)}" disabled><small>لتغيير الإيميل أو اسم المستخدم راجع مدير النظام</small></label></div>
      <button class="btn pri" id="ps">حفظ</button></form></div>`;
  const save = async (avatar_url) => { await q(sb.rpc('update_my_profile', { p_full_name: $('#fn').value, p_avatar_url: avatar_url === undefined ? me.avatar_url : avatar_url })); await loadMe(); };
  $('#pf').onsubmit = async (e) => { e.preventDefault(); busy($('#ps'), true, 'جاري الحفظ…'); try { await save(); toast('تم الحفظ ✓'); } finally { busy($('#ps'), false, 'حفظ'); } };
  $('#avf').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (f.size > 2 * 1024 * 1024) return toast('الصورة أكبر من ٢ ميجا', true);
    const path = `avatars/${me.id}-${Date.now()}.${(f.name.split('.').pop() || 'png').replace(/\W/g, '')}`;
    const { error } = await sb.storage.from('branding').upload(path, f, { upsert: true });
    if (error) return toast(arErr(error), true);
    await save(sb.storage.from('branding').getPublicUrl(path).data.publicUrl); toast('تم تحديث الصورة ✓');
  };
  if ($('#avr')) $('#avr').onclick = async () => { await save(null); };
}
async function loadMe() {
  S.me = await q(sb.from('profiles').select('*').eq('id', S.me.id).single());
  await loadTeam();
  const who = $('.me'); if (who) { who.querySelector('.av').outerHTML = avatar(S.me); who.querySelector('b').textContent = S.me.full_name || S.me.username; }
  route();
}
async function settingsSecurity(sv) {
  const { data: lf } = await sb.auth.mfa.listFactors();
  const f = ((lf && lf.totp) || []).filter((x) => x.status === 'verified');
  sv.innerHTML = `<div class="card pad" style="max-width:640px">
    <div class="setrow"><div><b>المصادقة الثنائية</b><small>${f.length ? `مفعّلة • ${numf(f.length)} جهاز مربوط منذ ${dateF(f[0].created_at)}` : 'غير مفعّلة'}</small></div>${pill({ on: 'مفعّلة', off: 'غير مفعّلة' }, { on: 'ok', off: 'bad' }, f.length ? 'on' : 'off')}</div>
    <div class="setrow"><div><b>كلمة السر</b><small>غيّرها متى ما تبي. لازم تكون ٨ أحرف على الأقل.</small></div><button class="btn" id="cp">تغيير كلمة السر</button></div>
    <div class="setrow"><div><b>تسجيل الخروج من كل الأجهزة</b><small>يطلّعك من أي جهاز ثاني داخل بحسابك</small></div><button class="btn danger" id="so">خروج من الكل</button></div></div>`;
  $('#cp').onclick = () => modal({ title: 'تغيير كلمة السر', body: `<form id="cf">${pwField('n1', 'كلمة السر الجديدة', 'new-password')}${pwField('n2', 'تأكيدها', 'new-password')}<p class="msg bad" id="cm"></p></form>`,
    foot: '<div class="r"><button class="btn" data-c>إلغاء</button><button class="btn pri" data-s>حفظ</button></div>',
    onOpen(ov, close) {
      ov.querySelector('[data-c]').onclick = close;
      ov.querySelector('[data-s]').onclick = async () => {
        const a = $('#n1', ov).value; if (a.length < 8) return ($('#cm', ov).textContent = 'كلمة السر لازم ٨ أحرف على الأقل');
        if (a !== $('#n2', ov).value) return ($('#cm', ov).textContent = 'كلمتا السر غير متطابقتين');
        const { error } = await sb.auth.updateUser({ password: a });
        if (error) return ($('#cm', ov).textContent = arErr(error));
        close(); toast('تم تغيير كلمة السر ✓');
      };
    } });
  $('#so').onclick = async () => { if (await confirmBox('بيطلعك من كل الأجهزة، وتحتاج تدخل من جديد.', 'خروج من الكل')) sb.auth.signOut({ scope: 'global' }); };
}
const CURRENCIES = { SAR: 'ريال سعودي (SAR)', AED: 'درهم إماراتي (AED)', KWD: 'دينار كويتي (KWD)', QAR: 'ريال قطري (QAR)', BHD: 'دينار بحريني (BHD)', OMR: 'ريال عماني (OMR)', EGP: 'جنيه مصري (EGP)', JOD: 'دينار أردني (JOD)', USD: 'دولار أمريكي (USD)', EUR: 'يورو (EUR)', GBP: 'جنيه إسترليني (GBP)' };
const TZS = ['Asia/Riyadh', 'Asia/Dubai', 'Asia/Kuwait', 'Asia/Qatar', 'Asia/Bahrain', 'Asia/Muscat', 'Africa/Cairo', 'Asia/Amman', 'Asia/Baghdad', 'Europe/London', 'Europe/Istanbul', 'UTC'];
function settingsCompany(sv) {
  const c = S.company, ro = false; // كل الموظفين يقدرون يعدّلون هوية الشركة
  sv.innerHTML = `<div class="card pad" style="max-width:720px">
    ${ro ? '<p class="muted" style="margin-bottom:14px">هذي الإعدادات يعدّلها مدير النظام فقط.</p>' : ''}
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:18px"><div class="logo" style="width:64px;height:64px;font-size:24px;border-radius:16px"><img src="${esc(c.logo_url || 'logo.png')}" alt=""></div>
      ${ro ? '' : `<div><label class="btn sm">رفع الشعار<input type="file" id="lg" accept="image/*" hidden></label>${c.logo_url ? '<button class="btn sm ghost" id="lgr">إزالة</button>' : ''}<p class="muted" style="font-size:12px;margin-top:6px">صورة من اللابتوب أو الجوال (PNG/JPG/SVG حتى ٢ ميجا) — تطلع في القائمة وشاشة الدخول والفواتير</p></div>`}</div>
    <form id="cf"><div class="grid2">
      <label class="field" style="grid-column:1/-1"><span>اسم الشركة</span><input class="in" id="cn" value="${esc(c.name)}" maxlength="120" ${ro ? 'disabled' : ''}></label>
      <label class="field"><span>العملة</span><select class="in" id="cc" ${ro ? 'disabled' : ''}>${opts(CURRENCIES, c.currency)}</select></label>
      <label class="field"><span>المنطقة الزمنية</span><select class="in" id="ct" ${ro ? 'disabled' : ''}>${TZS.map((t) => `<option ${t === c.timezone ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="field"><span>نسبة الضريبة الافتراضية ٪</span><input class="in" id="cx" type="number" min="0" max="100" step="0.01" value="${esc(c.tax_rate)}" ${ro ? 'disabled' : ''}></label>
    </div>${ro ? '' : '<button class="btn pri" id="cs">حفظ</button>'}</form></div>`;
  if (ro) return;
  const upd = async (patch) => { await q(sb.from('company_settings').update(patch).eq('id', 1)); await loadCompany(); startApp(); location.hash = '#/settings/company'; };
  $('#cf').onsubmit = async (e) => { e.preventDefault(); busy($('#cs'), true, 'جاري الحفظ…'); try { await upd({ name: $('#cn').value.trim(), currency: $('#cc').value, timezone: $('#ct').value, tax_rate: +toEn($('#cx').value) || 0 }); toast('تم الحفظ ✓'); } finally { busy($('#cs'), false, 'حفظ'); } };
  $('#lg').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return; if (f.size > 2 * 1024 * 1024) return toast('الشعار أكبر من ٢ ميجا', true);
    const path = `logo/${Date.now()}.${(f.name.split('.').pop() || 'png').replace(/\W/g, '')}`;
    const { error } = await sb.storage.from('branding').upload(path, f, { upsert: true });
    if (error) return toast(arErr(error), true);
    await upd({ logo_url: sb.storage.from('branding').getPublicUrl(path).data.publicUrl }); toast('تم تحديث الشعار ✓');
  };
  if ($('#lgr')) $('#lgr').onclick = () => upd({ logo_url: null });
}
async function adminCall(body) {
  const { data, error } = await sb.functions.invoke('admin-users', { body });
  const err = error ? await fnErr(error) : data && data.error;
  if (err) throw new Error(err);
  return data;
}
async function settingsTeam(sv) {
  await loadTeam();
  const emps = S.team;
  sv.innerHTML = `<div class="toolbar" style="justify-content:space-between"><p class="muted">الموظف يحصل على كل صلاحيات التشغيل، ما عدا هذا القسم. أول دخول له: يغيّر كلمة السر ويربط المصادقة الثنائية إجبارياً.</p><button class="btn pri" id="ae">${ic('plus')}إضافة موظف</button></div>
    ${emps.length > 1 ? '' : `<div class="card" style="margin-bottom:14px">${emptyState('team', 'ما فيه موظفين للحين', 'أضف حساب لكل موظف بدل ما تشاركون حساب واحد — عشان كل عملية تتسجّل باسم صاحبها.', '')}</div>`}
    <div class="card tablewrap"><table><thead><tr><th>الموظف</th><th>الإيميل</th><th>الدور</th><th>الحالة</th><th>أضيف</th><th></th></tr></thead><tbody>${emps.map((p) => `<tr><td><div style="display:flex;align-items:center;gap:10px">${avatar(p)}<div><b>${esc(p.full_name || p.username)}</b><span class="sub ltr">@${esc(p.username)}</span></div></div></td><td class="ltr">${esc(p.email)}</td>
      <td>${p.role === 'admin' ? '<span class="pill acc plain">مدير</span>' : '<span class="pill plain">موظف</span>'}</td>
      <td>${!p.active ? '<span class="pill bad">معطّل</span>' : p.must_change_password ? '<span class="pill warn">بانتظار أول دخول</span>' : '<span class="pill ok">فعّال</span>'}</td>
      <td class="muted">${dateF(p.created_at)}</td>
      <td class="act">${p.role === 'admin' ? '' : `<button class="btn sm" data-act="pw" data-id="${p.id}">كلمة السر</button> <button class="btn sm" data-act="2fa" data-id="${p.id}">إعادة 2FA</button> <button class="btn sm ${p.active ? 'danger' : ''}" data-act="toggle" data-id="${p.id}">${p.active ? 'تعطيل' : 'تفعيل'}</button>`}</td></tr>`).join('')}</tbody></table></div>`;
  $('#ae').onclick = () => {
    const pw = genPw();
    formModal({ title: 'إضافة موظف', values: { password: pw },
      fields: [{ k: 'full_name', label: 'الاسم الكامل', required: true, max: 80 }, { k: 'username', label: 'اسم المستخدم', required: true, ltr: true, max: 30, hint: 'حروف إنجليزية صغيرة وأرقام و _ .' },
        { k: 'email', label: 'الإيميل', type: 'email', required: true, ltr: true, full: true }, { k: 'password', label: 'كلمة السر المؤقتة', required: true, ltr: true, full: true, hint: 'أعطها للموظف — بيغيّرها إجبارياً أول ما يدخل' }],
      async onSave(v) {
        v.username = toEn(v.username).toLowerCase();
        await adminCall({ action: 'create', ...v });
        modal({ title: 'تم إنشاء الحساب ✓', body: `<p style="line-height:1.9">أرسل هذي البيانات للموظف بطريقة آمنة:</p><div class="card pad" style="margin-top:10px;line-height:2"><div><span class="muted">الرابط:</span> <span class="ltr">${esc(location.origin + location.pathname)}</span></div><div><span class="muted">الإيميل:</span> <span class="ltr">${esc(v.email)}</span></div><div><span class="muted">كلمة السر المؤقتة:</span> <b class="ltr">${esc(v.password)}</b></div></div><button class="btn" id="cpy" style="margin-top:12px">نسخ البيانات</button>`,
          onOpen(ov) { $('#cpy', ov).onclick = () => navigator.clipboard.writeText(`الرابط: ${location.origin + location.pathname}\nالإيميل: ${v.email}\nكلمة السر المؤقتة: ${v.password}`).then(() => toast('تم النسخ')); } });
        settingsTeam(sv);
      } });
  };
  sv.querySelector('tbody').onclick = async (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const p = emps.find((x) => x.id === b.dataset.id), name = p.full_name || p.username;
    try {
      if (b.dataset.act === 'toggle') {
        if (!(await confirmBox(p.active ? `تعطيل حساب ${name}؟ ما يقدر يدخل لين تفعّله.` : `تفعيل حساب ${name}؟`, p.active ? 'تعطيل' : 'تفعيل', p.active))) return;
        await adminCall({ action: 'set_active', user_id: p.id, active: !p.active }); toast('تم ✓');
      } else if (b.dataset.act === '2fa') {
        if (!(await confirmBox(`إعادة تعيين المصادقة الثنائية لـ ${name}؟ بيطلب منه يربطها من جديد أول ما يدخل.`, 'إعادة تعيين', false))) return;
        await adminCall({ action: 'reset_2fa', user_id: p.id }); toast('تمت إعادة التعيين ✓');
      } else if (b.dataset.act === 'pw') {
        const pw = genPw();
        if (!(await confirmBox(`كلمة السر المؤقتة الجديدة لـ ${name}:\n${pw}\n\nبيطلب منه يغيّرها أول ما يدخل.`, 'تعيين', false))) return;
        await adminCall({ action: 'reset_password', user_id: p.id, password: pw });
        navigator.clipboard && navigator.clipboard.writeText(pw).catch(() => {});
        toast('تم التعيين ✓ (انتسخت كلمة السر)');
      }
      settingsTeam(sv);
    } catch (err) { toast(arErr(err), true); }
  };
}

/* ---------- التشغيل ---------- */
(async function boot() {
  await tabCheck();
  sb = supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { auth: { storage: window.sessionStorage, persistSession: true } });
  await loadCompany();
  sb.auth.onAuthStateChange((ev) => {
    if (S.inlineAuth) return;   // شاشة الدخول ماسكة الخطوات بنفسها
    if (ev === 'SIGNED_OUT') { S.me = null; setTimeout(gate, 0); }
    if (ev === 'SIGNED_IN') setTimeout(() => { if (!$('#page')) gate(); }, 0);   // التحقق وتغيير كلمة السر ينادون gate بنفسهم
  });
  gate();
})();
