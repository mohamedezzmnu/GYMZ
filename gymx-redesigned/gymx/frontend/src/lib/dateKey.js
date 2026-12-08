// مفتاح اليوم المحلي بصيغة YYYY-MM-DD — نفس المفتاح بيتكتب وبيتقرأ بيه
// (toISOString بترجع تاريخ UTC، وده بيغلط بعد نص الليل في القاهرة)
export function localDateKey(date = new Date()) {
  const d = new Date(date);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}
export default localDateKey;
