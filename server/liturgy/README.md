# الليتورجيا: المصادر والخطة

## المصدر الأساسي (متحقق منه)
- الكتاب: *The Divine Liturgies of Saints Basil, Gregory and Cyril* — الثالثة قداسات للقديسين باسيليوس واغريغوريوس وكيرلس.
- إعداد: القس يعقوب ناديان، كنيسة الأنبا بيشوي القبطية الأرثوذكسية.
- الرابط: https://saintbishoy.ca/wp-content/uploads/Rites_Liturgy_Full.pdf (٣٧٤ صفحة، نُزّل في ١٦ ديسمبر ٢٠٢٦).
- النص داخل الكتاب: قبطي + عربي + إنجليزي في أعمدة، وفيه لافتات متكلم واضحة.
- عدّ اللافتات في النص المستخرج: «الكاهن» ٥١٥، «الشعب» ٣٤٩، «الشماس» ١٥٥ (وفي المقابل Priest ٣٣٥، People ٢٦٣، Deacon ١٢٤).
- الثلاثة موجودة فعلًا: الباسيلي من ص ٩، الغريغوري من ص ١٥٢، الكيرلسي من ص ٢٢٧ (من فهرس الكتاب).

## المصدر الثاني (للمقارنة والمراجعة)
موقع الأنبا تكلا، كتاب القداس مقسّم لأقسام صغيرة:
- الباسيلي (٦٩ قسمًا): https://st-takla.org/Lyrics-Spiritual-Songs/Words-of-Coptic-Alhan-Tasbeha-Kodas/Arabic-Coptic-Liturgy-Lyrics/Arab-Copts-Mass-Book-002-index-El-Kodas-El-Basily.html
- الغريغوري: https://st-takla.org/Lyrics-Spiritual-Songs/Words-of-Coptic-Alhan-Tasbeha-Kodas/Arabic-Coptic-Liturgy-Lyrics/Arab-Copts-Mass-Book-003-index-Al-Koddas-Al-Ghreghory.html
- الكيرلسي: https://st-takla.org/Lyrics-Spiritual-Songs/Words-of-Coptic-Alhan-Tasbeha-Kodas/Arabic-Coptic-Liturgy-Lyrics/Arab-Copts-Mass-Book-004-index-ElKodas-El-Kirollosy.html
- ملاحظة: صفحات الأنبا تكلا فيها الشرح الطقسي (الخولاجي) ممزوج بالنص، والمتكلم مذكور داخل الجملة مش كعنوان، فمش صالحة كأساس آلي للتقسيم.

## الملفات هنا
- `source/rites-liturgy-full.txt` — النص المستخرج بـ pdftotext -layout.
- `source/rites-liturgy-full.pdf.gz` — نفس الـ PDF مضغوط، عشان ما ننزّلوش تاني.

## الخطة (المرحلة الأولى)
1. تقسيم النص العربي إلى أقسام بعناوينها، وكل قسم إلى كتل «كاهن / شماس / شعب».
2. مراجعة يدوية لكل قسم مقسّم قبل ما يتحفظ في `data/liturgy/*.json` — مفيش نص من عندنا ومفيش إعادة تركيب.
3. الشاشة: ألوان للمتكلمين، قائمة تنقّل بين الأقسام، ومؤشر «إنت فين».
4. تسجيل اللي ناقص أو مشوّش في تقرير، مش تخمينه.

## المرحلة الثانية (لاحقًا)
مطابقة الصوت بالميكروفون مع موضع في النص — تقرير منفصل عن اللي بيشتغل على الموبايل، وأثر ضوضاء الكنيسة، وهل ينفع أوفلاين.
