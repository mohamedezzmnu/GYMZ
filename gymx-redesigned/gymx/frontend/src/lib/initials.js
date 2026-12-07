// أول حرفين من الاسم — نفس القاعدة في كل مكان (الهيدر، البروفايل، الداشبورد)
export function getInitials(name = '', fallback = 'GZ') {
  const parts = String(name || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (!parts.length) return fallback;
  const letters = parts.map((w) => w[0]).join('').toUpperCase();
  if (letters.length >= 2) return letters.slice(0, 2);
  const single = parts[0].slice(0, 2).toUpperCase();
  return single.length === 2 ? single : (single || fallback);
}
