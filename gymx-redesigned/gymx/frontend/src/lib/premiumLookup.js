// قراءة صف الاشتراك من جدول بريميوم.
// الأولوية لمعرّف المستخدم (الإيميل مش دليل هوية، وتأكيد الإيميل مقفول).
// لكن لو مفيش صف بالمعرّف — أو العمود لسه مش متضاف في القاعدة — بنرجع للإيميل،
// عشان الصفوف القديمة اللي user_id بتاعها فاضي ما تضيّعش اشتراك حد.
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

    if (byId.error) {
      // العمود مش موجود في القاعدة — منكملش نطلب بيه تاني
      state.supportsUserId = false;
    } else if (byId.data && byId.data.length) {
      return byId;
    }
    // مفيش صف بالمعرّف: بنكمل للإيميل تحت
  }

  if (!mail) return { data: [], error: null };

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
