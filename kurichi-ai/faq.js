// Public answers and their existing recordings. The text must match the live answer exactly.
/** @typedef {{title: string, url: string}} Source */
/** @typedef {{pose: number, answer: string, sources: Source[], audio?: string, ticket?: string, voiceParts?: string[]}} Reply */
/** @param {string} name @param {number} pose @param {string} answer @param {Source[]} [sources] */
const recorded = (name, pose, answer, sources = []) => ({
  pose, answer, sources, audio: `/kurichi-ai/audio/${name}.mp3`
})

const replies = {
  welcome: recorded('welcome', 1, "いらっしゃいませ、クリチちゃんだよ！ 味選びや食べ方、お店のこと、気軽に聞いてね。"),
  favorite: recorded('favorite', 8, "今日のわたしのイチオシは、ふわもちのいちご！ ふわっと白いバンズの真ん中から、いちごソースがとろけるよ。きみは甘酸っぱいの、好き？", [
    { title: "ふわもち#クリチのメニュー", url: "/menu/#menu-category-1" }
  ]),
  woopee: recorded('woopee', 6, "クリームチーズの味を楽しむならプレーン、さっぱりした気分ならレモン。果実とくるみの食感が好きならクランベリーナッツがおすすめだよ！", [
    { title: "ウーピー#クリチのメニュー", url: "/menu/#menu-category-8" }
  ]),
  character: recorded('character', 1, "わたしは#クリチの案内役、クリチちゃん！ おすすめの味や食べ方、お店のことを案内するよ。キャラクター図鑑では、ハリチくんと一緒にいろんなポーズを紹介しているよ。", [
    { title: "#クリチ キャラクター図鑑", url: "/characters/" }
  ]),
  eat: recorded('eat', 5, "クリームチーズバーガーなら、冷凍庫から出してそのまま食べるとアイスみたい。常温で20〜30分ほど置くと溶けかけの食感に。オーブントースター1200Wで1分半から様子を見て、外をカリッとさせる「ハッピー #クリチ」もあるよ。食べ方は商品の表示も確認してね。", [
    { title: "クリームチーズバーガーのおいしい食べ方", url: "/how-to-eat.html" }
  ]),
  shop: recorded('shop', 7, "オンラインなら公式ショップへ。お店で探すなら、取扱店舗一覧があるよ。どの地域で探しているか教えてくれたら、掲載されているお店を案内するね。", [
    { title: "公式オンラインショップ", url: "/shop.html" },
    { title: "取扱店舗一覧", url: "/original.html#shop" }
  ]),
  first: recorded('first', 6, "初めてなら、ほろ苦いレモンとナッツが香るNY#クリチのレモンプラリネがおすすめ。ふわふわ派なら、いちごソースがとろけるふわもち#クリチのいちご。いろいろ試したいなら、公式ショップの#クリチBOX 6個セットもいいよ！", [
    { title: "NY#クリチのメニュー", url: "/menu/#menu-category-2" },
    { title: "ふわもち#クリチのメニュー", url: "/menu/#menu-category-1" },
    { title: "公式オンラインショップ", url: "/shop.html" }
  ]),
  woopeeEat: recorded('woopee-eat', 5, "ウーピー#クリチは冷凍庫で保存して、少し解凍するとアイスサンドのように楽しめるよ。ひんやりしたクリチの口どけと、クッキーのしっとり感を一緒に味わってみて！", [
    { title: "ウーピー#クリチの食べ方", url: "/#enjoy" }
  ]),
  thanks: recorded('thanks', 3, "どういたしまして！ またクリチのこと、気軽に聞いてね。"),
  about: recorded('about', 1, "#クリチは、ニューヨークで出会ったクリームチーズのおいしさをヒントに、大阪・池田で生まれた冷凍スイーツだよ。クリームチーズをバンズで挟んだクリームチーズバーガーから始まって、クッキーで挟んだウーピーなどもあるよ。", [
    { title: "#クリチのブランドストーリー", url: "/original.html#story" },
    { title: "#クリチ メニュー一覧（全30品）", url: "/menu/" }
  ]),
  osaka: recorded('osaka', 7, '大阪では、池田のパン屋さん『フェルディナンド』や、箕面の桜井店とおそば屋さんでクリチを扱っているよ。', [
    { title: '取扱店舗一覧', url: '/original.html#shop' }
  ]),
}

