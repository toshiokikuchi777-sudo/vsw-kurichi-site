// Local answers when the live service can't be reached. No generated facts.
const menu = { title: 'メニュー全30品', url: '/menu/' }
const shop = { title: '公式ショップ', url: '/shop.html' }
const stores = { title: '取扱店舗一覧', url: '/original.html#shop' }
const eat = { title: 'バーガーの食べ方', url: '/how-to-eat.html' }
const woopee = { title: 'ウーピーの食べ方', url: '/#enjoy' }
const help = { title: 'お問い合わせ', url: '/original.html#contact' }
const characters = { title: 'キャラクター図鑑', url: '/characters/' }
const answer = (pose, answer, ...sources) => ({pose, answer, sources})

export function faq(text) {
  const q = text.normalize('NFKC')
  if (/アレル|成分|材料|小麦|卵|乳|ナッツ|くるみ|妊|お酒|アルコール|安全|大丈夫|期限|放置|再冷凍|保存/.test(q))
    return answer(2, '商品ごとに表示が違うよ。手元のパッケージを確認して、不明な点は食べる前に販売店かVswに確認してね。', help)
  if (/買|売|通販|店舗|取り扱|取扱|送料|値段|いくら|在庫|価格|注文|購入/.test(q))
    return answer(7, 'お取り寄せは公式ショップから。近くのお店は取扱店舗一覧を見てね。在庫やお値段は購入先に確認してね。', shop, stores)
  if (/食べ方|解凍|温め|トースタ/.test(q))
    return answer(5, 'ウーピーは少し解凍すると、アイスサンドのような口どけを楽しめるよ。クリームチーズバーガーの食べ方も紹介しているよ！', woopee, eat)
  if (/おすすめ|初めて|どの味|フレーバー/.test(q))
    return answer(6, '初めてなら、いちごソースがとろけるふわもちのいちごはどう？ クッキー派ならウーピーのプレーンがおすすめだよ。', menu)
  if (/キャラ|ハリチ|クリチちゃん/.test(q))
    return answer(8, 'わたしはクリチちゃん！ ハリチくんとわたしのポーズを図鑑で見てみてね。', characters)
  if (/クリチって|クリチとは|発祥|生まれ/.test(q))
    return answer(1, 'ニューヨークで出会ったクリームチーズのおいしさをヒントに、大阪・池田で生まれた冷凍スイーツだよ。', { title: 'ブランドストーリー', url: '/original.html#story' }, menu)
  return answer(2, '今は詳しく答えられないよ。公式メニューやお店のページも見てみてね。', menu, shop, help)
}
