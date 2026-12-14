# مركز الحكمة لطب وجراحة الفم والأسنان

موقع المركز: صفحة واحدة، عربي RTL، موبايل-فيرست، بنسختين لونيتين (فاتحة/غامقة) وبزرار تبديل
في أعلى الصفحة، ومن غير أي طلب خارجي — كل الخطوط والأيقونات محلية.

## تعديل بيانات المركز

كل حاجة بتتغير من كائن `CLINIC` جوه `index.html` (آخر الصفحة):

```js
var CLINIC = {
  phoneE164: "",   // مثال: +201000000000
  whatsapp: "",    // نفس الرقم بدون + وبدون أصفار: 201000000000
  mapUrl: ""       // رابط المكان على خرائط جوجل
};
```

لما تتكتب القيم، أزرار «اتصل» و«واتساب» والخريطة ونموذج «اسأل الدكتور» كلهم بيشتغلوا
لوحدهم، ورقم التليفون الظاهر في المواعيد والفوتر بيتحدث تلقائيًا.

## الأماكن الفاضية (placeholders) لحد ما تتبعت البيانات الحقيقية

- (مفيش — الحالات اتنشرت بموافقة الطبيب: «التركيبات المتحركة — طاقم الأسنان» و«علاج الجذور بالتقنيات الحديثة»): بلوكات «قبل/بعد» توضيحية + وصف كل حالة

المضبوط بالفعل:
- الهاتف/الواتساب: ٠١٠٦٦٤١٥٠٠٥ (`+201066415005` و`201066415005` في `CLINIC`)
- العنوان: أولاد صقر — أعلى التوحيد والنور، الشرقية
- زر الخريطة بيفتح موقع العيادة بالظبط على جوجل مابس: https://maps.app.goo.gl/qF8iTSE8W5SpFA5Q9
- المواعيد: كل يوم ١٢:٠٠ ظهرًا — ٨:٠٠ مساءً، والجمعة مغلق (ومضبوطة في JSON-LD في `openingHours`)
- شهادات الطبيب: جامعة القاهرة — قصر العيني، ٢٠٠١؛ دبلوم جراحات الفم والأسنان — جامعة قناة السويس، ٢٠١٠؛ خبرة ٢٥ سنة في مجالات طب الأسنان

## البنية

```
index.html                 الصفحة كلها (CSS و JS مضمّنين)
assets/fonts/              IBM Plex Sans Arabic (woff2 محلي + fonts.css)
assets/icon.svg            أيقونة الموقع
assets/icon-192.png         أيقونة PWA
assets/icon-512.png         أيقونة PWA
assets/apple-touch-icon.png
assets/og.png              صورة المشاركة 1200×630
assets/cases/              صور الحالات (WebP + JPEG) — قبل/بعد
manifest.webmanifest
robots.txt
```

مفيش أي إحصائيات أو تقييمات أو أرقام مخترعة، ومفيش صور لأشخاص.

## النشر

- GitHub: `drsayedsoud/hikma-clinic` (فرع `main`)
- Vercel: مشروع `hikma-clinic` مربوط بالمستودع، وكل push على `main` بينشر نسخة إنتاج تلقائيًا.
- الرابط الحالي: https://hikma-clinic.vercel.app

## Photo credits / licences

- Cover photo: "Blue and White Dental Chair" by Pavel Danilyuk, Pexels photo 6809634
  https://www.pexels.com/photo/blue-and-white-dental-chair-6809634/
  Pexels licence: free for commercial use, no attribution required, modification allowed.
  https://www.pexels.com/license/
  Cropped and resized only (cover-phone 820x1344, cover-wide 1600x756).

## Likes, comments and analytics

Everything lives in `/api` and needs one Upstash Redis database (Vercel marketplace, "Upstash" -> Redis).
The code reads `KV_REST_API_URL` + `KV_REST_API_TOKEN`, or `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`.

- While those variables are missing the site hides the whole block: `/api/social` answers `{configured:false}` and nothing is written. No error, no empty buttons.
- After the database is connected, **redeploy** so the variables exist in the build. The like/dislike buttons and the comment box then appear under all 8 cases, and the console starts working.
- Console: `/admin-19574adf/` (unlisted, `noindex`). First visit sets the passcode; after that it lists comments waiting for approval, with approve/reject, plus visitors, page views, average time and section views. 8 wrong passcodes lock it for 15 minutes.
- A comment is stored in `hk:pend` and only moves to `hk:ok:<case>` after approval. Likes are hashes `hk:like:<case>` / `hk:dis:<case>` keyed by a browser id.
- Analytics keys are per day (`hk:pv:`, `hk:uniq:`, `hk:sess:`, `hk:dwell:`, `hk:sec:`) with a 90 day TTL.
- Local check without a database: `node /downloads/qa/devserver.js` serves the site with an in-memory stand-in, and `node /downloads/qa/test-social.js` walks like -> comment -> approve -> reload.
