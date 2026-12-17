// يتأكد إن كل صف في videoLibrary عنده videoKey موجود فعلاً في باكِت Supabase.
// الاستخدام: SUPABASE_URL=... SUPABASE_SERVICE_KEY=... node scripts/check-video-keys.mjs
// من غير المفتاح بيطبع المفاتيح بس وبيعدّي من غير فحص (مش بيوقف الـbuild).
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/data/videoLibrary.js', import.meta.url), 'utf8');
const keys = [...src.matchAll(/"videoKey":\s*"([^"]+)"/g)].map((m) => m[1]);

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_KEY;
const bucket = process.env.SUPABASE_VIDEO_BUCKET || 'exercise-videos';

if (!keys.length) {
  console.log('[video-keys] مفيش صفوف فيها videoKey');
  process.exit(0);
}
if (!url || !key) {
  console.log(`[video-keys] ${keys.length} مفتاح في المكتبة، والفحص اتخطى (مفيش SUPABASE_URL/SUPABASE_SERVICE_KEY)`);
  process.exit(0);
}

const res = await fetch(`${url}/storage/v1/object/list/${bucket}`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ prefix: '', limit: 1000, offset: 0 }),
});
if (!res.ok) {
  console.log(`[video-keys] تعذّر قراءة الباكِت (${res.status}) — الفحص اتخطى`);
  process.exit(0);
}
const objects = new Set((await res.json()).map((o) => o.name));
const missing = keys.filter((k) => !objects.has(k));
console.log(`[video-keys] ${keys.length} مفتاح في المكتبة، ${objects.size} ملف في الباكِت، ${missing.length} ناقص`);
for (const m of missing) console.log(`  ناقص: ${m}`);
