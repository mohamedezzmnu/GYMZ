// src/components/SecureVideo.jsx
// فيديوهات التمارين متخزنة في bucket خاص على Supabase (exercise-videos).
// الرابط بيتجاب برابط مؤقت (signed URL) للمشتركين بس، والـRLS بيرفض أي حد غيرهم.
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';

const BUCKET = 'exercise-videos';
const URL_TTL = 60 * 60; // ساعة
let nameMapPromise = null;
const urlCache = new Map();

// الملفات في الـbucket اسمها "رقم-اسم.mp4"، فبنبني خريطة من الاسم الأصلي للاسم المخزّن.
function loadNameMap() {
  if (!nameMapPromise) {
    nameMapPromise = supabase.storage
      .from(BUCKET)
      .list('', { limit: 200 })
      .then(({ data, error }) => {
        if (error || !data) { nameMapPromise = null; return {}; }
        const map = {};
        data.forEach((f) => { map[f.name.replace(/^\d+-/, '')] = f.name; });
        return map;
      })
      .catch(() => { nameMapPromise = null; return {}; });
  }
  return nameMapPromise;
}

async function getSignedUrl(src) {
  const base = String(src || '').split('/').pop();
  if (!base) return null;
  const hit = urlCache.get(base);
  if (hit && hit.exp > Date.now()) return hit.url;
  const map = await loadNameMap();
  const stored = map[base];
  if (!stored) return null;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(stored, URL_TTL);
  if (error || !data?.signedUrl) return null;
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
    getSignedUrl(src).then((u) => { if (alive) setUrl(u); });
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
