// src/components/SecureVideo.jsx
// فيديوهات التمارين متخزنة في bucket خاص على Supabase (exercise-videos).
// الرابط بيتجاب برابط مؤقت (signed URL) للمشتركين بس، والـRLS بيرفض أي حد غيرهم.
//
// كل صف في المكتبة معاه videoKey = اسم الملف المخزّن بالظبط (مثلاً "04-chest-dip.mp4").
// مفيش list() خالص: بنطلب رابط موقّع للمفتاح ده على طول، ولو مفيش مفتاح (ملف لسه
// ما اترفعش) بنشغّل المسار العام القديم كخطة بديلة.
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

const BUCKET = 'exercise-videos';
const URL_TTL = 60 * 60; // ساعة
const urlCache = new Map(); // videoKey → { url, exp }

// أي تغيير في الحساب (دخول/خروج) يمسح الكاش عشان رابط موقّع ما يفضلش شغال بعد الخروج
if (typeof window !== 'undefined') {
  supabase.auth.onAuthStateChange(() => {
    urlCache.clear();
  });
}

async function createUrl(videoKey) {
  const hit = urlCache.get(videoKey);
  if (hit && hit.exp > Date.now()) return hit.url;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(videoKey, URL_TTL);
  if (error || !data?.signedUrl) return null;
  urlCache.set(videoKey, { url: data.signedUrl, exp: Date.now() + (URL_TTL - 300) * 1000 });
  return data.signedUrl;
}

// يسخّن الرابط الموقّع قبل الضغط (hover/touch) عشان الفيديو يفتح على طول.
export function warmExerciseVideo(videoKey) {
  if (videoKey) createUrl(videoKey).catch(() => {});
}

export default function SecureVideo({ src, videoKey, poster, style, ...rest }) {
  const [url, setUrl] = useState(null);
  const retried = useRef(false);

  const load = useCallback(async (force) => {
    if (!videoKey) return src || null;
    if (force) urlCache.delete(videoKey);
    const signed = await createUrl(videoKey);
    return signed || src || null;
  }, [videoKey, src]);

  useEffect(() => {
    let alive = true;
    retried.current = false;
    setUrl(null);
    load(false).then((u) => { if (alive) setUrl(u); });
    return () => { alive = false; };
  }, [load]);

  // لو الرابط فشل وقت التشغيل (انتهت صلاحيته مثلاً) نطلب واحد جديد مرة واحدة
  const onError = async () => {
    if (retried.current || !videoKey) return;
    retried.current = true;
    const fresh = await load(true);
    if (fresh) setUrl(fresh);
  };

  // لحد ما الرابط يجهز، ورّي الـ poster مكان الفيديو بدل بوكس أسود فاضي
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
  return <video src={url} poster={poster} onError={onError} style={style} {...rest} />;
}
