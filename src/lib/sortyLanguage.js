// Language of the current message, shared by the live chat and offline prompts.
// Leave uncertain text to the multilingual model instead of assuming English.
const scripts = [
  [/\p{Script=Hiragana}|\p{Script=Katakana}/u, 'ja'],
  [/\p{Script=Hangul}/u, 'ko'], [/\p{Script=Han}/u, 'zh'],
  [/\p{Script=Bengali}/u, 'bn'], [/[іїєґ]/iu, 'uk'],
  [/\p{Script=Cyrillic}/u, 'ru'], [/[װױײ]|איך|ווי|מען|קען/u, 'yi'],
  [/\p{Script=Hebrew}/u, 'he'], [/\p{Script=Arabic}/u, 'ar'],
  [/\p{Script=Devanagari}/u, 'hi'],
]
const cues = [
  [/[¿¡]|\b(?:donde|puedo|podria|reciclarlo|reciclarla|donarlo|donarla|tirar|botar|ordenador|computadora|portatil|quiero|basura|cerca|pilas|baterias|gracias|hola)\b/i, 'es'],
  [/\b(?:kijan|kote|mwen|eske|kapab|resikle|batri)\b/i, 'ht'],
  [/\b(?:comment|puis|peux|recycler|jeter|donner|ordinateur|poubelle|bonjour|merci)\b/i, 'fr'],
  [/\b(?:onde|posso|descartar|lixo|doar|obrigado)\b/i, 'pt'],
  [/\b(?:dove|riciclare|buttare|donare|grazie)\b/i, 'it'],
  [/\b(?:wo|wie|kann|entsorgen|spenden|recyceln|danke)\b/i, 'de'],
  [/\b(?:where|how|why|what|can|could|should|would|may|is|are|does|do|this|that|them|my|please|nearby|recycle|donate|trash|thanks|hello)\b/i, 'en'],
]
export function detectLanguage(text) {
  const script = scripts.find(([pattern]) => pattern.test(text))
  if (script) return script[1]
  const plain = text.normalize('NFD').replace(/\p{Mark}/gu, '')
  return cues.find(([pattern]) => pattern.test(plain))?.[1]
}

export function languageCode(value) {
  if (typeof value !== 'string') return ''
  const tag = value.split('-')[0].toLowerCase()
  return /^[a-z]{2}$/.test(tag) ? tag : ''
}

