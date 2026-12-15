// Edge Function: admin-users
// - login: الدخول باسم المستخدم (يحوّل اليوزر لإيميل داخل الخادم)
// - setup: تأسيس حساب المدير لأول مرة (يشتغل بس إذا ما فيه ولا مستخدم)
// - create / set_active / reset_password / reset_2fa: للأدمن فقط (aal2)
// مفتاح service_role متوفر تلقائياً في بيئة Supabase، ما ينكتب في أي ملف.
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const fail = (msg: string, s = 400) => json({ error: msg }, s);

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME = /^[a-z0-9_.]{3,30}$/;
const strongPw = (p: unknown) => typeof p === 'string' && p.length >= 8 && p.length <= 72;

const admin = createClient(URL_, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });

async function usernameTaken(u: string) {
  const { data } = await admin.from('profiles').select('id').eq('username', u).maybeSingle();
  return !!data;
}

async function audit(actor: { id: string; name: string } | null, action: string, recordId: string, summary: string) {
  await admin.from('audit_logs').insert({
    actor_id: actor?.id ?? null, actor_name: actor?.name ?? 'النظام',
    action, entity: 'employees', record_id: recordId, summary,
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail('Method not allowed', 405);

  let body: Record<string, any>;
  try { body = await req.json(); } catch { return fail('طلب غير صالح'); }
  const action = String(body.action || '');

  /* ---------- الدخول باسم المستخدم ----------
     نحوّل اليوزر لإيميل هنا في الخادم ونسجّل الدخول، والإيميل ما يرجع للمتصفح أبداً.
     أي خطأ (يوزر غير موجود أو كلمة سر غلط) يرجع نفس الرسالة عشان ما نكشف وش الموجود. */
  if (action === 'login') {
    const BAD = 'بيانات الدخول غير صحيحة';
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!USERNAME.test(username) || !password || password.length > 72) return fail(BAD, 400);
    const { data: prof } = await admin.from('profiles').select('email').eq('username', username).maybeSingle();
    const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
    const pub = createClient(URL_, ANON, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: ip ? { 'X-Forwarded-For': ip } : {} },
    });
    // حتى لو اليوزر مو موجود نجرب بإيميل وهمي، عشان وقت الرد يكون متقارب
    const { data, error } = await pub.auth.signInWithPassword({ email: prof?.email || `${crypto.randomUUID()}@invalid.local`, password });
    if (error || !data.session) {
      const tooMany = error && (error.status === 429 || /rate/i.test(error.message));
      // "معطّل" يطلع بس لو كلمة السر صحيحة (Supabase يتحقق منها قبل الحظر)
      const banned = error && /banned/i.test(error.message);
      return fail(tooMany ? 'محاولات كثيرة، انتظر شوي وجرب' : banned ? 'هذا الحساب معطّل — راجع مدير النظام' : BAD, tooMany ? 429 : 400);
    }
    return json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
  }

  /* ---------- تأسيس المدير (أول تشغيل) ---------- */
  if (action === 'setup') {
    const { data: needs } = await admin.rpc('needs_setup');
    if (needs !== true) return fail('النظام مؤسس من قبل', 403);
    const email = String(body.email || '').trim().toLowerCase();
    const username = String(body.username || '').trim().toLowerCase();
    const full_name = String(body.full_name || '').trim().slice(0, 80);
    const company = String(body.company || '').trim().slice(0, 120);
    if (!EMAIL.test(email)) return fail('الإيميل غير صحيح');
    if (!USERNAME.test(username)) return fail('اسم المستخدم لازم ٣–٣٠ حرف إنجليزي صغير أو رقم أو _ .');
    if (!strongPw(body.password)) return fail('كلمة السر لازم ٨ أحرف على الأقل');
    const { data, error } = await admin.auth.admin.createUser({
      email, password: body.password, email_confirm: true,
      app_metadata: { created_by_server: true, role: 'admin', username, full_name },
    });
    if (error) return fail(error.message);
    // لو انطلب التأسيس مرتين بنفس اللحظة: نخلي أول واحد بس
    const { count } = await admin.from('profiles').select('id', { count: 'exact', head: true });
    if ((count ?? 0) > 1) { await admin.auth.admin.deleteUser(data.user.id); return fail('النظام مؤسس من قبل', 403); }
    if (company) await admin.from('company_settings').update({ name: company }).eq('id', 1);
    await audit({ id: data.user.id, name: full_name || username }, 'setup', data.user.id, 'تأسيس النظام وحساب المدير');
    return json({ ok: true });
  }

  /* ---------- باقي العمليات: للأدمن فقط ---------- */
  const auth = req.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return fail('غير مصرح', 401);
  const asUser = createClient(URL_, ANON, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: u } = await asUser.auth.getUser();
  if (!u?.user) return fail('غير مصرح', 401);
  const { data: isAdmin } = await asUser.rpc('is_admin');   // يشترط aal2 + حساب فعّال + دور admin
  if (isAdmin !== true) return fail('هذي العملية للمدير فقط', 403);
  const { data: me } = await admin.from('profiles').select('full_name, username').eq('id', u.user.id).single();
  const actor = { id: u.user.id, name: me?.full_name || me?.username || '' };

  const target = String(body.user_id || '');
  async function loadTarget() {
    const { data } = await admin.from('profiles').select('id, role, username').eq('id', target).maybeSingle();
    return data;
  }

  if (action === 'create') {
    const email = String(body.email || '').trim().toLowerCase();
    const username = String(body.username || '').trim().toLowerCase();
    const full_name = String(body.full_name || '').trim().slice(0, 80);
    if (!USERNAME.test(username)) return fail('اسم المستخدم لازم ٣–٣٠ حرف إنجليزي صغير أو رقم أو _ .');
    if (!EMAIL.test(email)) return fail('الإيميل غير صحيح');
    if (!strongPw(body.password)) return fail('كلمة السر المؤقتة لازم ٨ أحرف على الأقل');
    if (await usernameTaken(username)) return fail('اسم المستخدم محجوز');
    const { data, error } = await admin.auth.admin.createUser({
      email, password: body.password, email_confirm: true,
      app_metadata: { created_by_server: true, role: 'employee', username, full_name, must_change_password: true },
    });
    if (error) return fail(/already|registered|exists/i.test(error.message) ? 'الإيميل مسجّل من قبل' : error.message);
    await admin.rpc('snapshot_temp_password', { p_user: data.user.id });
    await audit(actor, 'insert', data.user.id, `إضافة موظف: ${username}`);
    return json({ ok: true, id: data.user.id });
  }

  if (action === 'set_active') {
    const t = await loadTarget();
    if (!t) return fail('الموظف غير موجود', 404);
    if (t.role === 'admin') return fail('ما تقدر تعطّل حساب المدير');
    const active = !!body.active;
    const { error } = await admin.auth.admin.updateUserById(target, { ban_duration: active ? 'none' : '876000h' });
    if (error) return fail(error.message);
    await admin.from('profiles').update({ active }).eq('id', target);
    await audit(actor, 'update', target, `${active ? 'تفعيل' : 'تعطيل'} حساب: ${t.username}`);
    return json({ ok: true });
  }

  if (action === 'reset_password') {
    const t = await loadTarget();
    if (!t) return fail('الموظف غير موجود', 404);
    if (t.role === 'admin') return fail('غيّر كلمة سر المدير من ملفك الشخصي');
    if (!strongPw(body.password)) return fail('كلمة السر المؤقتة لازم ٨ أحرف على الأقل');
    const { error } = await admin.auth.admin.updateUserById(target, { password: body.password });
    if (error) return fail(error.message);
    await admin.from('profiles').update({ must_change_password: true }).eq('id', target);
    await admin.rpc('snapshot_temp_password', { p_user: target });
    await audit(actor, 'update', target, `إعادة تعيين كلمة السر: ${t.username}`);
    return json({ ok: true });
  }

  if (action === 'reset_2fa') {
    const t = await loadTarget();
    if (!t) return fail('الموظف غير موجود', 404);
    if (t.role === 'admin') return fail('ما تقدر تعيد تعيين المصادقة الثنائية للمدير من هنا');
    const { data: f, error } = await admin.auth.admin.mfa.listFactors({ userId: target });
    if (error) return fail(error.message);
    for (const factor of f?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ id: factor.id, userId: target });
    await audit(actor, 'update', target, `إعادة تعيين المصادقة الثنائية: ${t.username}`);
    return json({ ok: true });
  }

  return fail('عملية غير معروفة');
});
