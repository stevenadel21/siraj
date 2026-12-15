# SIRAJ push — جاهز ومقفول

الكود كامل، ومش منشور، والفلاج مقفول في `js/lib/push.js`:

```js
export const PUSH = { enabled: false, endpoint: '', publicKey: '' };
```

لحد ما يتفتح، التطبيق بيشتغل على التذكير المحلي زي ما هو. مفيش أي حاجة في الريبو بتتصل بسيرفر.

## الملفات

- `server/push-worker.js` — Cloudflare Worker: بيستقبل اشتراك الجهاز، وب Cron كل دقيقة بيبعت اللي وقته جه.
- `js/lib/push.js` — ناحية التطبيق: بيشترك، وبيبعت الاشتراك + التذكيرات الجاهزة لسبع أيام.
- `sw.js` — بيتعامل مع حدث `push` ويعرض الإشعار باسم SIRAJ وأيقونته.

## المفاتيح — مش في الريبو، أبدًا

مفيش مفاتيح VAPID في الريبو، ولا ملف gitignored، ولا placeholder. بتتولد وقت النشر وتتحفظ في أسرار الـWorker:

```bash
npx wrangler kv namespace create SUBS          # بيطلع id للـnamespace
npx wrangler secret put VAPID_PRIVATE_KEY      # المفتاح الخاص — سؤال واحد، بيتخزن مشفّر عند Cloudflare
npx wrangler secret put VAPID_PUBLIC_KEY       # المفتاح العام
npx wrangler secret put VAPID_SUBJECT          # mailto: أو رابط
```

المفتاح العام مش سر، فبيتحط في `PUSH.publicKey` جوه `js/lib/push.js` وقت التفعيل. المفتاح الخاص مابيدخلش الريبو ولا رسالة ولا ملف.

توليد الزوج (مرة واحدة، على جهاز المطوّر، والمخرجات بتتنسخ على طول للأسرار):

```bash
node -e "const c=require('crypto');const {publicKey,privateKey}=c.generateKeyPairSync('ec',{namedCurve:'prime256v1'});console.log('PUB',publicKey.export({format:'jwk'}));console.log('PRIV',privateKey.export({format:'jwk'}))"
```

الـWorker بيقرا من الـJWK: `x` و `y` بيتبنوا من المفتاح العام الخام (65 بايت، أولها `0x04`)، و`d` هو المفتاح الخاص.

## التفعيل (لما يوافق)

1. `wrangler deploy server/push-worker.js --name siraj-push --compatibility-date 2026-01-01`
2. `wrangler triggers` — cron كل دقيقة (`* * * * *`).
3. في `js/lib/push.js`: `enabled: true`، `endpoint`، `publicKey`.
4. نشر التطبيق. أول ما يفتح، `bootPush()` بيشترك وبيبعت أول سبع أيام.

## الحدود بصراحة

- الـWorker بيبعت اللي التطبيق جهّزه. لو صاحب التطبيق مافتحش التطبيق سبع أيام، التذكيرات بتخلص — لأن التطبيق هو اللي بيحسب النص والوقت. المزامنة بتحصل كل مرة يفتح فيها التطبيق.
- تذكير القراية بيتبعت زي ما هو متسجّل وقت المزامنة. لو قرا بعدها، التطبيق بيعيد المزامنة أول ما يفتح، فالتذكير الجاي بيتشال. لو مافتحش، ممكن يوصله تذكير وهو خلاص قرا.
- مجاني لحد 100 ألف قراءة و1000 كتابة في اليوم على Cloudflare KV، والـCron على Cloudflare دقيق للدقيقة.
- التسليم نفسه مش مضمون: لو الموبايل مقفول أو في توفير طاقة، النظام ممكن يأجّل الإشعار. مفيش نظام دفع بيضمن غير كده.