const allReplies = Object.values(replies)
const audioByAnswer = new Map(allReplies.map(({ answer, audio }) => [answer, audio]))

export const audioFiles = Object.freeze(allReplies.map(({ audio }) => audio))

/** @param {string} answer */
export function audioFor(answer) {
  return audioByAnswer.get(answer)
}

const menu = { title: '#クリチ メニュー一覧（全30品）', url: '/menu/' }
const help = { title: 'お問い合わせ', url: '/original.html#contact' }
const safety = {
  pose: 2,
  answer: '商品ごとに表示が違うよ。手元のパッケージを確認して、不明な点は食べる前に販売店かVswに確認してね。',
  sources: [help]
}
const purchaseDetails = {
  pose: 7,
  answer: 'お取り寄せは公式ショップから。近くのお店は取扱店舗一覧を見てね。在庫やお値段は購入先に確認してね。',
  sources: replies.shop.sources
}
const unsupported = {
  pose: 2,
  answer: 'オフラインで答えられる質問は限られているよ。「初めてならどの味がおすすめ？」「ウーピーの食べ方は？」「どこで買える？」なら案内できるよ！',
  sources: [menu, replies.shop.sources[0], help]
}

const safetyTopic = /アレル|成分|材料|原料|小麦|卵|たまご|乳|ナッツ|くるみ|クルミ|胡桃|落花生|ピーナッツ|アーモンド|グルテン|妊|赤ちゃん|幼児|お酒|酒精|ラム酒|アルコール|ハラル|ヴィーガン|ビーガン|ベジタリアン|カロリー|栄養|糖質|塩分|持病|糖尿|(?:子ども|こども|子供).*食べ|安全|大丈夫|食べられる|食べても(?:いい|平気)|食中毒|お腹を壊|腐|傷ん|異臭|カビ|期限|放置|再冷凍|保存|保管|日持ち|持ち歩|持ち運|保冷|何日|常温で?何時間|冷蔵|解凍してから/
const purchaseDetailTopic = /送料|値段|いくら|在庫|価格|何円|代金|料金|品切れ|売り切れ|再入荷|配送|発送|届く|予約|営業(?:時間|日)|何時まで|開いて|(?:店|ショップ).*住所/

const hello = /^(?:クリチちゃん)?(?:こんにちは|こんばんは|おはよう(?:ございます)?|はじめまして|こんちは|hello|hi|やっほー)$/
const thanks = /^(?:クリチちゃん)?(?:どうも)?(?:ありがと[うー]?(?:ございます|ございました)?|助かった(?:よ|わ|です)?|感謝(?:です|します)?|thankyou)(?:クリチちゃん)?$/
const favorite = /^(?:(?:クリチちゃん|あなた|きみ|君)(?:の|は|って)?)?(?:好きな(?:味|フレーバー)|(?:何|なに)味が好き|お気に入り(?:の(?:味|フレーバー))?|推し(?:の味)?)(?:は(?:何|なに|どれ)?|なの)?$/
const eating = /^(?:(?:おいしい|美味しい|おすすめの)?食べ方|食べごろ|食べ頃|解凍(?:方法|の仕方)?)(?:は)?$/
const howToEat = /^(?:どう(?:やって)?|どんなふうに)食べ(?:る(?:の)?|ますか|たら(?:いい|良い)(?:の)?)$/
const recommendation = /^(?:おすすめ(?:の(?:味|フレーバー))?(?:は(?:何|なに|どれ)?|ある)?|(?:何味|どの味|どんな味|どれ|何|なに)が(?:おすすめ|いい|良い))$/
const firstPrefix = /^(?:クリチ(?:は|を|の)?(?:初めて)?|メニューの|初めて|初心者|最初)(?:食べる|買う|試す)?(?:の人)?(?:なら|なので|で|に|は|の|。)?/
const selfIntro = /^(?:自己紹介(?:して|をして|をお願い(?:します)?)?|(?:クリチちゃん|あなた|きみ|君)(?:は|って|の)?(?:誰|だれ|何者|なにもの|何|なに|どんな人|名前)(?:は|なの)?|クリチちゃん(?:とは|って)?|名前は?)$/
const about = /^(?:kurichi|クリチ(?:とは|について|って|の(?:由来|歴史|発祥|始まり|はじまり)|(?:って)?(?:(?:どんな|どういう)(?:お菓子|スイーツ)|何|なに)(?:なの)?|(?:は)?どこ(?:で|の)生まれ)?)$/
const shop = /^(?:どこ[でに](?:買える|買うの?|売って(?:る|いる)|手に入る|購入できる|販売して(?:る|いる))|(?:お店|店舗|取扱店舗?|販売店|売り場|公式ショップ|オンラインショップ)(?:はどこ|は)?|買いたい|購入したい|お取り寄せしたい|通販(?:で買える|できる)?|(?:オンライン|ネット)で買える)$/

