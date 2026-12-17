// قراءة صف الاشتراك من جدول بريميوم.
// الاشتراك بيتمرّب بمعرّف المستخدم (user_id) وبس. الإيميل مش دليل هوية:
// تأكيد الإيميل مقفول، فأي حد يقدر يسجّل بإيميل مش بتاعه ويلاقي اشتراك حد تاني شغال باسمه.
// الحالة الوحيدة اللي بنرجع فيها للإيميل: قاعدة بيانات قديمة لسه مفيهاش عمود user_id.
//
// state.supportsUserId: null = لسه مش عارفين، false = العمود مش موجود (منوقفش نكرر الطلب).

export async function readPremiumRow(client, table, { uid, mail, nowIso, state }) {
  if (uid && state.supportsUserId !== false) {
    const byId = await client
      .from(table)
      .select('id')
      .eq('user_id', uid)
      .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
      .limit(1);

    if (!byId.error) return byId; // العمود موجود: مفيش رجوع للإيميل خالص

    // العمود مش موجود في القاعدة — منكملش نطلب بيه تاني
    state.supportsUserId = false;
  }

  // توافق مؤقت مع قاعدة بيانات قديمة (من غير عمود user_id) — بيتشال بعد الـbackfill
  if (state.supportsUserId !== false || !mail) return { data: [], error: null };

  const res = await client
    .from(table)
    .select('id')
    .eq('email', mail)
    .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
    .limit(1);

  // لو شرط expires_at عمل مشكلة في الصفوف القديمة، بنقرأ بالإيميل لوحده
  if (res.error) {
    return client.from(table).select('id').eq('email', mail).limit(1);
  }
  return res;
}

export function isPremiumFrom(rows) {
  return rows.some((r) => !!(r && r.data && r.data.length));
}
