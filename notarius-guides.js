"use strict";
// Detailed citizen guides for /notarius/<id>: step by step, where each document comes from,
// and the questions people actually ask — every answer tied to the article it rests on.
// Plain Uzbek. Sources as in notarius-data.js, plus (read 2026-12-28):
//   gov.uz / advice.uz 2602, 1898, 1064, 2603, 3117, 2502 (inheritance documents: death proof from
//   FHDY or a QR-coded medical certificate, last residence from the internal affairs bodies or the
//   house register, ownership documents; dependants prove it by a court decision; for a compulsory
//   share "unable to work" = women 55+, men 60+, disability group I or II; the notary pulls most
//   data from state databases electronically); xs.uz, Justice Minister's explanation (a home bought
//   by an oral deal and never registered cannot be inherited until the right is registered).
// Each FAQ: [question, answer, [[law, article], ...]].

const G = {
  merosg: {
    steps: [
      ["Meros qayerda ochilganini aniqlang", "Meros marhumning oxirgi doimiy yashash joyida ochiladi. Shu tumandagi (shahardagi) istalgan davlat yoki xususiy notariusga borasiz. Oxirgi yashash joyi noma’lum bo‘lsa — uy-joy yoki mulkning asosiy qismi turgan joyda."],
      ["Hujjatlarni yig‘ing", "Pastdagi ro‘yxat bo‘yicha. Ko‘p ma’lumotni (o‘lim, tug‘ilish, nikoh, kadastr) notarius davlat bazalaridan o‘zi elektron oladi, lekin qo‘lingizdagi hujjatlarni olib borganingiz ishni tezlashtiradi."],
      ["Notariusga ariza bering", "Merosni qabul qilish va guvohnoma berish haqida yozma ariza yozasiz (VERIUS’da tayyor namunasi bor). Notarius meros ishini ochadi va boshqa merosxo‘rlarni xabardor qiladi."],
      ["6 oy kuting", "Guvohnoma odatda meros ochilganidan 6 oy o‘tgach beriladi — boshqa merosxo‘rlar ham kelib qolishi uchun. Boshqa merosxo‘r yo‘qligi hujjat bilan aniq bo‘lsa, notarius ertaroq ham beradi."],
      ["Guvohnomani oling va boj to‘lang", "Har bir uy yoki mashina uchun BHMning 50 foizi, boshqa mol-mulk uchun 30 foizi. Bank omonati, sug‘urta puli kabi ayrim mulklar uchun — bepul."],
      ["Mulkni o‘z nomingizga o‘tkazing", "Uy-joy — guvohnoma asosida davlat ro‘yxatidan o‘tkaziladi; mashina — YHXXda qayta ro‘yxatga olinadi; bankdagi pul — guvohnoma bilan bankdan olinadi."]],
    docs: [
      ["Merosxo‘rning pasporti yoki ID-kartasi", "O‘zingizda. 16 yoshgacha bolaga — tug‘ilganlik guvohnomasi va ota-onasi keladi."],
      ["Marhumning o‘lim haqidagi guvohnomasi", "FHDY (ZAGS) organidan; o‘rniga FHDY dalolatnomasidan ko‘chirma yoki tibbiyot muassasasining QR-kodli ma’lumotnomasi ham bo‘ladi."],
      ["Oxirgi doimiy yashash joyi haqida ma’lumot", "Ichki ishlar organining ma’lumotnomasi yoki uy daftaridan ko‘chirma (o‘lim dalolatnomasidan ko‘chirma ham o‘rnini bosadi)."],
      ["Qarindoshlikni tasdiqlovchi hujjatlar", "Farzand — o‘z tug‘ilganlik guvohnomangiz; turmush o‘rtog‘i — nikoh guvohnomasi; ota-ona — marhumning tug‘ilganlik guvohnomasi; aka-uka, opa-singil — ikkalangizning tug‘ilganlik guvohnomalari (umumiy ota yoki ona ko‘rinishi uchun). Familiya o‘zgargan bo‘lsa — nikoh guvohnomasi."],
      ["Meros mol-mulkka egalik hujjatlari", "Uy — kadastr hujjati yoki ko‘chmas mulk reyestridan ko‘chirma; mashina — texpasport; bank — omonat daftarchasi yoki hisob ma’lumoti; ulush — ta’sis hujjatlari."],
      ["Vasiyatnoma (bo‘lsa)", "Notarius vasiyatnomalar bazasini o‘zi ham tekshiradi."],
      ["Qaramog‘ida bo‘lgan bo‘lsangiz — sud qarori", "Marhumning qaramog‘ida bo‘lganlik fakti faqat sud hujjati bilan tasdiqlanadi."],
      ["Majburiy ulush so‘rasangiz — mehnatga layoqatsizlik hujjati", "Nogironlik guvohnomasi (I yoki II guruh) yoki yosh (ayollar 55, erkaklar 60 yoshdan)."],
      ["Vakil orqali bo‘lsa — notarial ishonchnoma", "Chet elda bo‘lsangiz, ishonchnomani O‘zbekiston konsulligida tasdiqlatasiz."]],
    faq: [
      ["Merosni 6 oy ichida rasmiylashtirmasam, huquqimni yo‘qotamanmi?", "Qonun bo‘yicha merosxo‘r merosga u ochilgan kundan ega bo‘ladi va guvohnoma so‘rashning oxirgi muddati yozilmagan. 6 oy — guvohnoma beriladigan eng erta muddat. Lekin kechiktirmang: boshqa merosxo‘rlar mulkni bo‘lib olgan yoki sotgan bo‘lsa, huquqingizni sud orqali tiklashga to‘g‘ri keladi.", [["fuqarolik", "1145"], ["fuqarolik", "1146"]]],
      ["Vasiyatnoma yo‘q. Kim meros oladi?", "Avval 1-navbat: farzandlar (asrab olinganlar ham), turmush o‘rtog‘i va ota-ona — teng ulushda. Ular bo‘lmasa — 2-navbat: aka-uka, opa-singillar, bobo va buvilar. Keyin amaki, tog‘a, amma, xola va boshqalar. Oldingi navbat bo‘lsa, keyingisi meros olmaydi.", [["fuqarolik", "1135"], ["fuqarolik", "1136"], ["fuqarolik", "1137"]]],
      ["Er yoki xotin vafot etdi. Uyning hammasi meros bo‘ladimi?", "Yo‘q. Nikohda birga orttirilgan mulkning yarmi avval tirik turmush o‘rtog‘iga ajratiladi (unga alohida guvohnoma beriladi). Meros faqat ikkinchi yarmidan ochiladi, va turmush o‘rtog‘i shu yarmidan ham boshqa merosxo‘rlar qatori ulush oladi.", [["fuqarolik", "1143"], ["fuqarolik", "1114"], ["notariat", "62"]]],
      ["Otam bobomdan oldin vafot etgan. Bobomning merosidan menga ulush tegadimi?", "Ha. Merosxo‘r meros ochilgunga qadar vafot etgan bo‘lsa, uning ulushi o‘z bolalariga teng bo‘linib o‘tadi — buni taqdim qilish huquqi deyiladi. Notariusga otangizning o‘lim guvohnomasini ham olib borasiz.", [["fuqarolik", "1140"]]],
      ["Otam meros ochilgandan keyin, rasmiylashtirmasdan vafot etdi. Uning ulushi-chi?", "Bu meros transmissiyasi: otangizga tegishi kerak bo‘lgan merosni qabul qilish huquqi uning merosxo‘rlariga — sizlarga o‘tadi.", [["fuqarolik", "1140-1"]]],
      ["Vasiyatnomada men yo‘qman, lekin yosh bolaman yoki nogironman. Menga hech narsa tegmaydimi?", "Tegadi. Voyaga yetmagan yoki mehnatga layoqatsiz bolalar, layoqatsiz turmush o‘rtog‘i va ota-ona vasiyatnomadan qat’i nazar qonun bo‘yicha tegadigan ulushning kamida yarmini oladi — majburiy ulush. Mehnatga layoqatsiz: ayollar 55, erkaklar 60 yoshdan, I yoki II guruh nogironlar.", [["fuqarolik", "1142"]]],
      ["Uy bobomning nomida, lekin kadastrdan o‘tmagan (og‘zaki sotib olingan). Meros qila olamizmi?", "Uy merosga kiradi, lekin notarius guvohnoma berishi uchun avval marhumning uyga huquqi davlat ro‘yxatidan o‘tkazilishi kerak. Hujjat bo‘lmasa, huquqni sud orqali tan oldirishga to‘g‘ri keladi — bu holatda advokat bilan maslahatlashing.", [["fuqarolik", "1113"]]],
      ["Marhumning qarzlari bor edi. Ularni men to‘laymanmi?", "Merosni qabul qilgan har bir merosxo‘r qarzlar uchun faqat o‘ziga tekkan mol-mulk qiymati doirasida javob beradi. O‘z cho‘ntagingizdan ortiqcha to‘lamaysiz.", [["fuqarolik", "1156"]]],
      ["Merosxo‘rlar kelisha olmayapmiz. Uyni qanday bo‘lamiz?", "Merosni qabul qilgan har bir merosxo‘r bo‘lishni talab qilishi mumkin. Kelishsangiz — notariusda kelishuv bilan; kelisha olmasangiz — sud orqali. Oldin “Kelishuv xonasi”da kelishib ko‘rishingiz mumkin.", [["fuqarolik", "1150"]]],
      ["Merosxo‘rlardan biri voyaga yetmagan. Nima o‘zgaradi?", "Uning nomidan ota-onasi yoki vasiysi harakat qiladi. Notarius guvohnoma berilgani haqida vasiylik organiga xabar beradi; keyin bolaning ulushini sotish uchun vasiylik organi ruxsati kerak bo‘ladi.", [["notariat", "59"]]],
      ["Men chet eldaman. Merosni qanday rasmiylashtiraman?", "O‘zbekiston konsulligida yaqiningiz nomiga ishonchnoma tasdiqlatasiz — u siz uchun notariusga ariza beradi va guvohnomani oladi. Merosdan voz kechish uchun ishonchnomada bu vakolat alohida yozilishi kerak.", [["notariat", "28"], ["fuqarolik", "1147"]]],
      ["Kim meros ololmaydi?", "Marhumni yoki boshqa merosxo‘rni qasddan o‘ldirgan yoki hayotiga suiqasd qilgan, marhumning oxirgi irodasiga qasddan to‘sqinlik qilgan shaxslar, shuningdek bolasiga nisbatan ota-onalik huquqidan mahrum qilingan ota-ona o‘sha bolaning merosidan.", [["fuqarolik", "1119"]]],
      ["Bankdagi omonat va sug‘urta puli uchun ham boj to‘laymanmi?", "Yo‘q, Davlat boji to‘g‘risidagi qonunga ko‘ra bank omonatlari, sug‘urta to‘lovlari va boshqa ayrim mulklarga meros guvohnomasi bepul beriladi.", []]] },

  vozkech: {
    steps: [["O‘ylab ko‘ring", "Voz kechishni keyin qaytarib olib bo‘lmaydi. Meros bilan qarz ham o‘tadi, lekin faqat meros qiymati doirasida — shuning uchun qarz qo‘rquvi bilan shoshilmang."], ["Kim foydasiga ekanini hal qiling", "Boshqa merosxo‘r foydasiga voz kechsangiz, ulushingiz unga o‘tadi; ko‘rsatmasangiz — boshqa merosxo‘rlar o‘rtasida teng bo‘linadi."], ["Meros ochilgan joydagi notariusga ariza bering", "Arizani notarius oldida imzolaysiz. Vakil orqali — faqat ishonchnomada voz kechish vakolati alohida yozilgan bo‘lsa."]],
    docs: [["Pasport", "O‘zingizda"], ["O‘lim guvohnomasi va qarindoshlik hujjati", "FHDY organidan"], ["Vakil uchun ishonchnoma", "Voz kechish vakolati alohida yozilgan bo‘lsin"]],
    faq: [
      ["Uyning faqat bir qismidan voz kechsam bo‘ladimi?", "Yo‘q. Qisman, izoh bilan yoki shart qo‘yib voz kechish mumkin emas — yoki butun ulushingizdan, yoki hech narsadan.", [["fuqarolik", "1148"]]],
      ["Voz kechgandan keyin fikrimni o‘zgartirsam-chi?", "Voz kechishni bekor qilib yoki qaytarib olib bo‘lmaydi. Shuning uchun imzolashdan oldin yaxshilab o‘ylang.", [["fuqarolik", "1147"]]],
      ["Ukam foydasiga voz kechsam bo‘ladimi?", "Ha, agar u ham vasiyatnoma yoki qonun bo‘yicha merosxo‘r bo‘lsa. Merosxo‘r bo‘lmagan begona odam foydasiga voz kechib bo‘lmaydi.", [["fuqarolik", "1148"]]]] },

  vasiyat: {
    steps: [["Kimga nima qoldirishni yozib chiqing", "Mulkni aniq ko‘rsating (manzil, avtomobil raqami) yoki “butun mol-mulkim” deb yozing. Merosxo‘r qarindosh bo‘lishi shart emas."], ["Notariusga shaxsan boring", "Vasiyatnomani vakil orqali tuzib bo‘lmaydi. Notarius matnni sizdan yozib oladi, siz o‘qib imzolaysiz. Kasal bo‘lsangiz, notariusni uyga yoki kasalxonaga chaqirish mumkin."], ["Bojni to‘lang", "BHMning 5 foizi — juda arzon."], ["Nusxasini saqlang", "Mazmun meros ochilguncha sir saqlanadi — notarius hech kimga aytmaydi."]],
    docs: [["Pasport", "O‘zingizda — boshqa hujjat shart emas"], ["Mulk hujjatlari (ixtiyoriy)", "Mulkni aniq yozish uchun foydali"]],
    faq: [
      ["Vasiyatnomani keyin o‘zgartirsam bo‘ladimi?", "Ha, istalgan vaqtda: yangi vasiyatnoma tuzasiz, u eskisini yoki unga zid qismini bekor qiladi. Sabab aytishingiz shart emas.", [["fuqarolik", "1127"]]],
      ["Farzandlarimdan birini merosdan mahrum qila olamanmi?", "Ha, lekin voyaga yetmagan yoki mehnatga layoqatsiz bolalaringiz, layoqatsiz turmush o‘rtog‘ingiz va ota-onangiz baribir majburiy ulush oladi — qonuniy ulushining kamida yarmi.", [["fuqarolik", "1142"]]],
      ["Faqat uyni vasiyat qildim. Qolgan mulk-chi?", "Vasiyat qilinmagan mol-mulk qonun bo‘yicha merosxo‘rlar o‘rtasida navbat tartibida bo‘linadi.", [["fuqarolik", "1123"]]],
      ["Kasalxonada yotibman, notariusga bora olmayman.", "Kasalxona bosh shifokori yoki navbatchi shifokor tasdiqlagan vasiyatnoma notarial vasiyatnomaga tenglashtiriladi. Yoki notariusni kasalxonaga chaqirasiz (boj 2 baravar).", [["fuqarolik", "1126"], ["notariat", "30"]]],
      ["Vasiyatnomaga shart qo‘ysam bo‘ladimi (masalan, “o‘qishni bitirsa”)?", "Qonuniy shart qo‘yish mumkin; qonunga xilof shartlar haqiqiy bo‘lmaydi, merosxo‘r sog‘lig‘i tufayli bajara olmaydigan shartni esa sud bekor qilishi mumkin.", [["fuqarolik", "1121"]]],
      ["Vasiyatimni kim bajaradi?", "Vasiyatnomada merosxo‘r bo‘lmagan bir odamni ijrochi qilib tayinlashingiz mumkin — uning roziligi vasiyatnomada yoki unga ilova qilingan arizada bo‘ladi.", [["fuqarolik", "1131"]]]] },

  ulush: {
    steps: [["Notariusga ariza bering", "Meros ochilgan joydagi notariusga, odatda meros ishi bilan birga."], ["Mulk nikohda olinganini ko‘rsating", "Nikoh guvohnomasi va mulk sotib olingan sana ko‘rinadigan hujjat."], ["Guvohnomani oling", "Bu yarmi sizniki — merosga kirmaydi, undan boj meros kabi olinmaydi (BHMning 50 foizi)."]],
    docs: [["Pasport va nikoh guvohnomasi", "O‘zingizda / FHDY"], ["O‘lim guvohnomasi", "FHDY"], ["Mulk hujjatlari", "Kadastr, texpasport — sotib olingan sana bilan"]],
    faq: [
      ["Uy erimning nomida edi. Yarmi baribir menikimi?", "Ha, agar uy nikoh davomida umumiy pulga olingan bo‘lsa, kimning nomida rasmiylashtirilganidan qat’i nazar u umumiy mulk. Nikohdan oldin olingan, hadya yoki meros qilib olingan mulk esa erining shaxsiy mulki bo‘ladi.", [["fuqarolik", "1143"], ["oila", "24"]]]] },

  uy: {
    steps: [["Hujjatlarni tekshiring", "Sotuvchining kadastr hujjati, uyda kim ro‘yxatda turgani, garov yoki taqiq bor-yo‘qligi. Uy er-xotinning umumiy mulki bo‘lsa — ikkinchi turmush o‘rtog‘ining notarial roziligi kerak."], ["Zakalat (oldindan to‘lov) haqida kelishing", "Katta summani naqd berishdan oldin yozma kelishuv qiling."], ["Notariusga birga boring", "Istalgan davlat yoki xususiy notariusga. Notarius taqiq, xatlov, kommunal qarzlarni o‘zi elektron tekshiradi."], ["Pulni xavfsiz to‘lang", "Eskrou hisob yoki bank orqali — pul sotuvchiga faqat bitim ro‘yxatdan o‘tgach tushadi."], ["Davlat ro‘yxatidan o‘tkazish", "Notarius ma’lumotni elektron yuboradi. Mulk huquqi ro‘yxatdan o‘tgan paytdan xaridorga o‘tadi."]],
    docs: [["Ikki tomonning pasporti", "O‘zingizda"], ["Kadastr hujjati (mulk huquqi)", "Sotuvchida; ko‘chirmani ko‘chmas mulk kadastri xizmatidan yoki my.gov.uz orqali"], ["Turmush o‘rtog‘ining notarial roziligi", "Istalgan notariusda oldindan tasdiqlatiladi"], ["Vasiylik organi ruxsati (voyaga yetmagan mulkdor yoki ro‘yxatda bo‘lsa)", "Tuman hokimligi huzuridagi vasiylik va homiylik organi"], ["Qarindoshlik hujjati (chegirma uchun)", "Tug‘ilganlik/nikoh guvohnomalari"]],
    faq: [
      ["Erim roziligimsiz uyni sotib yubora oladimi?", "Agar uy umumiy mulk bo‘lsa va uning nomida bo‘lsa ham — yo‘q. Ko‘chmas mulkni sotish uchun ikkinchi turmush o‘rtog‘ining notarial tasdiqlangan roziligi talab qilinadi. Roziligingiz olinmagan bo‘lsa, bitim haqida bilgan kundan boshlab 1 yil ichida uni sud orqali haqiqiy emas deb topishni talab qilishingiz mumkin — kechiktirmang.", [["oila", "24"]]],
      ["Uyni notariussiz, oddiy tilxat bilan sotib olsam bo‘ladimi?", "Yo‘q. Uy-joy oldi-sotdi shartnomasi notarial tasdiqlanishi va ro‘yxatdan o‘tkazilishi shart. Tilxat bilan olingan uy sizning nomingizga o‘tmaydi — keyin meros ham qilib bo‘lmaydi.", [["fuqarolik", "488"], ["fuqarolik", "366"]]],
      ["Men chet eldaman. Toshkentdagi uyimni qanday sotaman?", "Konsullik O‘zbekistondagi uyni sotish shartnomasini tasdiqlay olmaydi. Konsullikda yaqiningiz nomiga uyni sotish huquqi bilan ishonchnoma tasdiqlatasiz, u bu yerda notariusda bitim tuzadi.", [["notariat", "28"], ["notariat", "47"]]],
      ["Uy garovda yoki taqiq ostida. Sotish mumkinmi?", "Taqiq bo‘lsa, notarius bitimni faqat kreditor va xaridor qarzni xaridor hisobiga o‘tkazishga rozi bo‘lsagina tasdiqlaydi.", [["notariat", "44"]]],
      ["Qarindoshimga hadya qilsam, arzonroq bo‘ladimi?", "Ha: yaqin qarindoshlarga (er-xotin, ota-ona, farzandlar, nevaralar, aka-uka, opa-singil) o‘tkazishda davlat boji yarmi olinadi. Ko‘chmas mulk hadyasi ham notarial tasdiqlanadi va ro‘yxatdan o‘tkaziladi.", [["fuqarolik", "504"]]]] },

  avto: {
    steps: [["Mashinani tekshiring", "Davlat xizmatlari orqali taqiq, garov, jarimalarni tekshiring; raqamlar hujjatga mosligini YHXX ko‘radi, texnik holatni esa alohida diagnostika."], ["Notariusga birga boring", "Ikkalangiz pasport bilan; mashina garovda bo‘lsa — bank roziligi; nikohda olingan bo‘lsa — turmush o‘rtog‘ining roziligi."], ["Pulni xavfsiz to‘lang", "Eskrou hisob orqali to‘lash mumkin."], ["10 kun ichida YHXXda ro‘yxatdan o‘tkazing", "Notarial tasdiq ro‘yxatni o‘zi o‘zgartirmaydi."]],
    docs: [["Ikki tomonning pasporti", "O‘zingizda"], ["Texpasport", "Sotuvchida"], ["Turmush o‘rtog‘ining notarial roziligi", "Mashina nikohda umumiy pulga olingan bo‘lsa"], ["Garovga oluvchining roziligi", "Kredit bilan olingan mashina uchun — bankdan"], ["Meros bo‘yicha o‘tgan bo‘lsa — meros guvohnomasi", "Notariusdan"]],
    faq: [
      ["Ishonchnoma bilan mashina sotib olsam bo‘ladimi?", "Ishonchnoma oldi-sotdining o‘rnini bosmaydi: mashina sizning mulkingiz bo‘lmaydi, ishonchnoma beruvchi vafot etsa yoki bekor qilsa, huquqingiz yo‘qoladi. Mashinani faqat oldi-sotdi shartnomasi bilan oling.", [["fuqarolik", "386"], ["fuqarolik", "141"]]],
      ["Dilerdan yangi mashina olsam ham notarius kerakmi?", "Yo‘q, dilerdan yangi mashina olishda notarius shart emas. Notarius ishlatilgan mashinani bir fuqarodan boshqasiga o‘tkazishda kerak.", [["fuqarolik", "386"]]],
      ["Otamga mashinani sovg‘a qilsam, boj qancha?", "Yaqin qarindoshga o‘tkazishda boj juda kam — umumiy stavkaning 5 foizi (66 000 so‘m atrofida).", [["fuqarolik", "504"]]]] },

  ishavto: {
    steps: [["Qanday ishonchnoma kerakligini aniqlang", "Faqat haydash — notariussiz, elektron (davlat xizmatlari yoki SafeRoad). Sotish yoki boshqa tasarruf etish — notarial ishonchnoma."], ["Muddatini yozing", "Ko‘pi bilan 3 yil. Yozilmasa — 1 yil."], ["Notariusga boring", "Mashina egasi pasport va texpasport bilan; vakilning ma’lumotlari yetarli, uning o‘zi kelmasa ham bo‘ladi."]],
    docs: [["Egasining pasporti", "O‘zingizda"], ["Texpasport", "O‘zingizda"], ["Vakilning F.I.Sh. va pasport ma’lumotlari", "Vakildan"], ["Garov bo‘lsa — bank roziligi", "Bankdan"]],
    faq: [
      ["Ukam ishonchnomasiz haydasa bo‘ladimi?", "Turmush o‘rtog‘i, ota-ona, farzandlar, aka-uka va opa-singillar OSAGO polisiga kiritilgan bo‘lsa — ha. Jiyan, amaki, kuyov va boshqalar uchun ishonchnoma kerak.", []],
      ["Ishonchnomani qanday bekor qilaman?", "Istalgan vaqtda bekor qilishingiz mumkin. Bekor qilganingizni vakilga va u bilan ishlaydigan joylarga (masalan, YHXX, xaridor) xabar qilishingiz shart, aks holda ular bilmay qolishi mumkin.", [["fuqarolik", "141"], ["fuqarolik", "142"]]],
      ["Mashina egasi vafot etsa, ishonchnoma kuchda qoladimi?", "Yo‘q, ishonchnoma bergan odam vafot etsa, ishonchnoma bekor bo‘ladi. Mashina endi merosga kiradi.", [["fuqarolik", "141"]]]] },

  ishuy: {
    steps: [["Vakolatni aniq yozing", "Sotish, hadya qilish, hujjat olish, narxni kelishish — nima qilishi mumkinligini aniq sanab bering."], ["Muddat qo‘ying", "Ko‘pi bilan 3 yil; chet elda ishlatiladigan ishonchnomaga muddat yozilmasa, bekor qilinguncha amal qiladi."], ["Notariusda tasdiqlatting", "Uy-joy bilan bitim uchun notarial ishonchnoma kerak."]],
    docs: [["Pasport", "O‘zingizda"], ["Uy hujjati", "Kadastr hujjati"], ["Vakil ma’lumotlari", "F.I.Sh., pasport"], ["Turmush o‘rtog‘i roziligi", "Umumiy mulk sotilsa"]],
    faq: [
      ["Vakilim boshqa odamga vakolatni o‘tkaza oladimi?", "Faqat ishonchnomada shunday huquq yozilgan bo‘lsa yoki manfaatingizni himoya qilish uchun majbur bo‘lsa. Yangi ishonchnoma asosiysidan ko‘p huquq bermaydi va muddati undan oshmaydi.", [["fuqarolik", "140"], ["notariat", "47"]]],
      ["Ishonchnomani bekor qildim, lekin vakil uyni sotib yubordi.", "Bekor qilganingizni vakilga va xaridorga xabar qilmagan bo‘lsangiz, bitim kuchda qolishi mumkin. Shuning uchun bekor qilinganini darhol yozma xabar qiling; nizo bo‘lsa — sud.", [["fuqarolik", "142"]]]] },

  ishboshqa: {
    steps: [["Oddiy yoki notarial — aniqlang", "Ko‘p tashkilotlar oddiy yozma ishonchnomani qabul qiladi. Sud, bank, notarius yoki davlat organi talab qilsa — notarial."], ["Vakolatlarni sanab yozing", "“Pensiyamni olish”, “sudda vakillik qilish, da’vo berish va undan voz kechish” — keng va aniq yozing."]],
    docs: [["Pasport", "O‘zingizda"], ["Vakil ma’lumotlari", "F.I.Sh., pasport"]],
    faq: [
      ["Muddat yozmasam-chi?", "Muddat yozilmagan ishonchnoma berilgan kundan 1 yil amal qiladi. Sana yozilmagan ishonchnoma esa umuman haqiqiy emas.", [["fuqarolik", "139"]]],
      ["Pensiya olish uchun ishonchnoma pullikmi?", "Pensiya va nafaqa olish uchun ishonchnomaga davlat boji to‘lanmaydi.", []]] },

  garov: {
    steps: [["Garov narsasini aniqlang", "Uy, mashina yoki boshqa mulk."], ["Shartnomani notariusda tasdiqlating", "Ipoteka har doim notarial; notarius mulkka taqiq qo‘yadi."], ["Qarz to‘langach taqiqni olib tashlating", "Kreditor (bank) roziligi bilan notarius taqiqni yechadi; banklar buni elektron ham qiladi."]],
    docs: [["Pasportlar", "O‘zingizda"], ["Mulk hujjati", "Kadastr, texpasport"], ["Asosiy qarz shartnomasi", "Tomonlarda"], ["Turmush o‘rtog‘i roziligi", "Umumiy mulk bo‘lsa"]],
    faq: [
      ["Qarzni to‘ladim, lekin uydan taqiq olinmagan.", "Kreditordan qarz to‘langanligi haqida xat oling va notariusga taqiqni olib tashlashni so‘rang; bank bilan bo‘lsa — bank uni notariat axborot tizimi orqali o‘zi yechishi mumkin.", [["notariat", "64"]]]] },

  aliment: {
    steps: [["Summani kelishing", "Daromadning ulushi yoki qat’iy summa, to‘lash sanasi va usuli."], ["Notariusda tasdiqlating", "Kelishuv yozma bo‘lib, notarial tasdiqlanishi shart."], ["To‘lanmasa — MIB yoki ish joyi", "Notarial kelishuv ijro varaqasi kuchiga ega: to‘g‘ridan-to‘g‘ri MIBga yoki to‘lovchining ish joyiga berasiz, aliment ish haqidan ushlab qolinadi."]],
    docs: [["Ikkala ota-onaning pasporti", "O‘zingizda"], ["Bolaning tug‘ilganlik guvohnomasi", "FHDY"], ["Nikoh yoki ajrashish guvohnomasi", "FHDY"]],
    faq: [
      ["Kelishuvdagi summa qonundagidan kam bo‘lsa-chi?", "Voyaga yetmagan bolalar uchun kelishuvdagi aliment sud orqali undirilganda bolalar oladigan miqdordan (bir bolaga daromadning 1/4 qismi va h.k.) kam bo‘lmasligi kerak. Kelishuvdagi summa bundan kam bo‘lishi mumkin emas.", [["oila", "133"]]],
      ["Kelishuv bo‘yicha to‘lamayapti. Sudga borishim kerakmi?", "Yo‘q. Notarial kelishuv bilan to‘g‘ridan-to‘g‘ri MIBga murojaat qilasiz; o‘tgan davr uchun qarz 3 yilgacha undiriladi.", [["oila", "139"], ["oila", "137"]]]] },

  nikoh: {
    steps: [["Shartlarni kelishing", "Qaysi mulk kimniki, ajrashsangiz nima bo‘ladi."], ["Yozma tuzing va notariusda tasdiqlating", "Nikohdan oldin yoki nikoh davomida."]],
    docs: [["Ikkalangizning pasportingiz", "O‘zingizda"], ["Nikoh guvohnomasi", "Nikohdan keyin tuzilsa"], ["Mulk hujjatlari", "Kadastr, texpasport"]],
    faq: [
      ["Ajrashishda mulkni sudsiz bo‘lsak bo‘ladimi?", "Ha, er-xotin umumiy mulkni bo‘lish haqidagi kelishuvini notariusda tasdiqlatishi mumkin.", [["oila", "27"]]],
      ["Nikoh shartnomasini oddiy qog‘ozda yozsak-chi?", "Nikoh shartnomasi yozma tuzilib, notarial tasdiqlanishi shart — oddiy qog‘oz kuchga ega bo‘lmaydi.", [["oila", "30"]]]] },

  qarz: {
    steps: [["Shartlarni yozing", "Summa, qaytarish sanasi, foiz, bo‘lib to‘lash jadvali."], ["Notariusda tasdiqlating", "Boj BHMning 25 foizi."], ["Qaytarilmasa — notariusdan ijro xati", "440 mln so‘mgacha bo‘lsa, sudsiz ijro xati olib, MIBga berasiz."]],
    docs: [["Ikkala tomonning pasporti", "O‘zingizda"], ["Pul berilganini tasdiqlovchi hujjat", "Bank o‘tkazmasi cheki — agar oldin berilgan bo‘lsa"]],
    faq: [
      ["Notariussiz tilxat ham kuchlimi?", "Ha, tilxat yozma shartnoma hisoblanadi va sudda asosiy dalil. Notarial shartnomaning afzalligi — qaytarilmasa sudsiz, notarius ijro xati bilan undirish mumkin.", [["fuqarolik", "733"], ["notariat", "78"]]]] },

  depozit: {
    steps: [["Notariusni toping", "Qarz qaytarilishi kerak bo‘lgan joydagi notarius."], ["Pulni depozit hisobga topshiring", "Notarius sizga bankka beriladigan yo‘llanma beradi."], ["Notarius qarz beruvchiga xabar qiladi", "U talab qilganda pulni oladi."]],
    docs: [["Pasport", "O‘zingizda"], ["Qarz hujjati", "Tilxat yoki shartnoma"], ["Qarz beruvchining ma’lumotlari", "F.I.Sh., manzil"]],
    faq: [
      ["Qarz beruvchi pulni olishdan bosh tortyapti, foiz esa o‘syapti.", "Pulni notarius depozitiga topshirsangiz, qarzni qaytarishga tayyor ekaningizni rasman qayd etasiz — bu keyingi nizoda sizning himoyangiz.", [["notariat", "74"]]]] },

  nusxa: {
    steps: [["Asl hujjatni oling", "Notarius faqat asl nusxadan ko‘chirmani tasdiqlaydi."], ["Nechta nusxa kerakligini bilib oling", "Har bir varaq uchun to‘lanadi."]],
    docs: [["Hujjat asli", "O‘zingizda"], ["Pasport", "O‘zingizda"]],
    faq: [["Pensiya uchun hujjat nusxasi pullikmi?", "Pensiya, nafaqa, vasiylik va farzandlikka olish uchun kerak bo‘lgan nusxalarni tasdiqlash bepul.", []], ["Hujjatimda tuzatish bor, qabul qilishadimi?", "O‘chirilgan, ustidan yozilgan yoki qalamda yozilgan hujjatni notarius qabul qilmaydi (kamchilik muhim bo‘lmasa, istisno).", [["notariat", "35"]]]] },

  tarjima: {
    steps: [["Tarjimani tayyorlang", "Tarjimon yoki notarius idorasidagi tarjimon orqali."], ["Notariusda tasdiqlating", "Notarius tarjima to‘g‘riligini yoki tarjimon imzosini tasdiqlaydi."]],
    docs: [["Asl hujjat", "O‘zingizda"], ["Tarjima matni", "Tarjimondan"], ["Tarjimon pasporti va diplomi", "Tarjimon imzosi tasdiqlansa"]],
    faq: [["Chet elga yuboriladigan hujjatga yana apostil kerakmi?", "Ko‘p davlatlar hujjatga apostil qo‘yilishini talab qiladi. Apostil kerakmi va qayerda qo‘yilishini qabul qiluvchi tomondan va adliya organlaridan aniqlang.", []]] },

  imzo: {
    steps: [["Hujjatni imzolamasdan olib boring", "Imzoni notarius oldida qo‘yasiz."]],
    docs: [["Pasport", "O‘zingizda"], ["Imzolanmagan hujjat", "O‘zingizda"]],
    faq: [["Notarius hujjat mazmuni uchun javob beradimi?", "Yo‘q, imzo tasdiqlanganda notarius faqat imzo sizniki ekanini tasdiqlaydi, matndagi faktlarni emas.", [["notariat", "67"]]]] },

  tirik: {
    steps: [["Shaxsan boring", "Notarius sizni ko‘rib, tirik ekaningizni tasdiqlaydi. Chet elda bo‘lsangiz — konsullikda."]],
    docs: [["Pasport", "O‘zingizda"]],
    faq: [["Chet eldan pensiya olaman. Har yili kerakmi?", "Tasdiqnomani qancha muddatda yangilash pensiya to‘layotgan tashkilot talabiga bog‘liq — ulardan aniqlang. Chet elda konsul ham tasdiqlaydi.", [["notariat", "69"], ["notariat", "28"]]]] },

  dalil: {
    steps: [["Nimani qayd etish kerakligini aniqlang", "Sayt sahifasi, Telegram yozishmasi, ovozli xabar, guvoh."], ["Kechiktirmang", "O‘chirib yuborilishidan oldin notariusga boring."], ["Notarius bayonnoma tuzadi", "U sudda rasmiy dalil bo‘ladi."]],
    docs: [["Pasport", "O‘zingizda"], ["Havola yoki qurilma", "Telefon, yozishma"]],
    faq: [["Skrinshot yetarli emasmi?", "Skrinshotni sud qabul qilishi mumkin, lekin raqib “soxta” deb e’tiroz qilsa, notarius tasdiqlagan dalil ancha kuchli: notarius internetdagi faktlarni ham rasman tasdiqlaydi.", [["notariat", "70-2"]]]] },

  rad: {
    steps: [["Rad etish sababini yozma so‘rang", "Notarius rad etish haqida qaror beradi."], ["Kamchilikni tuzating", "Ko‘pincha yetishmayotgan hujjat yoki rozilik sabab bo‘ladi."], ["Rozi bo‘lmasangiz — sudga", "Notarial idora joylashgan joydagi sudga shikoyat."]],
    docs: [["Rad etish haqidagi qaror", "Notariusdan"], ["Topshirgan hujjatlaringiz nusxalari", "O‘zingizda"]],
    faq: [
      ["Notarius qaysi hollarda rad etadi?", "Harakat qonunga zid bo‘lsa, boshqa notarius bajarishi kerak bo‘lsa, murojaat qiluvchi muomalaga layoqatsiz yoki vakolati yo‘q bo‘lsa, bitim yoki hujjatlar qonunga mos kelmasa.", [["notariat", "38"]]],
      ["Notarius ishni ortga suryapti.", "Qo‘shimcha ma’lumot yoki ekspertiza kerak bo‘lsa, kechiktirish mumkin, lekin ko‘pi bilan 1 oyga. Siz talab qilsangiz, kechiktirish haqida qaror berishi shart.", [["notariat", "31"]]]] },

  ijro: { steps: [], docs: [], faq: [] }
};

module.exports = { G };
