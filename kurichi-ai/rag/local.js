/**
 * @typedef {object} Document
 * @property {string} id
 * @property {'メニュー'|'お店'|'食べ方'|'ブランド'|'キャラクター'|'ギフト'} category
 * @property {string} title
 * @property {string} text
 * @property {string} url
 * @property {readonly string[]} keywords
 */

/** @param {string} value */
function normalize(value) {
  return value.normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g, (kana) => String.fromCharCode(kana.charCodeAt(0) - 0x60))
    .replace(/[\s\p{P}\p{S}\p{Cf}]/gu, '')
    .replace(/うーぴぃ|うーぴー|うぉーぴー|whoopie|woopee/g, 'うーぴー')
    .replace(/苺/g, 'いちご')
    .replace(/胡桃/g, 'くるみ')
    .replace(/檸檬/g, 'れもん')
    .replace(/無花果/g, 'いちじく')
    .replace(/餡子/g, 'あんこ')
    .replace(/ふぇるでぃなんど/g, 'ferdinand')
    .replace(/甘酸っぱ[いくさ]|あまずっぱ[いくさ]|あま酸っぱ[いくさ]/g, '甘酸っぱい')
    .replace(/たべかた|食べかた|たべ方/g, '食べ方')
    .replace(/たべ(る|ます|たら|ごろ)/g, '食べ$1')
    .replace(/お勧め|お薦め/g, 'おすすめ')
    .replace(/取り?扱い?店/g, '取扱店')
}

const families = [
  'クリームチーズバーガー', 'ふわもち', 'NYクリチ', 'ノーマル', 'クラシック',
  'ソイチ', 'プリチ', 'ポップオーバー', 'ウーピー', 'クリチdisc'
].map(normalize)
const features = [
  '竹炭', 'いちごソース', 'とろけ', '甘酸っぱい', 'まろやか', 'さっぱり', 'ほろ苦', '爽やか',
  'クッキー', 'バンズ', 'レモン', 'ナッツ', 'クリチBOX', 'アーモンド', 'くるみ', 'いちご', '抹茶',
  'チョコ', 'ブルーベリー', 'クランベリー', 'ベリー', 'オレンジ', '豆乳', '米粉',
  'ラムレーズン', '栗', 'マロン', 'プリン', 'ホイップ', 'メープル', 'バニラ',
  'あんこ', 'いちじく', '紅茶', 'アールグレイ', 'プラリネ', 'クリームチーズ'
].map(normalize)
const characters = ['くりちちゃん', 'はりちくん', 'くりちどろぼう']

const eatingIntent = /食べ方|食べ(?:頃|ごろ)|解凍|とーすと|とーすたー|焼き方|温め方|(?:どう(?:やって)?|どんなふうに)食べ|食べたら(?:いい|良い)/
const comparison = /違い|どう違|何が違|異な|比較/
const otherTopics = /天気|気温|降水|ぷろぐらみんぐ|こーど(?:を書|を作)|(?:python|javascript)で|れしぴ|作り方|人気(?:順|らんきんぐ)|株価/
const shopQuery = /^(.*?)(?:の|にある|での)?(?:お店|店舗|取扱店舗?|販売店|売り場|しょっぷ)(?:は|って|の|を)?(?:どこ(?:にある)?|どんな(?:お店|店舗|感じ|ところ)|どういう(?:お店|店舗)|一覧|教えて|知りたい|ある|あります)?(?:の|かな|なん|なんですか|ですか|です|ますか|か|ください)*$/
const namedStoreQuery = /^(.*?)(?:の|にある)?(?:本店|支店)(?:は|って)?(?:どこ(?:にある)?|どんな(?:お店|店舗|感じ)|どういう(?:お店|店舗)|教えて)(?:の|かな|ですか|か)*$/
const purchaseQuery = /^(.*?)(?:で|に)?(?:どこ(?:で|に))?(?:買え(?:る|ます)|買いたい|購入(?:できる|したい)|売って(?:る|いる|ます|います)|販売して(?:る|いる|ます|います)|取扱(?:い)?がある|手に入る|お取り寄せ(?:したい|できる))(?:の|かな|ですか|か)*$/
const genericGuide = /^(?:くりち(?:の|は|って)?)?(?:おいしい|美味しい|おすすめの)?(?:食べ方|食べ(?:頃|ごろ)|解凍(?:方法|の仕方)?|(?:どう(?:やって)?|どんなふうに)食べ(?:る|ます)|どう食べたら(?:いい|良い))(?:は|の|って|どう|かな|なん|ですか|ますか|教えて|ください|か)*$/
const continuesTopic = /^(?:それ|その(?:商品|味|種類)?|あれ|さっきの|先ほどの|じゃあ|では|ちなみに|ほかに|他に|他の味|ほかの味)/
const genericMenu = /^(?:くりち(?:の|は)?|めにゅー(?:の|は)?|(?:初めて|はじめて)(?:食べる|買う|なら|の人)?(?:なら|は)?)?(?:どんな|どの|何|いちおし|おすすめの)?(?:味|おすすめ|めにゅー|どれ|何)(?:の|は|が|ある|いい|良い|何|どれ|教えて|ください|ですか|か)*$/

