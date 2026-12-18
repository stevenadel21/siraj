# نشر دالة `siraj-explain`

الطريق اللي بيشتغل حاليًا: لوحة Supabase في المتصفح (من غير CLI ومن غير access token).

## ١) الجداول (مرة واحدة، SQL Editor)

شغّل بالترتيب:

1. `server/explain/schema.sql` — `verse_explanations`
2. `server/explain/schema-chapters.sql` — `chapter_explanations`
3. `server/explain/rate.sql` — `explain_rate` (حد الطلبات لكل IP)
4. `server/explain/feedback.sql` — `explain_feedback` (زرار «الشرح فيه غلط»)

## ٢) الأسرار (Project → Edge Functions → Secrets)

| السر | لازم؟ | الاستخدام |
| --- | --- | --- |
| `GEMINI_API_KEY` | أيوه | مفتاح جوجل الأساسي |
| `GEMINI_API_KEY_2`..`_4` | لا | مفاتيح احتياطية بتتجرب لو الأساسي خلصت حصته |
| `GEMINI_MODEL` | لا | يثبّت موديل معيّن |
| `SIRAJ_ADMIN_KEY` | مستحسن | بيفتح المسارات الإدارية: `warm` و`queue` الكامل و`probe` و`chapterExplain` |

`SUPABASE_URL` و`SUPABASE_SERVICE_ROLE_KEY` بيتحطوا تلقائيًا.

## ٣) الدالة

- من اللوحة: Edge Functions → `siraj-explain` → Code → الصق `server/explain/function.ts` → **Deploy updates**.
- أو بالـCLI لو المالك عايز:
  ```bash
  supabase functions deploy siraj-explain --no-verify-jwt
  ```

## ٤) اللي اتغير في ١٨ ديسمبر ٢٠٢٦

- النص بقى بيتقرا من `data/bible/books/<BOOK>.json` بتاع المشروع، مش من `body.text`.
  أي كتاب مش في قائمة الأسفار، أو أصحاح/آية بره الحدود، بيرجع 400.
- `warm` و`probe` و`chapterExplain` بقوا محتاجين `x-admin-key`.
- `queue` لسه بيقبل من غير مفتاح **بس** بحدود ثابتة (٣٥ ثانية / ١٢ أصحاح) وحد ٦ طلبات في الساعة
  لكل IP — عشان تيك المالك اللي بيمشي كل ربع ساعة ما يوقفش. أول ما التيك يبعت `x-admin-key`،
  اقفل الفرع ده في `function.ts` (خلي `admin` شرط).
- CORS بقى لأصل التطبيق `https://stevenadel21.github.io` بس.
- حد ٢٠ طلب في الساعة لكل IP على مسار الآية الواحدة، وسقف حجم الطلب ٨ كيلوبايت.
- أي خطأ من جوجل بيرجع `unavailable` أو `busy` بس — تفاصيل الموديلات ونص الخطأ بيفضلوا على السيرفر.

## ٥) التحقق

```bash
# آية عادية (المسار العام)
curl -s -X POST "$URL" -H 'content-type: application/json' -H "apikey: $ANON" \
  -d '{"book":"JHN","chapter":3,"verse":16}'

# مسار إداري من غير مفتاح — لازم يرجع 404
curl -s -o /dev/null -w '%{http_code}\n' -X POST "$URL" -H 'content-type: application/json' \
  -d '{"probe":"stats"}'
```
