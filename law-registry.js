"use strict";
// VERIUS law base: the laws we keep our own copy of (synced weekly from
// LexUZ by tools/lexuz-sync.js into data/laws/<key>.jsonl).
// key -> LexUZ document ids (the Civil Code has two parts), names, short
// label used in links ("FK 386-modda"), group and words that route a
// question to the law.
const L = (uz, ru, en) => ({ uz, ru, en: en || ru });
const LAWS = [
  { key: "konstitutsiya", docs: ["6445145"], short: "Konstitutsiya", group: "base", name: L("O‘zbekiston Respublikasi Konstitutsiyasi", "Конституция Республики Узбекистан", "Constitution"), route: /konstitutsi|конституц|constitution/i },
  { key: "fuqarolik", docs: ["111189", "180552"], short: "FK", group: "civil", name: L("Fuqarolik kodeksi", "Гражданский кодекс", "Civil Code"), route: /mulk|qarz|meros|shartnoma|bitim|ijara|oldi.?sotdi|pudrat|zarar|kafil|garov|neustoyka|da.vo muddati|наслед|договор|имуществ|долг|аренд|купл|ущерб/i },
  { key: "fpk", docs: ["3517337"], short: "FPK", group: "court", name: L("Fuqarolik protsessual kodeksi", "Гражданский процессуальный кодекс", "Civil Procedure Code"), route: /sud|da.vo ariza|apellyatsiya|kassatsiya|sud buyrug|ish yuritish|суд|иск|апелляц|кассац|судебн.. приказ/i },
  { key: "iqtisodiy", docs: ["3523891"], short: "IPK", group: "court", name: L("Iqtisodiy protsessual kodeksi", "Экономический процессуальный кодекс", "Economic Procedure Code"), route: /iqtisodiy sud|tadbirkor.{0,20}sud|экономическ.{0,20}суд|хозяйствен/i },
  { key: "msiyuk", docs: ["3527353"], short: "MSIYuK", group: "court", name: L("Ma’muriy sud ishlarini yuritish to‘g‘risidagi kodeks", "Кодекс об административном судопроизводстве", "Administrative Court Procedure Code"), route: /ma.muriy sud|davlat organi.{0,30}(qaror|harakat)|hokim(iyat)?.{0,20}qaror|административн.{0,10}суд/i },
  { key: "jinoyat", docs: ["111453"], short: "JK", group: "criminal", name: L("Jinoyat kodeksi", "Уголовный кодекс", "Criminal Code"), route: /jinoyat|firibgar|o.g.ril|tovlamachi|poraxo|jazo|qamoq|уголовн|мошенн|краж|преступ/i },
  { key: "jpk", docs: ["111460"], short: "JPK", group: "criminal", name: L("Jinoyat-protsessual kodeksi", "Уголовно-процессуальный кодекс", "Criminal Procedure Code"), route: /tergov|ushlan|qamoqqa olish|gumonlanuvchi|ayblanuvchi|jabrlanuvchi|hukm|advokat.{0,20}(tergov|so.roq)|следств|задержан|обвиняем|потерпевш|приговор/i },
  { key: "jik", docs: ["163629"], short: "JIK", group: "criminal", name: L("Jinoyat-ijroiya kodeksi", "Уголовно-исполнительный кодекс", "Penal Code"), route: /mahkum|jazoni o.ta|koloniya|muddatidan oldin ozod|осужденн|колони|УДО/i },
  { key: "mjtk", docs: ["97664"], short: "MJtK", group: "admin", name: L("Ma’muriy javobgarlik to‘g‘risidagi kodeks", "Кодекс об административной ответственности", "Administrative Liability Code"), route: /jarima|ma.muriy|bayonnoma|yhxx|yhxb|haydovchi|штраф|административн.{0,10}ответств|протокол/i },
  { key: "oila", docs: ["104720"], short: "OK", group: "family", name: L("Oila kodeksi", "Семейный кодекс", "Family Code"), route: /oila|nikoh|ajrash|aliment|farzand|bola|ota.ona|er.xotin|семь|брак|развод|алимент|ребен/i },
  { key: "mehnat", docs: ["6257288"], short: "MK", group: "work", name: L("Mehnat kodeksi", "Трудовой кодекс", "Labour Code"), route: /mehnat|ish haqi|ishdan|xodim|ish beruvchi|ta.til|ish vaqti|трудов|зарплат|увольн|работод|отпуск/i },
  { key: "soliq", docs: ["4674902"], short: "SK", group: "business", name: L("Soliq kodeksi", "Налоговый кодекс", "Tax Code"), route: /soliq|qqs|daromad solig|mol.mulk solig|yer solig|davlat boji|налог|НДС|госпошлин/i },
  { key: "uyjoy", docs: ["106136"], short: "UJK", group: "property", name: L("Uy-joy kodeksi", "Жилищный кодекс", "Housing Code"), route: /uy.joy|kvartira|xonadon|ro.yxat.{0,10}(uy|kvartira)|propiska|ko.chirish|жилищ|квартир|выселен|прописк/i },
  { key: "yer", docs: ["152653"], short: "YeK", group: "property", name: L("Yer kodeksi", "Земельный кодекс", "Land Code"), route: /yer uchastka|tomorqa|yer maydon|земельн|участок/i },
  { key: "bojxona", docs: ["2876354"], short: "BK", group: "business", name: L("Bojxona kodeksi", "Таможенный кодекс", "Customs Code"), route: /bojxona|import|eksport|таможн/i },
  { key: "shaharsozlik", docs: ["5307951"], short: "ShK", group: "property", name: L("Shaharsozlik kodeksi", "Градостроительный кодекс", "Urban Planning Code"), route: /qurilish ruxsat|o.zboshimcha qurilish|shaharsozlik|градостро|самовольн.{0,10}построй/i },
  { key: "istemolchi", docs: ["4704"], short: "IHQ", group: "consumer", name: L("Iste’molchilarning huquqlarini himoya qilish to‘g‘risidagi Qonun", "Закон о защите прав потребителей", "Consumer Protection Law"), route: /iste.molchi|sifatsiz|tovar.{0,20}(qaytar|almashtir)|kafolat muddat|xizmat.{0,20}sifat|потребител|некачествен|возврат товар/i },
  { key: "murojaat", docs: ["2509996"], short: "MurQ", group: "admin", name: L("Jismoniy va yuridik shaxslarning murojaatlari to‘g‘risidagi Qonun", "Закон об обращениях физических и юридических лиц", "Law on Appeals"), route: /murojaat|shikoyat.{0,20}(organ|hokim|vazirlik)|javob bermay|обращени|жалоб.{0,20}орган/i },
  { key: "mamuriy_tartib", docs: ["3492199"], short: "MTTQ", group: "admin", name: L("Ma’muriy tartib-taomillar to‘g‘risidagi Qonun", "Закон об административных процедурах", "Law on Administrative Procedures"), route: /ma.muriy tartib|ma.muriy hujjat|ruxsatnoma|litsenziya.{0,20}rad|административн.{0,10}процедур/i },
  { key: "ijro", docs: ["26477"], short: "IjroQ", group: "court", name: L("Sud hujjatlari va boshqa organlar hujjatlarini ijro etish to‘g‘risidagi Qonun", "Закон об исполнении судебных актов", "Law on Enforcement of Judgments"), route: /ijro (varaq|hujjat|ishi)|majburiy ijro|\bmib\b|davlat ijrochi|undiruv|исполнительн|принудительн.{0,10}исполн|БПИ/i },
  { key: "shaxsiy_malumot", docs: ["4396419"], short: "ShDMQ", group: "admin", name: L("Shaxsga doir ma’lumotlar to‘g‘risidagi Qonun", "Закон о персональных данных", "Personal Data Law"), route: /shaxsga doir|shaxsiy ma.lumot|pasport.{0,20}(nusxa|tarqat)|персональн|личн.{0,10}данн/i },
  { key: "yol_harakati", docs: ["6764454"], short: "YHQ", group: "admin", name: L("Yo‘l harakati to‘g‘risidagi Qonun", "Закон о дорожном движении", "Road Traffic Law"), route: /yo.l harakat|avtomobil|haydovchilik|guvohnoma|yo.l.transport hodisa|ДТП|дорожн.{0,10}движ|водител/i },
  { key: "notariat", docs: ["54458"], short: "NotQ", group: "civil", name: L("Notariat to‘g‘risidagi Qonun", "Закон о нотариате", "Law on Notaries"), route: /notarius|notarial|нотари/i },
  { key: "advokatura", docs: ["54503"], short: "AdvQ", group: "court", name: L("Advokatura to‘g‘risidagi Qonun", "Закон об адвокатуре", "Law on the Bar"), route: /advokat|адвокат/i },
  { key: "bola", docs: ["1297315"], short: "BHKQ", group: "family", name: L("Bola huquqlarining kafolatlari to‘g‘risidagi Qonun", "Закон о гарантиях прав ребёнка", "Child Rights Law"), route: /bola huquq|voyaga yetmagan|vasiylik|homiylik|прав.{0,10}ребен|несовершеннолет|опек/i },
  { key: "zoravonlik", docs: ["4494709"], short: "XQZHQ", group: "family", name: L("Xotin-qizlarni tazyiq va zo‘ravonlikdan himoya qilish to‘g‘risidagi Qonun", "Закон о защите женщин от притеснения и насилия", "Law on Protecting Women from Violence"), route: /zo.ravonlik|tazyiq|himoya order|urib|kaltak|насили|притеснен|охранн.{0,10}ордер/i },
  { key: "pensiya", docs: ["112314"], short: "PenQ", group: "work", name: L("Fuqarolarning davlat pensiya ta’minoti to‘g‘risidagi Qonun", "Закон о государственном пенсионном обеспечении", "State Pensions Law"), route: /pensiya|ish staji|nogironlik pensiya|boquvchisini yo.qot|пенси|трудов.{0,10}стаж/i }
];
const BY_KEY = Object.fromEntries(LAWS.map(l => [l.key, l]));
const GROUPS = {
  base: L("Asosiy qonun", "Основной закон", "Fundamental law"), civil: L("Fuqarolik huquqi", "Гражданское право", "Civil law"), court: L("Sud va ijro", "Суд и исполнение", "Courts and enforcement"),
  criminal: L("Jinoyat huquqi", "Уголовное право", "Criminal law"), admin: L("Ma’muriy huquq va davlat organlari", "Административное право", "Administrative law"),
  family: L("Oila va bolalar", "Семья и дети", "Family and children"), work: L("Mehnat va ijtimoiy ta’minot", "Труд и соцобеспечение", "Work and social security"),
  property: L("Uy-joy va yer", "Жильё и земля", "Housing and land"), business: L("Soliq va biznes", "Налоги и бизнес", "Tax and business"), consumer: L("Iste’molchilar", "Потребители", "Consumers")
};
module.exports = { LAWS, BY_KEY, GROUPS };
