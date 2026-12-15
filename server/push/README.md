# إشعارات SIRAJ

الإشعار الواحد بيحمل: أيقونة التطبيق، صورة كبيرة من فنه (`assets/notify-card.png`)،
وسطر الآية كنص — كله في نفس الرسالة.

## اللي شغال في التطبيق
- `js/lib/push.js` — بيسمح بالإشعارات، بيشترك، وبيحفظ الاشتراك في `push_subscriptions`.
- `sw.js` — `push` event بيرسم الإشعار بنفس الشكل ده، والضغط عليه بيفتح الإصحاح.
- «الإشعارات» → «آية الصبح» بيفعّل الاشتراك، وتغيير الوقت بيحدّث صف الاشتراك.

## اللي محتاج يتعمل مرة واحدة على السيرفر
1. **SQL**: شغّل `schema.sql` في Supabase → SQL Editor. بيعمل جدول الاشتراكات
   وسياسة الكتابة من التطبيق.
2. **الأسرار**: Supabase → Edge Functions → Secrets:
   - `VAPID_PUBLIC` = `BOxf0fQqzDh0_8tKiZT9Qw_OFy04gk4BDqZ_8lpVxpjpQJW1ZBXiROz8d5HLtpJtoewqR0VHyxS84gj-QHuIXx0`
   - `VAPID_PRIVATE` = المفتاح الخاص (في `.secrets/vapid.json` عند اللي بنى التطبيق، مش في الريبو)
   - `VAPID_SUBJECT` = `mailto:stevvvenadel21@gmail.com`
   - `SIRAJ_PUSH_KEY` = أي كلمة سر طويلة بتختارها
3. **الدالة**: `supabase functions deploy siraj-push --no-verify-jwt` ثم الصق `function.ts`.
4. **الكرون** كل ربع ساعة:
   ```sql
   select cron.schedule('siraj-push', '*/15 * * * *', $$
     select net.http_post(
       url := 'https://eszjrjtitrmkbjjkdntg.supabase.co/functions/v1/siraj-push',
       headers := jsonb_build_object('content-type','application/json','x-siraj-key','<SIRAJ_PUSH_KEY>'),
       body := '{}'::jsonb
     );
   $$);
   ```
   (لازم تفعيل `pg_cron` و`pg_net` من Database → Extensions.)

## اللي بيعمله صاحب التطبيق
يفتح SIRAJ، يروح «الإشعارات»، يفعّل «آية الصبح» ويسمح بالإشعارات. على آيفون لازم
يضيف التطبيق للشاشة الأولى الأول.