/** @param {string} question @param {readonly string[]} terms */
function includedTerms(question, terms) {
  const matches = terms.filter((term) => question.includes(term))
  return matches.filter((term) => !matches.some((other) => other !== term && other.includes(term)))
}

/** @param {string} term @param {string} value */
function matchesTerm(term, value) {
  if (value.includes(term)) return true
  if (term === 'なっつ') return /あーもんど|くるみ|ぴーなっつ|へーぜるなっつ/.test(value)
  if (term === 'まろん') return value.includes('栗')
  if (term === '栗') return value.includes('まろん')
  return false
}

/**
 * Index the official documents once and return a synchronous browser search function.
 * @template {Document} T
 * @param {readonly T[]} documents
 * @returns {(question: string, previousQuestion?: string, limit?: number) => T[]}
 */
export function createIndex(documents) {
  const entries = documents.map((document) => ({
    document,
    title: normalize(document.title),
    keywords: document.keywords.map(normalize),
    body: normalize(document.text)
  }))
  const productNames = [...new Set(entries
    .filter(({ document }) => ['メニュー', 'ギフト'].includes(document.category))
    .map(({ title }) => title)
    .filter((title) => title.length >= 2))]
  const topics = [...new Set([...families, ...features, ...productNames])]

  /** @typedef {typeof entries[number]} Entry */
  /** @param {Entry} entry @param {string} term @returns {number} */
  function relevance({ title, keywords, body }, term) {
    if (title === term) return 8
    if (matchesTerm(term, title)) return 6
    if (keywords.some((keyword) => matchesTerm(term, keyword))) return 4
    return matchesTerm(term, body) ? 2 : 0
  }

  /** @param {string} question @param {string} previousQuestion @param {number} limit */
  return function search(question, previousQuestion = '', limit = 3) {
    const current = normalize(question)
    const previous = normalize(previousQuestion)
    if (!current || otherTopics.test(current) || !(limit >= 1)) return []

    /** @param {(entry: Entry) => number} score */
    const results = (score) => entries.map((entry) => ({ entry, points: score(entry) }))
      .filter(({ points }) => points > 0)
      .sort((a, b) => b.points - a.points)
      .slice(0, limit)
      .map(({ entry }) => entry.document)

    for (const match of question.normalize('NFKC').matchAll(/([ァ-ヺー]{2,})味/g)) {
      if (!entries.some(entry => relevance(entry, normalize(match[1])))) return []
    }
    const currentTerms = includedTerms(current, topics)
    const previousFamilies = includedTerms(previous, families)
    const inherited = continuesTopic.test(current)
    const stripped = current
      .replace(/^(?:じゃあ|では|ちなみに)/, '')
      .replace(/^(?:それ|その商品|あれ|さっきの|先ほどの)(?:の|は|って)?/, '')
    const namedStore = namedStoreQuery.exec(stripped)?.[1]
    const shopSubject = (shopQuery.exec(stripped) ?? purchaseQuery.exec(stripped))?.[1] ?? namedStore
    const followUpPlace = (shopQuery.test(previous) || purchaseQuery.test(previous))
      ? /^(?:(.+?)に(?:も|は)(?:ある|あります|買える)|(.+?)(?:は|では)(?:どう(?:です)?|ある|買える)?)(?:の|か)?$/.exec(stripped)?.slice(1).find(Boolean)
      : undefined
    if (shopSubject !== undefined || followUpPlace !== undefined) {
      const subject = (shopSubject ?? followUpPlace ?? '')
        .replace(/^(?:くりち|うーぴー|くりーむちーずばーがー)(?:は|を|の)?/, '')
        .replace(/(?:の|から|で|に)$/, '')
      const place = /^(?:|公式|取扱|近く|近所|実際|実|おんらいん|ねっと|通販|お取り寄せ)$/.test(subject)
        ? ''
        : subject.replace(/(?:都|府|県|市)$/, '')
      const online = /おんらいん|ねっと|通販|取り寄せ/.test(current)
      return results((entry) => {
        if (entry.document.category !== 'お店') return 0
        if (namedStore !== undefined && !entry.title.includes(stripped.includes('本店') ? '本店' : '支店')) return 0
        if (place) return place.length >= 2 && entry.title.includes(place) ? relevance(entry, place) : 0
        if (online) return relevance(entry, 'おんらいん') || relevance(entry, '通販')
        if (/^(?:くりちの)?取扱(?:店|店舗)(?:での購入|一覧)/.test(entry.title)) return 8
        return relevance(entry, 'おんらいん') ? 2 : 0
      })
    }
    // A store-shaped question with an unrecognized subject must not drift into menu results.
    if (/お店|店舗|販売店|売り場/.test(current)) return []

    if (eatingIntent.test(current)) {
      const family = includedTerms(current, families)[0]
        ?? (/くっきーさんど/.test(current) ? 'うーぴー' : undefined)
        ?? (genericGuide.test(stripped) ? previousFamilies[0] : undefined)
      if (!family && !currentTerms.length && !genericGuide.test(stripped) && !/^とーすたー(?:で|を)(?:使う|温める|焼く)/.test(stripped)) return []
      const subject = family ?? 'くりーむちーずばーがー'
      if (/とーすたー|とーすと|焼き方|温め方/.test(stripped)) {
        if (family && family !== 'くりーむちーずばーがー' && family !== 'ふわもち') return []
        return results((entry) => entry.document.category === '食べ方' ? relevance(entry, 'とーすたー') : 0)
      }
      return results((entry) => {
        if (entry.document.category !== '食べ方' || !/食べ方/.test(entry.title)) return 0
        return relevance(entry, subject)
          || (subject === 'ふわもち' || subject === 'nyくりち' || subject === 'のーまる' ? relevance(entry, 'くりーむちーずばーがー') : 0)
      })
    }

    const character = characters.find((name) => stripped.includes(name))
      ?? (inherited ? characters.find((name) => previous.includes(name)) : undefined)
    if (character && /^(?:くりちちゃん|はりちくん|くりちどろぼう)?(?:は|って|の)?(?:名前|誰|だれ|何者|なにもの|何|なに|どんな(?:子|きゃら(?:くたー)?))?(?:という|なの|なん|ですか|か|とは|教えて|ください)*$/.test(stripped)) {
      return results((entry) => entry.document.category === 'キャラクター' && entry.title.startsWith(character)
        ? relevance(entry, character) + (entry.title.includes('どんな') ? 4 : 0)
        : 0)
    }
    if (/^(?:自己紹介|(?:あなた|君|きみ)(?:は|って)?(?:誰|だれ)|(?:くりち|kurichi)(?:(?:は|って)?(?:何|なに|どんな(?:お菓子|すいーつ|ぶらんど))|とは|について|の(?:由来|歴史|発祥|始まり|はじまり)(?:は)?|))(?:(?:を)?して|を|教えて|なの|なん|ですか|ください)*$/.test(stripped)) {
      const introduction = /自己紹介|あなた|君|きみ/.test(stripped)
      return results((entry) => entry.document.category === (introduction ? 'キャラクター' : 'ブランド')
        ? relevance(entry, introduction ? 'くりちちゃん' : 'くりち')
        : 0)
    }

    if (/^うーぴー(?:くりち)?(?:とは|って(?:何|なに|どんな(?:お菓子|すいーつ)))(?:なの|なん|ですか)*$/.test(stripped)) {
      return results((entry) => entry.document.category === 'メニュー' && /^うーぴー(?:くりち)?とは$/.test(entry.title) ? 8 : 0)
    }

    if (comparison.test(current)) {
      if (currentTerms.length < 2) return []
      const series = includedTerms(current, families)
      if (series.length === 2) {
        const shared = currentTerms.filter(term => !series.includes(term))
        const pairs = series.flatMap(name => results(entry => {
          if (!entry.document.id.startsWith('product-') || !entry.title.includes(name)) return 0
          if (!shared.length || !shared.every(term => relevance(entry, term))) return 0
          return shared.reduce((sum, term) => sum + relevance(entry, term), 0)
        }).slice(0, 1))
        if (pairs.length === 2) return pairs.slice(0, limit)
      }
      return results((entry) => {
        if (!['ブランド', 'メニュー', '食べ方'].includes(entry.document.category)) return 0
        const scores = currentTerms.map((term) => relevance(entry, term))
        if (!scores.every(Boolean)) return 0
        return scores.reduce((sum, score) => sum + score) + (comparison.test(entry.title) ? 6 : 0)
      })
    }

    const gift = /ぎふと|贈り物|手土産|誕生日|お祝い|差し入れ|ぷれぜんと|詰め合わせ|せっと/.test(stripped)
    if (/が(?:ない|入っていない|入ってない)|なし(?:の|で)|抜き(?:の|で)|のない(?:商品|もの|味)/.test(current)) return []
    const ingredients = /^(.*?)(?:を使(?:った|う)|が入(?:った|っている|ってる)|入りの)(?:商品|もの|味|めにゅー)/.exec(stripped)?.[1]
    if (ingredients?.split(/と|および|及び/).some((part) => !includedTerms(part, topics).length)) return []
    const followUpMenu = genericMenu.test(stripped) || /^(?:他|ほか)(?:に|の味)?(?:ある|は|も|を教えて)?(?:か|ですか)?$/.test(stripped)
    const terms = currentTerms.length || !followUpMenu ? currentTerms : includedTerms(previous, topics)
    if (!terms.length && !gift && !genericMenu.test(stripped)) return []
    return results((entry) => {
      if (gift) {
        if (entry.document.category !== 'ギフト') return 0
        if (entry.document.id === 'gift-box' && !terms.length) return 10
      } else if (entry.document.category !== 'メニュー') {
        return 0
      }
      if (comparison.test(entry.title)) return 0
      if (!terms.length) {
        return relevance(entry, gift ? 'ぎふと' : 'おすすめ')
      }
      const scores = terms.map((term) => relevance(entry, term))
      return scores.every(Boolean) ? scores.reduce((sum, score) => sum + score) : 0
    })
  }
}
