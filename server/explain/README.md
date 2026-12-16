# شرح الآية بمفتاح Gemini

الدالة `siraj-explain` بتاخد كتاب/أصحاح/آية + نص الآية، وبترجّع شرح بالعامية المصرية،
وبتحفظه في `verse_explanations` عشان نفس الآية ماتتسألش مرتين.

المفتاح في أسرار الدالة بس: `GEMINI_API_KEY` (واختياري `GEMINI_MODEL`).
مش في الريبو، ولا في التطبيق، ولا في أي رسالة.

## النشر (مرة واحدة، بمفتاح Supabase عند صاحب المشروع)
1. شغّل `server/explain/schema.sql` في SQL Editor.
2. `supabase functions deploy siraj-explain --no-verify-jwt`
3. `supabase secrets set GEMINI_API_KEY=...` (أو من لوحة Supabase → Edge Functions → Secrets)
4. حط عنوان الدالة في `js/lib/explain.js` في `LIVE.url`، وانشر التطبيق.

لحد ما ده يحصل، شاشة «مش فاهم؟» بتشتغل بالشرح المكتوب عندنا والاقتباسات بمصادرها،
وبتقول بصراحة إن الشرح المباشر لسه مش متظبط.
