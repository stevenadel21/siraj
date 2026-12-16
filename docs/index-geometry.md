# الإنجيل index — measured off image-cd7b0ac7.jpg (876 wide; ×390/876 = 0.4452)

| element | image px | CSS @390 |
|---|---|---|
| hero band (photo, baked title + search pill + home button) | y 0..444 | h 198 |
| search pill | x 520..830, y 110..225 | x 232..369, y 49..100 (h 51, r 26) |
| home button | x 770..835, y 28..92 | 29×29 rounded |
| «الإنجيل» title | y 268..332 | font ~34 |
| subtitle «كل العهد · في كتاب واحد» | y 366..398 | font ~15 |
| two-sided toggle | x 40..835, y 458..552 | h 42, r 21; right half (العهد الجديد) gold-filled, left outlined |
| first row top | y 608 | 270 |
| row box | x 40..835, h 132 | w 354, h 59, r 26 |
| row gap | 22 | 10 |
| row art | x 620..835, full height | w 96, right edge |
| row title | glyph h ~30 | font ~18 |
| row subtitle «(4 إصحاحات)» | glyph h ~20 | font ~12 |
| chevron ‹ | x 60..110 | 25 wide, gold |

## Art plan for the 66 rows (v271)

His index image shows 8 photographic tiles only. Cropped already in `assets/scenes/books/`
(150×150 webp): gospel, acts, epistles, romans, ephesus, philippi, colossae, thess.

Mapping used, so sharing is deliberate and nameable:
- gospel → متى، مرقس، لوقا، يوحنا (4)
- acts → أعمال الرسل (1)
- romans → رومية (1)
- ephesus → أفسس (1)
- philippi → فيليبي (1)
- colossae → كولوسي (1)
- thess → تسالونيكي ١، ٢ (2)
- epistles (scroll) → كورنثوس ١، ٢ · غلاطية · أفسس? لا · فيليبي? لا · كولوسي? لا · تسالونيكي? لا ·
  تيموثاوس ١، ٢ · تيطس · فليمون · العبرانيين · يعقوب · بطرس ١، ٢ · يوحنا ١، ٢، ٣ · يهوذا · الرؤيا (19)

That covers the 27 NT books with 8 tiles. The 39 OT books have no art in his image at all.
Next step is one gold line emblem per OT book drawn in the app's own icon language
(same stroke weight as `js/lib/ui.js`), grouped by what the book actually is:
Law 5 (tablets), History 12 (trumpet / crown / wall), Wisdom 5 (harp / scales / ash),
Major prophets 5 (scroll), Minor prophets 12 (small scroll, one glyph each).
Until those exist the OT rows must not borrow a photo tile; they get the family emblem.
