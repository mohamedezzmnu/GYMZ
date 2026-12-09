// ترجمة أخطاء الـauth (Supabase) للعربي.
// Supabase بيرجّع رسايل إنجليزي زي "Invalid login credentials" —
// هنا بنحوّلها لرسايل قصيرة بنفس نبرة باقي رسايل الفورم.

const BY_CODE = {
  invalid_credentials:        ['الإيميل أو الباسورد مش مظبوطين — راجعهم وجرب تاني', 'Wrong email or password'],
  email_not_confirmed:        ['لازم تأكد إيميلك الأول — بص على الرسالة اللي وصلتك', 'Confirm your email first — check your inbox'],
  user_already_exists:        ['الإيميل ده متسجل قبل كده — سجّل دخول بدل ما تعمل حساب جديد', 'That email is already registered — sign in instead'],
  email_exists:               ['الإيميل ده متسجل قبل كده — سجّل دخول بدل ما تعمل حساب جديد', 'That email is already registered — sign in instead'],
  weak_password:              ['الباسورد ضعيف — خليه 8 حروف على الأقل', 'That password is too weak — use at least 8 characters'],
  same_password:              ['الباسورد الجديد لازم يختلف عن القديم', 'The new password must be different'],
  email_address_invalid:      ['الإيميل ده مش صحيح — راجعه وجرب تاني', 'That email address is not valid'],
  validation_failed:          ['البيانات مش مظبوطة — راجعها وجرب تاني', 'Some details are not valid — check them and try again'],
  otp_expired:                ['اللينك ده انتهت صلاحيته — اطلب واحد جديد', 'That link has expired — request a new one'],
  session_not_found:          ['اللينك ده انتهت صلاحيته — اطلب واحد جديد', 'That link has expired — request a new one'],
  flow_state_expired:         ['اللينك ده انتهت صلاحيته — اطلب واحد جديد', 'That link has expired — request a new one'],
  over_request_rate_limit:    ['جرّبت كتير في وقت قصير — استنى دقيقة وجرب تاني', 'Too many tries — wait a minute and try again'],
  over_email_send_rate_limit: ['بعتنالك رسايل كتير — استنى شوية وجرب تاني', 'Too many emails sent — wait a bit and try again'],
  over_sms_send_rate_limit:   ['بعتنالك رسايل كتير — استنى شوية وجرب تاني', 'Too many messages sent — wait a bit and try again'],
  signup_disabled:            ['التسجيل مقفول دلوقتي — جرب تاني بعدين', 'Sign-ups are closed right now — try later'],
  provider_disabled:          ['الدخول بالطريقة دي مش متاح دلوقتي', 'That sign-in method is not available right now'],
};

// للنسخ القديمة اللي بترجع رسالة نصية بس من غير code
const BY_MESSAGE = [
  [/invalid login credentials/i,              'invalid_credentials'],
  [/email not confirmed/i,                    'email_not_confirmed'],
  [/user already registered|already been registered/i, 'user_already_exists'],
  [/password should be at least|weak.?password/i,      'weak_password'],
  [/new password should be different/i,       'same_password'],
  [/unable to validate email|invalid email/i, 'email_address_invalid'],
  [/for security purposes|rate limit|too many requests/i, 'over_request_rate_limit'],
  [/token has expired or is invalid|expired/i, 'otp_expired'],
];

// بنلف خطأ Supabase في Error عادي مع الاحتفاظ بالـcode
export function authError(error) {
  const e = new Error(error?.message || 'auth error');
  e.code = error?.code || '';
  e.status = error?.status;
  return e;
}

export function authErrorText(err, ar = true, fallback = null) {
  const code = err?.code || '';
  const message = err?.message || '';
  let key = BY_CODE[code] ? code : null;
  if (!key) {
    const hit = BY_MESSAGE.find(([re]) => re.test(message));
    if (hit) key = hit[1];
  }
  if (key) return ar ? BY_CODE[key][0] : BY_CODE[key][1];
  if (!ar) return message || 'Something went wrong — try again';
  return fallback || 'حصلت مشكلة — جرب تاني';
}