// These messages must also work when no model call is possible.
const messages = {
  de: ['Welchen Gegenstand meinst du? Wähle einen aus.', 'Nenne einen Gegenstand oder öffne den Ratgeber.', 'Ich kann gerade nicht antworten. Öffne den Ratgeber unten.', 'Was ist auf dem Foto? Bitte wähle aus.', 'Nicht erkannt. Versuche ein anderes Foto oder gib den Namen ein.'],
  pt: ['De qual item você está falando? Escolha uma opção.', 'Digite o nome do item ou abra o guia.', 'Não consigo responder agora. Consulte o guia abaixo.', 'Qual é o item da foto? Confirme sua escolha.', 'Não reconheci o item. Envie outra foto ou digite o nome.'],
  it: ['A quale oggetto ti riferisci? Scegline uno.', 'Scrivi il nome o consulta la guida.', 'Al momento non posso rispondere. Consulta la guida qui sotto.', 'Quale oggetto vedi nella foto? Conferma la scelta.', 'Non riconosco l’oggetto. Prova un’altra foto o scrivi il nome.'],
  hi: ['आप किस चीज़ की बात कर रहे हैं? एक विकल्प चुनें।', 'चीज़ का नाम लिखें या गाइड खोलें।', 'अभी उत्तर उपलब्ध नहीं है। नीचे दी गई गाइड देखें।', 'फ़ोटो में कौन सी चीज़ है? पुष्टि करें।', 'पहचान नहीं हो पाई। दूसरी फ़ोटो भेजें या नाम लिखें।'],
  uk: ['Який предмет ви маєте на увазі? Виберіть один варіант.', 'Введіть назву або відкрийте довідник.', 'Зараз я не можу відповісти. Перегляньте довідник нижче.', 'Що на фото? Підтвердьте вибір.', 'Не вдалося розпізнати предмет. Спробуйте інше фото або введіть назву.'],
  he: ['לאיזה פריט התכוונת? יש לבחור אחד.', 'אפשר להקליד את שם הפריט או לפתוח את המדריך.', 'כרגע אין אפשרות להשיב. אפשר לעיין במדריך למטה.', 'איזה פריט בתמונה? יש לאשר את הבחירה.', 'הפריט לא זוהה. אפשר לנסות תמונה אחרת או להקליד את השם.'],
  en: ['Which item do you mean? Pick one so I can check its rules.', 'Try a specific item name or browse the disposal guide.', 'I can’t answer right now. Open the disposal guide below to check the rules.', 'Which item is in your photo? Confirm before I look up the rules.', 'I couldn’t identify the item. Try another photo or type its name.'],
  zh: ['你指的是哪一件物品？请先选择。', '请告诉我具体物品名称，或打开处理指南。', '暂时无法回答。请打开下方的物品指南查看处理方法。', '照片里是哪件物品？请确认后再查看处理方法。', '无法识别，请重拍或输入物品名称。'],
  es: ['¿A qué artículo te refieres? Elige uno para consultar las instrucciones.', 'Escribe el nombre del artículo o abre la guía.', 'Ahora no puedo responder. Consulta la guía de abajo.', '¿Qué artículo aparece en la foto? Confírmalo para ver las instrucciones.', 'No pude identificarlo. Prueba con otra foto o escribe su nombre.'],
  ru: ['Какой предмет вы имеете в виду? Выберите один вариант.', 'Укажите название предмета или откройте справочник.', 'Сейчас я не могу ответить. Откройте справочник ниже.', 'Что на фотографии? Подтвердите выбор.', 'Не удалось распознать предмет. Попробуйте другое фото или введите название.'],
  bn: ['আপনি কোন জিনিসটির কথা বলছেন? একটি বেছে নিন।', 'জিনিসটির নাম লিখুন অথবা নির্দেশিকা খুলুন।', 'এখন উত্তর দিতে পারছি না। নিচের নির্দেশিকা দেখুন।', 'ছবিতে কোন জিনিসটি আছে? নিশ্চিত করুন।', 'জিনিসটি শনাক্ত করতে পারিনি। অন্য ছবি দিন অথবা নাম লিখুন।'],
  ht: ['Ki atik ou vle di? Chwazi youn pou m ka tcheke règ yo.', 'Ekri non atik la oswa ouvri gid la.', 'Mwen pa ka reponn kounye a. Gade gid ki anba a.', 'Ki atik ki nan foto a? Tanpri konfime.', 'Mwen pa rekonèt atik la. Eseye yon lòt foto oswa ekri non li.'],
  yi: ['וועלכן זאַך מיינט איר? קלײַבט אויס איינס.', 'שרײַבט דעם נאָמען אָדער עפֿנט דעם וועגווײַזער.', 'איך קען איצט נישט ענטפֿערן. זעט דעם וועגווײַזער אונטן.', 'וואָס איז אויפֿן בילד? באַשטעטיקט אײַער אויסקלײַב.', 'איך דערקען עס נישט. פּרוּווט אַן אַנדער בילד אָדער שרײַבט דעם נאָמען.'],
  fr: ['De quel objet s’agit-il ? Choisissez une option.', 'Précisez le nom de l’objet ou consultez le guide.', 'Je ne peux pas répondre pour le moment. Consultez le guide ci-dessous.', 'Quel objet figure sur la photo ? Confirmez votre choix.', 'Objet non reconnu. Essayez une autre photo ou indiquez son nom.'],
  ja: ['どの品目ですか？選んでください。', '品目名を入力するか、ガイドをご覧ください。', '現在回答できません。下のガイドをご覧ください。', '写真の品目を確認してください。', '識別できませんでした。別の写真を試すか、品目名を入力してください。'],
  ko: ['어떤 물건인가요? 하나를 선택해 주세요.', '물건 이름을 입력하거나 안내서를 확인해 주세요.', '지금은 답변할 수 없습니다. 아래 안내서를 확인해 주세요.', '사진 속 물건을 확인해 주세요.', '인식하지 못했습니다. 다른 사진을 사용하거나 이름을 입력해 주세요.'],
  ar: ['ما الغرض الذي تقصده؟ اختر واحدًا.', 'اكتب اسم الغرض أو افتح الدليل.', 'لا يمكنني الرد الآن. راجع الدليل أدناه.', 'ما الغرض الموجود في الصورة؟ أكّد اختيارك.', 'لم أتمكن من تحديد الغرض. جرّب صورة أخرى أو اكتب اسمه.'],
}
export function prompts(language) {
  const [choose, unknown, unavailable, confirmPhoto, retryPhoto] = messages[language] || messages.en
  return { choose, unknown, unavailable, confirmPhoto, retryPhoto }
}
