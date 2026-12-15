// Top 5 non-English languages among NYC residents with limited English (NYC Dept. of City Planning).
// name = key the worker understands. mic = speech-recognition code. voice = speech-synthesis code ('' = none exists).
export const SORTY_LANGS = [
  { name: 'English',        label: 'English',        mic: 'en-US', voice: 'en-US' },
  { name: 'Spanish',        label: 'Español',        mic: 'es-US', voice: 'es-US' },
  { name: 'Chinese',        label: '中文',            mic: 'zh-CN', voice: 'zh-CN' },
  { name: 'Russian',        label: 'Русский',        mic: 'ru-RU', voice: 'ru-RU' },
  { name: 'Bengali',        label: 'বাংলা',           mic: 'bn-BD', voice: 'bn-BD' },
  { name: 'Haitian Creole', label: 'Kreyòl ayisyen', mic: '',      voice: '' },
]

// Sorty's own interface text. Drafted by AI: have native speakers review before launch.
export const UI = {
  English: {
    greet: 'Coo! I’m Sorty. Tap the mic and ask where something goes, or type below.',
    idle: 'Ask me anything', listening: 'Listening…', thinking: 'Thinking…', talking: 'Talking…', happy: 'Anything else?',
    placeholder: 'Or type a question', replay: 'Replay', open: 'Open',
    examples: ['Where do batteries go?', 'Can I donate a couch?', 'When is my pickup?'],
    noVoice: 'This device has no voice for that language, so I’ll show the text only.',
    noMic: 'Voice input isn’t available for this language. Please type your question.',
    notTranslated: 'Translation isn’t available right now, so this answer is in English.',
  },
  Spanish: {
    greet: '¡Hola! Soy Sorty, la paloma. Toca el micrófono y pregúntame dónde va cada cosa, o escribe abajo.',
    idle: 'Pregúntame lo que quieras', listening: 'Escuchando…', thinking: 'Pensando…', talking: 'Hablando…', happy: '¿Algo más?',
    placeholder: 'O escribe una pregunta', replay: 'Repetir', open: 'Abrir',
    examples: ['¿Dónde van las baterías?', '¿Puedo donar un sofá?', '¿Cuándo pasan a recoger la basura?'],
    noVoice: 'Este dispositivo no tiene voz en este idioma, así que solo mostraré el texto.',
    noMic: 'La entrada de voz no está disponible en este idioma. Escribe tu pregunta.',
    notTranslated: 'La traducción no está disponible ahora, así que esta respuesta está en inglés.',
  },
  Chinese: {
    greet: '你好！我是 Sorty。点按麦克风问我东西该扔到哪里，或在下方输入。',
    idle: '随时问我', listening: '正在听…', thinking: '思考中…', talking: '正在说…', happy: '还有别的吗？',
    placeholder: '或输入问题', replay: '重播', open: '打开',
    examples: ['电池该扔到哪里？', '我可以捐赠沙发吗？', '什么时候收垃圾？'],
    noVoice: '此设备没有该语言的语音，所以只显示文字。',
    noMic: '该语言暂不支持语音输入，请输入你的问题。',
    notTranslated: '翻译暂时不可用，因此此回答为英文。',
  },
  Russian: {
    greet: 'Привет! Я Сорти, голубь. Нажмите на микрофон и спросите, куда что выбрасывать, или напишите ниже.',
    idle: 'Спросите меня о чём угодно', listening: 'Слушаю…', thinking: 'Думаю…', talking: 'Говорю…', happy: 'Что-нибудь ещё?',
    placeholder: 'Или напишите вопрос', replay: 'Повторить', open: 'Открыть',
    examples: ['Куда выбрасывать батарейки?', 'Можно ли отдать диван?', 'Когда вывозят мусор?'],
    noVoice: 'На этом устройстве нет голоса для этого языка, поэтому я покажу только текст.',
    noMic: 'Голосовой ввод для этого языка недоступен. Напишите вопрос.',
    notTranslated: 'Перевод сейчас недоступен, поэтому ответ на английском.',
  },
  Bengali: {
    greet: 'হ্যালো! আমি সর্টি, একটি পায়রা। মাইক্রোফোনে চাপ দিয়ে জিজ্ঞেস করুন কোন জিনিস কোথায় ফেলবেন, অথবা নিচে লিখুন।',
    idle: 'আমাকে যেকোনো কিছু জিজ্ঞেস করুন', listening: 'শুনছি…', thinking: 'ভাবছি…', talking: 'বলছি…', happy: 'আর কিছু?',
    placeholder: 'অথবা প্রশ্ন লিখুন', replay: 'আবার শুনুন', open: 'খুলুন',
    examples: ['ব্যাটারি কোথায় ফেলব?', 'আমি কি সোফা দান করতে পারি?', 'কবে ময়লা নেওয়া হয়?'],
    noVoice: 'এই ডিভাইসে এই ভাষার কণ্ঠস্বর নেই, তাই শুধু লেখা দেখাব।',
    noMic: 'এই ভাষায় ভয়েস ইনপুট পাওয়া যায় না। অনুগ্রহ করে প্রশ্ন লিখুন।',
    notTranslated: 'অনুবাদ এখন পাওয়া যাচ্ছে না, তাই উত্তরটি ইংরেজিতে।',
  },
  'Haitian Creole': {
    greet: 'Bonjou! Mwen se Sorty, yon pijon. Peze mikwo a epi mande m kote yon bagay ale, oswa ekri anba a.',
    idle: 'Mande m nenpòt bagay', listening: 'M ap koute…', thinking: 'M ap reflechi…', talking: 'M ap pale…', happy: 'Gen lòt bagay?',
    placeholder: 'Oswa ekri yon kesyon', replay: 'Tande ankò', open: 'Louvri',
    examples: ['Kote pou m jete pil?', 'Èske m ka bay yon kanape?', 'Kilè yo ranmase fatra?'],
    noVoice: 'Aparèy sa a pa gen vwa pou lang sa a, kidonk m ap montre tèks la sèlman.',
    noMic: 'Antre vwa pa disponib pou lang sa a. Tanpri ekri kesyon ou.',
    notTranslated: 'Tradiksyon pa disponib kounye a, kidonk repons sa a an anglè.',
  },
}
