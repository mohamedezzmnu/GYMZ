// src/components/SecureVideo.jsx
// فيديوهات التمارين متخزنة في bucket خاص على Supabase (exercise-videos).
// الرابط بيتجاب برابط مؤقت (signed URL) للمشتركين بس، والـRLS بيرفض أي حد غيرهم.
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

const BUCKET = 'exercise-videos';
const URL_TTL = 60 * 60; // ساعة
let nameMapPromise = null;
let nameMapCache = null; // آخر خريطة أسماء نجحت
const urlCache = new Map();

// الملفات في الـbucket اسمها "رقم-اسم.mp4"، فبنبني خريطة من الاسم الأصلي للاسم المخزّن.
//
// مهم: لازم نتأكد إن جلسة الدخول اتحمّلت الأول. لو طلبنا القائمة قبل كده، سوبابيز
// بترجّع قائمة فاضية للزائر (الباكِت خاص)، ولو خزّنّا الفاضية دي الصفحة تفضل من غير
// فيديو طول الجلسة. عشان كده القائمة الفاضية أو الفاشلة مش بتتخزن، والطلب بيتكرر بعدها.
async function loadNameMap() {
  if (nameMapCache) return nameMapCache;
  if (nameMapPromise) return nameMapPromise;
  nameMapPromise = (async () => {
    try {
      const { data: auth } = await supabase.auth.getSession();
      if (!auth?.session) return {}; // لسه مفيش جلسة — منخزّنش حاجة
      const { data, error } = await supabase.storage
        .from(BUCKET)
        .list('', { limit: 200 });
      if (error || !data || !data.length) return {}; // فاضية = منخزّنش
      const map = {};
      data.forEach((f) => { map[f.name.replace(/^\d+-/, '')] = f.name; });
      nameMapCache = map;
      return map;
    } catch {
      return {};
    } finally {
      nameMapPromise = null;
    }
  })();
  return nameMapPromise;
}

async function getSignedUrl(src, attempt = 0) {
  const base = String(src || '').split('/').pop();
  if (!base) return null;
  const hit = urlCache.get(base);
  if (hit && hit.exp > Date.now()) return hit.url;
  const map = await loadNameMap();
  const stored = map[base];
  if (!stored) {
    // يمكن الجلسة كانت لسه بتتحمّل وقت الطلب: نحاول تاني بعد لحظة (مرتين بالكتير)
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 900));
      return getSignedUrl(src, attempt + 1);
    }
    return null;
  }
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(stored, URL_TTL);
  if (error || !data?.signedUrl) {
    // فشل: نمسح أي حالة قديمة ونحاول تاني
    urlCache.delete(base);
    nameMapCache = null;
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 900));
      return getSignedUrl(src, attempt + 1);
    }
    return null;
  }
  urlCache.set(base, { url: data.signedUrl, exp: Date.now() + (URL_TTL - 300) * 1000 });
  return data.signedUrl;
}

// يسخّن الرابط الموقّع قبل الضغط (hover/touch) عشان الفيديو يفتح على طول.
export function warmExerciseVideo(src) {
  if (src) getSignedUrl(src).catch(() => {});
}

export default function SecureVideo({ src, poster, style, ...rest }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let alive = true;
    setUrl(null);
    // لو التوقيع فشل لأي سبب، منسيبش المكان فاضي: بنرجع للمسار الأصلي (الملفات العامة لسه موجودة)
    getSignedUrl(src).then((u) => { if (alive) setUrl(u || src || null); });
    return () => { alive = false; };
  }, [src]);
  // لحد ما الرابط الموقّع يجهز، ورّي الـ poster (صورة التمرين) مكان الفيديو بدل بوكس أسود فاضي
  if (!url) {
    return (
      <div
        aria-hidden="true"
        style={{
          ...style,
          background: poster ? `url(${poster}) center/cover no-repeat #000` : '#000',
        }}
      />
    );
  }
  return <video src={url} poster={poster} style={style} {...rest} />;
}
