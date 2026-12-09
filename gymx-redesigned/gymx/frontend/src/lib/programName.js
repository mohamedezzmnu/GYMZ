// عرض فقط: اسم "كامل الجسم" بيظهر "جسم كامل". القيم المحفوظة ومفاتيح البحث بتفضل زي ما هي.
export const displayProgramName = (s) =>
  typeof s === 'string' ? s.replace(/كامل الجسم/g, 'جسم كامل') : s;