/** @param {string} text @returns {Reply} */
export function faq(text) {
  const q = text.normalize('NFKC').toLowerCase()
    .replace(/[\s#\p{Cf}「」『』、]/gu, '')
    .replace(/[!?。〜～\p{Extended_Pictographic}]+$/gu, '')
    .replace(/うーぴー|ウーピィ|woopee|whoopie|クッキーサンド/g, 'ウーピー')
    .replace(/オススメ|お勧め|お薦め/g, 'おすすめ')
    .replace(/たべかた|食べかた|たべ方/g, '食べ方')
    .replace(/はじめて(?!まして)/g, '初めて')
    .replace(/取(?:り)?扱(?:い)?店/g, '取扱店')

  if (safetyTopic.test(q)) return safety
  if (purchaseDetailTopic.test(q)) return purchaseDetails
  if (/^大阪(?:府)?(?:の|にある)?(?:取扱)?(?:お?店|店舗)?(?:は|って|の)?(?:どんな|どういう)(?:お?店|店舗|感じ|雰囲気)(?:なの|かな|なんですか|ですか)?$/.test(q)) return replies.osaka
  if (hello.test(q)) return replies.welcome
  if (thanks.test(q)) return replies.thanks

  const question = q.replace(/(?:を)?教えて(?:ください)?$|(?:の|なん|ん)?ですか$/, '')
  if (favorite.test(question)) return replies.favorite

  const woopeeQuestion = question.match(/^ウーピー(?:クリチ)?(?:の|は|を|って|なら)?(.+)$/)?.[1]
  if (woopeeQuestion) {
    if (recommendation.test(woopeeQuestion)) return replies.woopee
    if (eating.test(woopeeQuestion) || howToEat.test(woopeeQuestion)) return replies.woopeeEat
  }
  const eatingQuestion = question.replace(/^(?:クリームチーズバーガー|クリチ(?:バーガー)?)(?:の|は|を|って)/, '')
  if (eating.test(eatingQuestion) || howToEat.test(eatingQuestion)) return replies.eat

  const shopQuestion = question
    .replace(/^(?:クリチ|ウーピー(?:クリチ)?|クリームチーズバーガー)(?:の|は|を|って)?/, '')
    .replace(/えますか$/, 'える')
    .replace(/していますか$/, 'している')
    .replace(/いますか$/, 'いる')
    .replace(/できますか$/, 'できる')
    .replace(/入りますか$/, '入る')
    .replace(/([るう])(?:の|んですか)$/, '$1')
  if (shop.test(shopQuestion)) return replies.shop

  if (recommendation.test(question.replace(firstPrefix, ''))) return replies.first
  if (selfIntro.test(question)) return replies.character
  if (about.test(question)) return replies.about
  return unsupported
}
