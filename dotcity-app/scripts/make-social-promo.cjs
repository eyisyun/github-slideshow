// Short 9:16 promo videos for TikTok / Instagram Reels / YouTube Shorts, rendered from the built app (www/) with a manual clock and
// encoded with ffmpeg (silent: pick a trending track in the app when posting).
//   node scripts/make-social-promo.cjs <eras|festivals|life|watch|seasons|history|christmas|googleplay|rescue|joseon|timelapse> [ko|en]   ->   store/promo/dotcity-<video>-<lang>.mp4
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
// PREVIEW=iphone|ipad renders an App Store app preview instead: 886x1920 / 1200x1600 portrait, 30 fps, with a silent stereo track
// (App Store Connect wants one), into store/preview/.
const VID = process.argv[2] || 'eras', LANG = process.argv[3] || 'ko', PV = process.env.PREVIEW || '', FPS = PV ? 30 : 24;
const VIEW = PV === 'ipad' ? { w: 600, h: 800, dpr: 2, W: 1200, H: 1600 } : PV ? { w: 360, h: 780, dpr: 886 / 360, W: 886, H: 1920 } : { w: 360, h: 640, dpr: 3, W: 1080, H: 1920 };
const OUT = path.join(require('os').tmpdir(), `sframes_${VID}_${LANG}`);
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT);
const ko = LANG === 'ko';
// a scene: [era, night, setup, caption, seconds, zoom0, zoom1, [dx0,dy0], [dx1,dy1]] (camera offsets from the town centre, world px)
const VIDEOS = {
  eras: { badge: ko ? '혼자 만든 픽셀 도시 게임' : 'A pixel city game, made solo', scenes: [
    [0, 0, '', ko ? '모닥불 곁 움집 몇 채가' : 'A few huts by a campfire', 2.6, 5, 4.4, [0, 10], [0, 0]],
    [1, 0, '', ko ? '초가 마을이 되고' : 'become a thatched village', 2.4, 4.4, 4, [-20, 0], [20, -6]],
    [2, 0, '', ko ? '한옥 마을로 자라고' : 'grow into a hanok town', 2.4, 4, 3.6, [10, 0], [-10, -8]],
    [3, 0, '', ko ? '벽돌 도시를 지나' : 'turn into a brick city', 2.4, 3.6, 3.3, [0, 0], [0, -14]],
    [4, 1, '', ko ? '불빛 가득한 대도시' : 'a city of lights', 2.6, 3.4, 3, [-16, 0], [16, -10]],
    [5, 1, '', ko ? '네온 미래 도시까지!' : 'all the way to a neon future!', 2.8, 3.2, 2.7, [0, 0], [0, -16]]],
    end: ko ? ['석기시대부터 미래까지\n나만의 픽셀 도시', 'App Store에서 무료'] : ['From the Stone Age to the future\nyour own pixel city', 'Free on the App Store'] },
  festivals: { badge: ko ? 'NEW 업데이트' : 'NEW UPDATE', scenes: [
    [4, 1, 'fest:firework', ko ? '밤하늘에 불꽃 축제 🎆' : 'Fireworks over the city 🎆', 3.4, 4, 3.4, [0, -10], [0, -24]],
    [2, 1, 'fest:lantern', ko ? '연등이 떠오르는 연등회' : 'Lanterns drift up at the Lantern Festival', 3.2, 4.4, 4, [-10, 0], [10, -14]],
    [3, 0, 'fest:expo', ko ? '알록달록 풍선 축제' : 'A sky of balloons', 3, 5.4, 5, [10, 0], [-6, -14]],
    [2, 0, 'fest:kite', ko ? '설날엔 연날리기' : 'Kites for the New Year', 3, 5, 4.6, [0, 0], [0, -16]],
    [4, 1, 'fest:xmas', ko ? '크리스마스엔 반짝반짝 ✨' : 'Christmas lights everywhere ✨', 3.2, 4.4, 4, [10, 0], [-10, -8]]],
    end: ko ? ['시대마다 다른 축제가 열려요', 'App Store에서 무료'] : ['Every era has its festival', 'Free on the App Store'] },
  life: { badge: ko ? 'NEW 업데이트' : 'NEW UPDATE', scenes: [
    [4, 0, 'build', ko ? '크레인이 움직이는 도시' : 'Cranes swing as the city grows', 3.4, 4.2, 3.6, [0, -6], [0, -20]],
    [4, 0, 'quake', ko ? '지진이 와도…' : 'When an earthquake hits…', 2.8, 3.6, 3.6, [0, -4], [0, -4]],
    [4, 0, 'rebuild', ko ? '힘을 모아 다시 일어서요' : 'the town pulls together and rebuilds', 3, 3.6, 4.2, [0, -4], [0, -12]],
    [4, 0, 'decor', ko ? '분수와 시계탑으로 꾸미고' : 'Decorate with fountains and clock towers', 3.4, 5.2, 4.6, [24, -10], [8, -20]],
    [4, 1, 'postcard', ko ? '엽서로 만들어 친구에게!' : 'and send it as a postcard!', 3, 1, 1, [0, 0], [0, 0]]],
    end: ko ? ['살아 움직이는 나만의 픽셀 도시', 'App Store에서 무료'] : ['A pixel city that comes alive', 'Free on the App Store'] },
  watch: { badge: ko ? 'NEW 업데이트' : 'NEW UPDATE', scenes: [
    [4, 0, 'scout', ko ? '누군가 당신의 도시를<br>지켜보고 있다…' : 'Something is watching<br>your city…', 5.8, 4.8, 4.4, [0, -66], [0, -60], 1.2],
    [0, 0, '', ko ? '석기시대 움집 마을이' : 'From a Stone Age village', 2.2, 5, 4.4, [0, 10], [0, 0]],
    [5, 1, '', ko ? '네온 사이버펑크 도시로!' : 'to a neon cyberpunk city!', 2.8, 3.2, 2.7, [0, 0], [0, -16]],
    [3, 0, 'squid', ko ? '깊은 바다에선…' : 'And deep in the sea…', 4.6, 7, 6.4, [0, -2], [0, -6], 2.3],
    [3, 0, 'whale', ko ? '고래가 숨을 쉬어요 🐋' : 'a whale comes up for air 🐋', 4.8, 6.4, 6, [0, 0], [-6, -4], 2.4]],
    end: ko ? ['바다 괴물부터 외계 손님까지\n살아 있는 나만의 픽셀 도시', 'App Store에서 무료'] : ['Sea monsters, alien visitors\nand a pixel city that lives', 'Free on the App Store'] },
  seasons: { badge: ko ? 'NEW 업데이트' : 'NEW UPDATE', scenes: [
    [4, 0, 'dusk', ko ? '해가 지면<br>불이 하나씩 켜지고' : 'As the sun goes down<br>the lights come on one by one', 5.2, 3.6, 3.1, [0, -6], [0, -18]],
    [4, 0, 'rush', ko ? '퇴근길 차들은<br>전조등을 켜요' : 'Cars head home<br>with their headlights on', 3.6, 5, 4.4, [0, 0], [0, -6]],
    [2, 0, 'spring', ko ? '봄이면 벚꽃이 피고 🌸' : 'Cherry blossom in spring 🌸', 3.6, 3.8, 3.4, [10, 0], [-10, -10]],
    [4, 0, 'rain', ko ? '비 오는 날엔<br>우산을 쓰고 ☔' : 'Umbrellas out<br>on rainy days ☔', 3.4, 5.4, 5, [0, -4], [0, -8]],
    [4, 0, 'autumn', ko ? '가을엔 단풍이<br>하나둘 물들어요 🍁' : 'Autumn colours<br>creep across town 🍁', 5, 3.4, 3, [0, 0], [0, -14]],
    [4, 1, 'winter', ko ? '겨울밤엔 눈이 내려요 ❄' : 'Snow falls on winter nights ❄', 3.8, 3.8, 3.4, [0, -4], [0, -16]]],
    end: ko ? ['하루가 흐르고 계절이 바뀌는\n살아 있는 픽셀 도시', 'App Store에서 무료'] : ['Days pass and seasons turn\nin a pixel city that lives', 'Free on the App Store'] },
  // 1.1.1: Korean history comes alive, Stone Age to Dynasty. 't:<test>:<seed>' scenes start a fresh game of that era from a fixed seed
  // and run the feature's own test, which places it and turns the camera to it
  history: { badge: ko ? 'NEW 업데이트' : 'NEW UPDATE', flash: 1, scenes: [
    [2, 1, 'b:landmarkTest', ko ? '한국사를 따라 키우는<br>나만의 픽셀 도시' : 'Build a pixel city<br>through Korean history', 3, 7.2, 5.6, [0, -10], [0, -16]],
    [0, 0, 't:huntTest:11', ko ? '석기시대 사슴 사냥부터' : 'From deer hunts in the Stone Age', 2.4, 6.2, 5.4, [0, 0], [0, -6]],
    [1, 0, 't:oxTest:21', ko ? '황금 논길을 달리는<br>청동기 소달구지' : 'Bronze Age ox carts<br>past golden paddies', 2.6, 6.4, 5.6, [-8, 0], [8, -6]],
    [1, 0, 't:dolTest:31', ko ? '다 같이 영차!<br>고인돌 세우기' : 'All together, heave!<br>Raise a dolmen', 2.8, 7, 6.2, [0, -4], [0, -8]],
    [1, 1, 't:jcTest:41', ko ? '불꽃 아래 제천 축제' : 'A harvest festival by firelight', 2.6, 6, 5.2, [0, -8], [0, -14]],
    [2, 0, 'b:jangTest', ko ? '장날엔 흥정 한판' : 'Haggle on market day', 2.6, 7, 6.2, [0, -2], [0, -8]],
    [2, 0, 't:dnTest:61', ko ? '단오엔 그네 타고<br>씨름 한판!' : 'Swings and wrestling<br>at the Dano festival', 2.8, 5.6, 4.8, [0, -6], [0, -12]],
    [2, 0, 't:naruTest:23757', ko ? '나룻배 타고 강 건너기 ⛵' : 'Ferry across the river ⛵', 2.8, 6.2, 5.4, [0, 0], [0, -8]],
    [2, 0, 't:discTest:81', ko ? '발견할 때마다<br>새 작업장이 열려요' : 'Every discovery<br>opens a new workshop', 2.8, 5, 4.2, [-30, 0], [30, -6]],
    [2, 1, 'b:landmarkTest', ko ? '횃불 밝힌 궁궐까지!' : 'All the way to a palace by torchlight!', 3.4, 6.4, 3.4, [0, -12], [0, -2]]],
    end: ko ? ['석기시대부터 왕조까지\n살아 숨 쉬는 픽셀 마을', 'App Store에서 무료'] : ['From the Stone Age to the Dynasty\na pixel town that lives', 'Free on the App Store'] },
  // December: the Christmas lights that follow every roof, in each age, snow, the lights coming on at dusk, the tree and snowman
  // Launch on Google Play: the age journey, a festival, the scout craft and the December tree plaza, ending on both stores
  googleplay: { badge: ko ? '🎉 Google Play 출시' : '🎉 Now on Google Play', scenes: [
    [5, 1, 'xmas', ko ? '도트시티,<br>이제 안드로이드에서도!' : 'Dot City<br>is now on Android!', 3, 3.4, 3, [0, -4], [0, -14]],
    [0, 0, '', ko ? '모닥불 곁 움집 몇 채가' : 'A few huts by a campfire', 2.4, 5, 4.4, [0, 10], [0, 0]],
    [2, 0, '', ko ? '한옥 마을로 자라고' : 'grow into a hanok town', 2.2, 4, 3.6, [10, 0], [-10, -8]],
    [4, 1, 'xmas', ko ? '불빛 가득한 대도시를 지나' : 'then a city of lights', 2.4, 3.6, 3.2, [-12, 0], [12, -10]],
    [5, 1, '', ko ? '네온 미래 도시까지!' : 'all the way to a neon future!', 2.6, 3.2, 2.7, [0, 0], [0, -16]],
    [4, 1, 'fest:firework', ko ? '시대마다 열리는 축제 🎆' : 'A festival in every age 🎆', 3, 4, 3.4, [0, -10], [0, -24]],
    [4, 0, 'scout', ko ? '가끔은 외계 손님도…🛸' : 'and the odd alien visitor… 🛸', 4.6, 4.8, 4.4, [0, -66], [0, -60], 1.2],
    [4, 1, 'xtree', ko ? '12월엔 크리스마스 이벤트 🎄' : 'Christmas all December 🎄', 3, 6.4, 5.4, [0, -14], [0, -26]]],
    end: ko ? ['이제 Android에서도\n나만의 픽셀 도시를', 'Google Play · App Store 무료'] : ['Now on Android too\nbuild your own pixel city', 'Free on Google Play and the App Store'] },
  // December, age by age: Stone Age to the future, each town in its own Christmas lights, then the tree and snowman
  christmas: { badge: ko ? '🎄 12월 한정' : '🎄 December only', scenes: [
    [5, 1, 'xmas', ko ? '1만 년의 크리스마스 🎄' : '10,000 years of Christmas 🎄', 2.6, 3.4, 3, [0, -4], [0, -14]],
    [0, 0, 'xdusk', ko ? '기원전 8000년,<br>눈 내리는 석기시대…' : '8000 BC.<br>Snow on the Stone Age…', 3.4, 5.6, 4.9, [0, 6], [0, -2]],
    [0, 1, 'xmas', ko ? '움집엔 솔잎 화환과 등불' : 'Pine garlands and oil lamps', 2.6, 5.6, 5.1, [0, -2], [4, -8]],
    [1, 1, 'xmas', ko ? '청동기시대,<br>초가지붕에 반짝반짝' : 'Bronze Age.<br>Twinkling thatched roofs', 2.8, 5.2, 4.6, [-6, 0], [6, -8]],
    [2, 1, 'xmas', ko ? '왕조시대,<br>한옥 마을의 청사초롱' : 'The kingdom age.<br>Lanterns in the hanok village', 2.8, 5, 4.4, [8, 0], [-6, -10]],
    [3, 1, 'xmas', ko ? '근대,<br>벽돌 거리의 꼬마전구' : 'Modern times.<br>Fairy lights on brick streets', 2.8, 4.6, 4.1, [0, 4], [0, -8]],
    [4, 1, 'xmas', ko ? '현대,<br>빌딩마다 크리스마스 전구' : 'Today.<br>Lights on every tower', 2.8, 4, 3.5, [0, -6], [0, -16]],
    [5, 1, 'xmas', ko ? '그리고 미래,<br>네온으로 빛나는 성탄절 ✨' : 'And the future.<br>A neon Christmas ✨', 3, 3.6, 3.1, [0, 0], [0, -14]],
    [4, 1, 'xtree', ko ? '트리와 눈사람은<br>12월에만 지을 수 있어요 ⛄' : 'Trees and snowmen,<br>only in December ⛄', 3.4, 6.4, 5.4, [0, -14], [0, -26]]],
    end: ko ? ['석기시대부터 미래까지,\n크리스마스로 물드는 픽셀 도시', '지금 무료로 시작해 보세요'] : ['From the Stone Age to the future\na pixel city in Christmas lights', 'Free to play now'] },
  // city life: the fire engine, a plane landing, the billboard tower at night
  rescue: { badge: ko ? 'NEW 업데이트' : 'NEW UPDATE', scenes: [
    [3, 0, 'x:fire', ko ? '불이 났다! 🔥<br>소방차 출동' : 'Fire! 🔥<br>Engines on the way', 4.4, 6.2, 5.6, [0, -30], [0, -34]],
    [4, 0, 'x:air', ko ? '하늘길이 열리면<br>비행기가 내려와요 ✈' : 'Open an airport<br>and the planes come in ✈', 4.4, 4, 3.6, [0, 0], [10, -6]],
    [4, 1, 'x:ad', ko ? '밤이면 번쩍이는<br>광고판 빌딩' : 'Billboard towers<br>light up the night', 3.4, 3.8, 3.3, [0, 14], [0, -4]]],
    end: ko ? ['불 끄고, 비행기 띄우고\n살아 움직이는 픽셀 도시', 'App Store · Google Play 무료'] : ['Fight fires, fly planes\nin a pixel city that lives', 'Free on the App Store and Google Play'] },
  // Dynasty life: the village school at break time (제기), grandma at the jar terrace, the constables at the watch house, the river port porter, a magpie on a 솟대
  joseon: { badge: ko ? '왕조시대 사람들' : 'Dynasty life', scenes: [
    [2, 0, 'd:school', ko ? '서당에선 글 읽다가<br>쉬는 시간엔 제기차기' : 'Lessons, then jegi<br>at the village school', 4.2, 9, 8, [0, -18], [0, -22]],
    [2, 0, 'd:jang', ko ? '할머니는 장독 뚜껑을<br>살짝 열어 보시고' : 'Grandma lifts the lid<br>on the soy jars', 4.6, 11, 10, [0, -14], [0, -16]],
    [2, 0, 'd:podo', ko ? '포도청 앞은<br>포졸이 지키고' : 'Constables guard<br>the watch house', 3.4, 10, 9, [0, -16], [0, -20]],
    [2, 0, 'd:port', ko ? '포구엔 지게 진 짐꾼과<br>황포돛배 ⛵' : 'Porters and sails<br>at the river port ⛵', 4.4, 7, 6.2, [0, -6], [0, -12]],
    [2, 0, 'd:sotdae', ko ? '솟대 위엔<br>까치 한 마리' : 'And a magpie<br>on the spirit pole', 3.2, 11, 10, [0, -20], [0, -24]]],
    end: ko ? ['왕조시대 사람들이\n살아 숨 쉬는 픽셀 마을', 'App Store · Google Play 무료'] : ['A pixel village\nfull of Dynasty-age life', 'Free on the App Store and Google Play'] },
  // the same piece of land, camera fixed, from the Stone Age to the future: each age dissolves into the next while the view slowly pulls back
  timelapse: { badge: '', xfade: .55, scenes: [
    [0, 0, '', ko ? '이 땅은 1만 년 뒤<br>어떻게 될까?' : 'What will this land<br>look like in 10,000 years?', 2.6, 5.4, 5.1, [0, 4], [0, 4]],
    [0, 0, '', ko ? '<b>석기시대</b><br>기원전 8000년' : '<b>Stone Age</b><br>8000 BC', 1.9, 5.1, 4.8, [0, 4], [0, 4]],
    [1, 0, '', ko ? '<b>청동기시대</b><br>기원전 2000년' : '<b>Bronze Age</b><br>2000 BC', 1.9, 4.8, 4.5, [0, 4], [0, 4]],
    [2, 0, '', ko ? '<b>왕조시대</b><br>918년' : '<b>Dynasty</b><br>AD 918', 1.9, 4.5, 4.2, [0, 4], [0, 4]],
    [3, 0, '', ko ? '<b>근대</b><br>1900년' : '<b>Early modern</b><br>1900', 1.9, 4.2, 3.9, [0, 4], [0, 4]],
    [4, 0, '', ko ? '<b>현대</b><br>1990년' : '<b>Modern</b><br>1990', 1.9, 3.9, 3.6, [0, 4], [0, 4]],
    [5, 1, '', ko ? '<b>미래</b><br>2150년' : '<b>Future</b><br>2150', 3, 3.6, 3.2, [0, 4], [0, 4]]],
    end: ko ? ['같은 땅, 1만 년\n내 손으로 키우는 픽셀 도시', 'App Store · Google Play 무료'] : ['One piece of land, 10,000 years\nyour own pixel city', 'Free on the App Store and Google Play'] },
  preview: { badge: '', scenes: [   // App Store app preview: the most striking things first, quick cuts, no prices or store names
    [4, 0, 'dusk', ko ? '해가 지면<br>불이 하나씩 켜지는 도시' : 'A city where the lights<br>come on one by one', 3.4, 3.4, 3, [0, -6], [0, -18]],
    [0, 0, '', ko ? '움집 몇 채에서 시작해' : 'Start with a few huts', 1.7, 5, 4.6, [0, 10], [0, 2]],
    [2, 0, '', ko ? '한옥 마을을 지나' : 'grow a hanok town', 1.7, 4, 3.7, [10, 0], [-6, -8]],
    [5, 1, '', ko ? '네온 미래 도시까지!' : 'all the way to a neon future!', 2.4, 3.2, 2.8, [0, 0], [0, -16]],
    [4, 0, 'autumn', ko ? '계절이 흐르고 🍁' : 'Seasons turn 🍁', 3.2, 3.4, 3, [0, 0], [0, -14]],
    [2, 0, 'spring', ko ? '봄이면 벚꽃이 피고 🌸' : 'Cherry blossom in spring 🌸', 2.2, 3.8, 3.5, [10, 0], [-8, -8]],
    [4, 1, 'fest:firework', ko ? '축제의 밤 🎆' : 'Festival nights 🎆', 2.8, 4, 3.5, [0, -10], [0, -22]],
    [4, 1, 'winter', ko ? '눈 내리는 겨울밤 ❄' : 'Snowy winter nights ❄', 2.4, 3.8, 3.4, [0, -4], [0, -14]]],
    end: ko ? ['석기시대부터 미래까지\n나만의 픽셀 도시', '지금 시작해 보세요'] : ['From the Stone Age to the future\nyour own pixel city', 'Start building today'] },
}[VID];
(async () => {
  const b = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const ctx = await b.newContext({ viewport: { width: VIEW.w, height: VIEW.h }, deviceScaleFactor: VIEW.dpr, isMobile: true, hasTouch: true, locale: ko ? 'ko-KR' : 'en-US' });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('ERR', e.message));
  if (!['christmas', 'googleplay'].includes(VID)) await p.addInitScript(() => { const gm = Date.prototype.getMonth; Date.prototype.getMonth = function () { const m = gm.call(this); return m === 11 ? 4 : m; }; });   // no December lights outside the Christmas videos
  await p.goto('file://' + path.join(__dirname, '..', 'www', 'index.html'));
  await p.waitForFunction(() => { const b = document.getElementById('boot'); return b && b.hidden; }, null, { timeout: 60000 });
  await p.evaluate(() => { window.requestAnimationFrame = () => 0; simDay = () => {};   // a frozen town: no growth, outages or fires, just the life on it
    const st = document.createElement('style');
    st.textContent = `body>*:not(#view):not(#vig):not(#cap):not(#endc):not(#pcard):not(#xf){visibility:hidden!important}
 #xf{position:fixed;inset:0;width:100%;height:100%;z-index:5;pointer-events:none;image-rendering:pixelated}
 #cap{position:fixed;left:0;right:0;top:96px;text-align:center;z-index:99;font:34px/1.22 "Do Hyeon",sans-serif;color:#fff;
  text-shadow:0 3px 0 #141a30,0 -2px 0 #141a30,3px 0 0 #141a30,-3px 0 0 #141a30,0 6px 16px rgba(0,0,0,.55);padding:0 18px}
 #cap b{display:inline-block;margin-bottom:8px;font:18px "Do Hyeon",sans-serif;color:#1a1404;background:#ffcc4d;padding:4px 12px;border-radius:10px;text-shadow:none;box-shadow:0 3px 0 #a37a1a}
 #pcard{position:fixed;left:8%;right:8%;top:24%;z-index:98;opacity:0}#pcard img{width:100%;display:block;box-shadow:0 18px 40px rgba(0,0,0,.6);border-radius:4px}
 #endc{position:fixed;inset:0;z-index:100;background:radial-gradient(circle at 50% 38%,#2a3566,#141a30 70%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#fff;font-family:"Do Hyeon",sans-serif;text-align:center;opacity:0}
 #endc img{width:150px;height:150px;border-radius:34px;box-shadow:0 10px 30px rgba(0,0,0,.5)}
 #endc .t{font-size:54px;color:#ffcc4d;text-shadow:0 4px 0 #6a4a10}#endc .s{font-size:24px;white-space:pre-line;color:#d6dcf5;line-height:1.3}
 #endc .c{margin-top:14px;font-size:22px;background:#ffcc4d;color:#1a1404;padding:12px 26px;border-radius:14px;box-shadow:0 5px 0 #a37a1a}`;
    document.head.append(st); const c = document.createElement('div'); c.id = 'cap'; document.body.append(c); });
  const icon = 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, '..', 'ios', 'App', 'App', 'Assets.xcassets', 'AppIcon.appiconset', 'AppIcon-512@2x.png')).toString('base64');
  let n = 0, t = 1000, tapAt = null, tapF = -99; const shot = async () => { await p.screenshot({ path: `${OUT}/${String(n++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 }); };
  for (let k = 0; k < VIDEOS.scenes.length; k++) { if (process.env.ONLY && !process.env.ONLY.split(',').includes(String(k))) continue;   // ONLY=1,3 renders just those scenes (for checking)
    const xfPrev = VIDEOS.xfade && k > 0 ? await p.evaluate(() => { const v = document.getElementById('view'); try { return v.toDataURL('image/png'); } catch (e) { return null; } }) : null;   // dissolve from the last frame of the previous scene
    const [era, night, setup, cap, sec, z0, z1, [x0, y0], [x1, y1], evOff = 0] = VIDEOS.scenes[k];
    await p.evaluate(([era, night, setup]) => {   // the same town builder as the store screenshots, plus the scene's setup
      closeEra(); try { localStorage.clear(); } catch (e) {} window.__season = null; oxCarts = []; farmers = []; dolEv = null;
      if (setup.startsWith('r:')) { const [, fn, arg, sd0] = setup.split(':'), R0 = Math.random; let sd = +sd0;   // 'r:<test>:<arg|->:<seed>': a test that builds its own town (fire, police, airport, billboard, relay station)
        Math.random = () => ((sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x80000000); if (fn === 'yeokTest') newGame('era' + era); window[fn](arg === '-' ? undefined : isNaN(+arg) ? arg : +arg); Math.random = R0; closeEra();
        document.querySelectorAll('.modal').forEach(m => m.hidden = true); W.wx = 0; W.wxEnd = Date.now() + 1e9; W.snow = 0; W.cm = 5; W.ct = 10; window.__season = [5, 10]; setTool('inspect'); setSpeed(1);
        dayMode = night ? 'night' : 'day'; W.tod = night ? 22 : 11; W.powered.fill(1); W.grid.fill(1); W.road.fill(1); if (cam.s < 3) cam.s = 3;
        const warm = fn === 'airTest' ? 6 : fn === 'fireTest' || fn === 'policeTest' ? 30 : 140; for (let i = 0; i < warm; i++) frame(performance.now() + i * 50);
        document.querySelectorAll('.toast').forEach(t => t.remove()); return; }
      if (setup.startsWith('t:')) { const [, fn, sd0] = setup.split(':'), R0 = Math.random; let sd = +sd0;
        Math.random = () => ((sd = (sd * 1103515245 + 12345) & 0x7fffffff) / 0x80000000); newGame('era' + era); Math.random = R0; closeEra();
        document.querySelectorAll('.modal').forEach(m => m.hidden = true); W.wx = 0; W.wxEnd = Date.now() + 1e9; W.snow = 0; W.cm = fn === 'jcTest' ? 8 : fn === 'oxTest' ? 9 : 5; W.ct = fn === 'oxTest' ? Math.round(CAL_T * .5) : 10; window.__season = [W.cm, W.ct]; W.month = W.cm; W.snow = 0; boats = []; naru = []; incidents.length = 0; setTool('inspect'); setSpeed(1);
        dayMode = night ? 'night' : 'day'; W.tod = night ? 22 : 11; { const mx = ERAS[era].maxL; for (let i = 0; i < N * N; i++) { const k = W.kind[i]; if (k >= K.RES && k <= K.IND) { W.level[i] = Math.max(1, (mx[k] || 1) - ((i * 7) % 3 === 0 ? 1 : 0)); W.build[i] = 0; } } recompute(); }
        cam.s = 4; window[fn](); const warm = fn === 'dolTest' || fn === 'oxTest' ? 24 : 140; for (let i = 0; i < warm; i++) frame(performance.now() + i * 50); W.snow = 0; [W.cm, W.ct] = window.__season; W.powered.fill(1); W.road.fill(1);
        document.querySelectorAll('.toast').forEach(t => t.remove()); return; }
      W = blankWorld(77); genTerrain(W); W.era = era; W.cm = 5; W.ct = 10;   // early summer unless the scene sets a season
      for (let i = 0; i < N * N; i++) if (Math.hypot(i % N - 32, (i / N | 0) - 32) < 14) { W.terrain[i] = 0; W.trees[i] = 0; } derive(W);
      const road = (x, y) => { if (inb(x, y) && W.terrain[idx(x, y)] !== 1 && W.kind[idx(x, y)] !== K.ROAD) placeRaw(K.ROAD, x, y); };
      const R = era === 0 ? 5 : 9;
      for (let c = 32 - R; c <= 32 + R; c++) for (let k = 32 - R; k <= 32 + R; k++) { if ((c - 32) % 4 === 0) road(c, k); if ((k - 32) % 4 === 0) road(k, c); }
      const civ = era === 0 ? [[K.FIREPIT, 31, 31], [K.FIREPIT, 34, 34]] : era < 3 ? [[K.WELL, 30, 30], [K.WELL, 34, 35]].concat(era === 2 ? [[K.PALACE, 33, 29]] : []) : [[K.COAL, 18, 30], [K.STADIUM, 33, 25], [K.TOWER, 34, 34], [K.FIRE, 30, 37]];
      for (const [k, x, y] of civ) placeRaw(k, x, y);
      const mx = ERAS[era].maxL;
      for (let y = 32 - R; y <= 32 + R; y++) for (let x = 32 - R; x <= 32 + R; x++) { const i = idx(x, y); if (W.kind[i] || W.terrain[i] === 1) continue; const d = Math.max(Math.abs(x - 32), Math.abs(y - 32));
        const k = x > 32 + R - 3 && y > 32 + R - 3 ? K.IND : d < 3 ? K.COM : (x * 3 + y) % 11 === 0 ? K.PARK : K.RES; placeRaw(k, x, y);
        if (k !== K.PARK) W.level[i] = Math.max(1, mx[k] - ((x * 7 + y * 3) % 2) - (d > R - 2 ? 1 : 0)); W.vari[i] = (x * 31 + y * 17) & 255; }
      if (setup === 'decor') {
        const deco = (L, x, y, r) => { clearTile(x, y); placeRaw(K.DECO, x, y); W.level[idx(x, y)] = L; W.vari[idx(x, y)] = r || 0; };
        for (const [x, y, L, r] of [[33,33,0],[34,33,7],[35,33,0],[33,34,7],[34,34,8],[35,34,7],[33,35,0],[34,35,4,1],[35,35,0],[30,34,9],[29,33,6,2],[31,33,0],[29,35,0],[31,35,6],[30,33,4],[30,35,4,2],[29,34,7],[31,34,7],
          [34,30,10],[33,29,11],[35,31,12],[33,31,7],[35,29,7],[34,29,0],[34,31,0],[33,30,0],[35,30,0]]) deco(L, x, y, r);
        for (let i = 0; i < N * N; i++) if (W.kind[i] >= K.RES && W.kind[i] <= K.IND && Math.hypot(i % N - 32, (i / N | 0) - 32) < 8) W.level[i] = Math.min(W.level[i], 2);
      }
      recompute(); for (let i = 0; i < N * N; i++) W.fire[i] = 0; W.powered.fill(1); W.grid.fill(1); W.road.fill(1);
      W.ev = { c: 0, nf: 1e9, nd: 1e9, fest: null, dis: null }; W.wx = 0; W.wxEnd = Date.now() + 1e9; W.snow = 0; W.month = 5; incidents.length = 0;
      if (setup.startsWith('fest:')) { W.ev.fest = { k: setup.slice(5), end: 1e9 }; festSrc = null; festFxs = []; if (setup === 'fest:xmas') { W.wx = 2; W.snow = 1; } }
      if (setup === 'build' || setup === 'rebuild') for (let i = 0; i < N * N; i++) if (isBld(i) && hash(i % N, i / N | 0, 5) < (setup === 'build' ? .14 : .1)) { W.build[i] = 99999; W.te[i] = era; }
      if (['spring', 'autumn', 'winter'].includes(setup)) for (let i = 0; i < N * N; i++) { const d = Math.hypot(i % N - 32, (i / N | 0) - 32); if (d >= 10.5 && d < 18 && !W.kind[i] && W.terrain[i] === 0) W.trees[i] = 1 + (i * 7) % 3; }   // woods round the town
      if (setup === 'spring') { W.cm = 3; W.ct = 10; }
      if (setup === 'rush' || setup === 'rain') for (let i = 0; i < N * N; i++) if (W.kind[i] >= K.RES && W.kind[i] <= K.IND && Math.hypot(i % N - 32, (i / N | 0) - 32) < 9) W.level[i] = Math.min(W.level[i], 2);   // low-rise so the street shows
      if (setup === 'winter') { xmasTest = true; W.cm = 11; W.ct = 10; W.snow = .8; W.wx = 2; }
      if (setup === 'xmas' || setup === 'xdusk' || setup === 'xtree') { xmasTest = true; W.cm = 11; W.ct = 10; W.snow = 1; W.wx = 2;
        for (let i = 0; i < N * N; i++) { const d = Math.hypot(i % N - 32, (i / N | 0) - 32); if (d >= 10.5 && d < 18 && !W.kind[i] && W.terrain[i] === 0) W.trees[i] = 1 + (i * 7) % 3; } }   // snowy woods round the town
      if (setup === 'xtree') { const deco = (L, x, y) => { clearTile(x, y); placeRaw(K.DECO, x, y); W.level[idx(x, y)] = L; };
        for (let y = 38; y <= 44; y++) for (let x = 38; x <= 44; x++) { W.trees[idx(x, y)] = 0; if (W.kind[idx(x, y)]) clearTile(x, y); }   /* a snowy clearing in the woods in front of the town */
        for (const [x, y, L] of [[41, 41, 25], [40, 42, 26], [42, 40, 26], [39, 39, 25], [43, 43, 25], [39, 43, 25], [43, 39, 25], [40, 40, 26], [42, 42, 26], [41, 39, 25], [39, 41, 26], [43, 41, 26], [41, 43, 25]]) deco(L, x, y);
        recompute(); W.powered.fill(1); W.grid.fill(1); W.road.fill(1); }
      if (setup === 'rain') { W.cm = 6; W.wx = 1; }
      cars = []; for (let k = 0; k < (setup === 'rush' || setup === 'rain' ? 240 : 140); k++) spawnCar(); buildTools(); setTool('inspect'); setSpeed(1);
      dayMode = night ? 'night' : 'day'; W.tod = night ? 22 : 11; document.querySelectorAll('.toast').forEach(t => t.remove());
      if (setup === 'dusk' || setup === 'rush' || setup === 'xdusk') { dayMode = 'auto'; W.tod = setup === 'rush' ? 19.6 : 17.2; }
      if (setup === 'autumn') { W.cm = 9; W.ct = 0; }
      for (let i = 0; i < 30; i++) frame(performance.now() + i * 40);
      if (setup.startsWith('d:')) { const ty = setup.slice(2), lot = (k, x, y) => { const z = sizeOf(k); for (let j = 0; j < z; j++) for (let i = 0; i < z; i++) clearTile(x + i, y + j); placeRaw(k, x, y); };   // Dynasty life on the promo town
        let at = null; window.__pickT = null; const fr = a => { const h = (p, n) => hash(a % N, a / N | 0, n); return h; };
        if (ty !== 'port') { for (let y = 33; y <= 35; y++) for (let x = 33; x <= 35; x++) clearTile(x, y);   // an open yard in front, so the roofs nearer the camera don't hide the people
          const deco = (L, x, y) => { placeRaw(K.DECO, x, y); W.level[idx(x, y)] = L; }; deco(0, 35, 35); if (ty !== 'school') deco(0, 35, 33); }
        if (ty === 'school') { lot(K.SCHOOL, 33, 33); at = [34, 34]; const a = idx(33, 33); window.__pickT = t0 => { for (let T = t0; T < t0 + 6e5; T += 500) { const q = (T / 1000 / 60 + hash(a % N, a / N | 0, 72)) % 1; if (q > .005 && q < .03) return T; } return t0; }; }
        if (ty === 'jang' || ty === 'sotdae') { placeRaw(K.DECO, 33, 34); W.level[idx(33, 34)] = ty === 'jang' ? 3 : 5; at = [33.5, 34.5]; const i = idx(33, 34);
          if (ty === 'jang') window.__pickT = t0 => { for (let T = t0; T < t0 + 6e5; T += 100) { const q = T / 1000 / 46 + hash(i % N, i / N | 0, 69), s = (q - (q | 0)) * 46; if (s > 1.4 && s < 1.6) return T; } return t0; }; }
        if (ty === 'podo') { lot(K.POLICE, 33, 34); at = [33.5, 34.5]; }
        if (ty === 'port') { let best = null, bd = 1e9; for (let y = 4; y < N - 5; y++) for (let x = 4; x < N - 5; x++) { let land = true, wet = 0; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) if (W.terrain[idx(x + i, y + j)] === 1) land = false;
            if (!land) continue; for (let j = -1; j <= 2; j++) for (let i = -1; i <= 2; i++) if ((i < 0 || i > 1 || j < 0 || j > 1) && W.terrain[idx(x + i, y + j)] === 1) wet++; const d = Math.hypot(x - 32, y - 32); if (wet >= 3 && d < bd) { bd = d; best = [x, y]; } }
          if (best) { lot(K.PORT, best[0], best[1]); W.te[idx(best[0], best[1])] = 2; at = [best[0] + 1, best[1] + 1]; } }
        for (let j = 0; j < N * N; j++) if (W.kind[j] && W.kind[j] !== K.ROAD && W.te[j] !== undefined && W.kind[j] >= K.COAL) W.te[j] = 2;
        recompute(); W.powered.fill(1); W.grid.fill(1); W.road.fill(1); if (at) { cam.x = (at[0] - at[1]) * 16; cam.y = (at[0] + at[1]) * 8; } window.__at = at; }
      if (setup.startsWith('x:')) { const ty = setup.slice(2), lot = (k, x, y) => { const z = sizeOf(k); for (let j = 0; j < z; j++) for (let i = 0; i < z; i++) clearTile(x + i, y + j); placeRaw(k, x, y); };   // rescue scenes on the promo town
        if (ty === 'theft') lot(K.POLICE, 34, 29); if (ty === 'med') lot(K.HOSP, 34, 29); if (ty === 'air') lot(K.AIRPORT, 43, 27); if (ty === 'ad') lot(K.AD, 33, 33);
        recompute(); W.powered.fill(1); W.grid.fill(1); W.road.fill(1);
        const src = { fire: K.FIRE, theft: K.POLICE, med: K.HOSP }[ty];
        if (src) { let st = -1; for (let j = 0; j < N * N; j++) if (W.kind[j] === src) { st = j; break; }
          let best = -1, bd = 0; for (let j = 0; j < N * N; j++) { if (!isBld(j) || W.kind[j] !== K.RES) continue; const d = Math.hypot(j % N - st % N, (j / N | 0) - (st / N | 0)); if (d > bd && d < 8 && d > 4 && isRoad(j % N + 1, j / N | 0) && stationPath(src, j)) { bd = d; best = j; } }
          if (ty === 'fire') { W.fire[best] = 14; fireTry.clear(); W.st.fires = 1; } else { incidents.length = 0; incidents.push({ i: best, t: 0, done: false, type: ty }); }
          window.__inc = best; const bx = best % N, by = best / N | 0, sx = st % N, sy = st / N | 0; const k = ty === 'fire' ? .5 : .8, mx = bx + (sx - bx) * (1 - k), my = by + (sy - by) * (1 - k); cam.x = (mx - my) * 16; cam.y = (mx + my) * 8; }
        if (ty === 'air') { const i = idx(43, 27); planes.clear(); planes.set(i, { ph: 'land', t: 0, u: -5, alt: planeCap(W.era), dir: 1, e: W.era }); cam.x = (43 - 27) * 16 - 70; cam.y = (43 + 27 + 5) * 8 - 10; }
        if (ty === 'ad') { cam.x = 0; cam.y = (33 + 33 + 1) * 8 - 50; } }
      if (setup.startsWith('b:')) { oxCarts = []; farmers = []; dolEv = null; naru = []; boats = []; window.__season = [W.cm, W.ct]; cam.s = 4; cam.x = 0; cam.y = 32 * 16 + 20; frame(performance.now()); if (setup === 'b:jangTest' || setup === 'b:dolTest') for (let i = 0; i < N * N; i++) { const x = i % N, y = i / N | 0, d = Math.max(Math.abs(x - 32), Math.abs(y - 32)); if (W.kind[i] === K.RES && d >= 2 && d <= 7 && hash(x, y, 13) < .3) clearTile(x, y); }
        recompute(); window[setup.slice(2)](); for (let i = 0; i < 140; i++) frame(performance.now() + 1200 + i * 50); W.powered.fill(1); W.grid.fill(1); W.road.fill(1); document.querySelectorAll('.toast').forEach(t => t.remove()); }
    }, [era, night, setup]);
    if (setup === 'postcard') {   // the postcard itself, made from a night view of the town, slides in over it
      const url = await p.evaluate(async () => { cam.s = 3; cam.x = 0; cam.y = 32 * 16 + 20; frame(performance.now()); const bl = await makePostcard();
        return await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(bl); }); });
      await p.evaluate(url => { const d = document.createElement('div'); d.id = 'pcard'; d.innerHTML = `<img src="${url}">`; document.body.append(d); }, url);
    }
    let F = Math.round(sec * FPS), cx0 = 0, cy0 = setup === 'xtree' ? 41 * 16 + 4 : 32 * 16 + 20;
    if (setup.startsWith('t:') || setup.startsWith('b:') || setup.startsWith('r:') || setup.startsWith('x:') || setup.startsWith('d:')) { [cx0, cy0] = await p.evaluate(() => [cam.x, cam.y]); t = await p.evaluate(() => performance.now() + 9000); }   // keep the scene's clock running forward from its warm-up
    if (setup.startsWith('d:')) await p.evaluate(() => { oxCarts = []; stepOx = () => {}; });   // no handcarts parking in front of the people
    if (setup.startsWith('d:')) t = await p.evaluate(t0 => window.__pickT ? window.__pickT(t0) : t0, t);   // start when the scene's people are out
    if (process.env.DBG) console.log(setup, await p.evaluate(() => JSON.stringify({ ox: oxCarts.length, farm: farmers.length, dol: !!dolEv, cm: W.cm, ct: W.ct, snow: W.snow, wx: W.wx, month: W.month, jang: jang ? jang.stalls.length : -1, cam: [cam.x | 0, cam.y | 0] })));
    if (setup === 'scout' || setup === 'squid' || setup === 'whale') {   // start the sky / sea visitor part-way through, and centre the camera on it
      const at = await p.evaluate(([setup, t, off, cx, cy]) => { seaNext = scoutNext = 1e15; seaEv = null; scoutEv = null; cam.s = 3; cam.x = cx; cam.y = cy; frame(t);
        if (setup === 'scout') { scoutSpawn(true); scoutEv.t0 = t - off * 1000; scoutEv.last = t; return [(scoutEv.x - scoutEv.y) * 16, (scoutEv.x + scoutEv.y) * 8]; }
        let best = null, bd = 1e9; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (seaDeep(x, y) < 6) continue; const d = Math.hypot(x - 32, y - 32); if (d < bd) { bd = d; best = [x, y]; } }
        if (!best || !seaSpawn(setup, best)) return null; seaEv.t0 = t - off * 1000; seaEv.last = t; return [(seaEv.x - seaEv.y) * 16, (seaEv.x + seaEv.y) * 8 - 4]; }, [setup, t, evOff, cx0, cy0]);
      if (!at) throw new Error('no deep water for ' + setup); [cx0, cy0] = at; }
    if (setup === 'rush' || setup === 'rain') {   // centre on a traffic-light crossing, or on someone walking in the rain
      const at = await p.evaluate(setup => { if (setup === 'rush') { for (let d = 0; d < 12; d++) for (let y = 32 - d; y <= 32 + d; y++) for (let x = 32 - d; x <= 32 + d; x++) if (hasSignal(x, y)) return [(x - y) * 16, (x + y) * 8 + 8]; return null; }
        const w = cars.filter(c => c.ped).sort((a, b) => Math.hypot(a.x - 32, a.y - 32) - Math.hypot(b.x - 32, b.y - 32))[0]; if (!w) return null; w.sp *= .5; return [(w.x - w.y) * 16, (w.x + w.y) * 8 + 4]; }, setup);
      if (at) [cx0, cy0] = at; }
    if (setup.startsWith('fest:') || setup === 'build' || setup === 'decor') {   // run the scene for a few seconds first so lanterns, balloons and cranes are already up
      await p.evaluate(([cx, cy, s, t]) => { cam.s = s; cam.x = cx; cam.y = cy; for (let i = 0; i < 160; i++) frame(t + i * 50); }, [cx0 + x0, cy0 + y0, z0, t]); t += 160 * 50; }
    for (let f = 0; f < F; f++) { const u = f / (F - 1), e = u * u * (3 - 2 * u); t += 1000 / FPS;
      if (setup === 'fest:firework' && f % 5 === 0) await p.evaluate(() => { const cols = ['#ff5f7a', '#ffd84a', '#5fe0ff', '#9aff6a', '#ffffff', '#c28bff'], lw = view.width / cam.s, lh = view.height / cam.s, c = cols[(Math.random() * 6) | 0];
        const x = X0 + lw * (.15 + .7 * Math.random()), y = Y0 + lh * (.3 + .3 * Math.random()); for (let k = 0; k < 32; k++) { const a = k / 32 * Math.PI * 2, sp = 20 + (k % 4) * 4; parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .8, life: 0, max: 1.6, sz: 1, kind: 'fw', c, g: 14 }); } });
      if (setup === 'dusk' || setup === 'xdusk') await p.evaluate(u => { W.tod = 17.2 + 5.4 * u; }, u);   // time-lapse from late afternoon to night
      if (setup === 'rush') await p.evaluate(() => { W.tod = 19.6; });
      if (setup === 'autumn') await p.evaluate(u => { const m = 9 + 1.5 * u; W.cm = Math.floor(m); W.ct = Math.round((m % 1) * CAL_T); }, u);   // September into October: the trees turn one by one
      if (setup === 'quake' && f === Math.round(F * .3)) await p.evaluate(() => { const ev = W.ev; ev.dis = { k: 'quake', ph: 'hit', t: 0, tiles: [], n: 0 }; disTick(ev.dis, ev); shakeT = 2.2; W.powered.fill(1); W.road.fill(1); });
      if (setup === 'rebuild' && f > F * .35 && f % 6 === 0) await p.evaluate(() => { const l = []; for (let i = 0; i < N * N; i++) if (W.build[i] > 9000) l.push(i); const i = l[(Math.random() * l.length) | 0];
        if (i != null) { W.build[i] = 0; dust(i % N + .5, (i / N | 0) + .5, '#d8cfc0'); } });
      if (f === Math.round(F * .42) && ['b:dolTest', 'b:jangTest', 't:naruTest:23757'].includes(setup)) tapAt = await p.evaluate(setup => {
          let fx, fy, txt;if (setup === 'b:dolTest' && dolEv) { fx = dolEv.fx; fy = dolEv.fy; dolEv.boost = 4; dolEv.taps++; dolEv.shout = 1; txt = L2('영차!', 'Heave!'); }
          else if (setup === 'b:jangTest' && jang && jang.stalls.length) { const st = jang.stalls[0]; fx = st.fx; fy = st.fy; txt = '+' + money(Math.max(5, Math.round(funGift() * .4))); }
          else if (naru.length) { const n = naru[0]; [fx, fy] = naruFerry(n); n.fare = false; txt = '+' + money(Math.max(3, Math.round(funGift() * .35))); }
          if (fx == null) return null; huntFx.push({ fx, fy, t: 0, txt }); for (let k = 0; k < 14; k++) parts.push({ x: (fx - fy) * 16, y: (fx + fy) * 8 - 10, vx: (Math.random() - .5) * 30, vy: -14 - Math.random() * 12, life: 0, max: 1, sz: 1, kind: 'fw', c: '#ffd84a', g: 26 });
          return [(fx - fy) * 16, (fx + fy) * 8 - 8]; }, setup), tapF = f;
      if (setup === 't:naruTest:23757' && f === 1) await p.evaluate(() => { if (naru.length) naru[0].fare = true; });
      if (setup === 't:dolTest:31' || setup === 't:oxTest:21') { const q = await p.evaluate(setup => { let o = null; if (setup === 't:dolTest:31') o = dolEv; else { o = oxCarts.filter(c => c.fx != null).sort((a, b) => Math.hypot(a.fx - 32, a.fy - 32) - Math.hypot(b.fx - 32, b.fy - 32))[0]; }
          return o ? [(o.fx - o.fy) * 16, (o.fx + o.fy) * 8] : null; }, setup); if (q) { if (f === 0) [cx0, cy0] = q; else { cx0 += (q[0] - cx0) * .2; cy0 += (q[1] - cy0) * .2; } } }
      if (xfPrev) await p.evaluate(([src, a]) => { let x = document.getElementById('xf'); if (!x) { x = document.createElement('img'); x.id = 'xf'; document.body.append(x); } if (x.dataset.src !== String(src.length)) { x.src = src; x.dataset.src = String(src.length); } x.style.opacity = a; x.style.display = a > 0 ? 'block' : 'none'; }, [xfPrev, Math.max(0, 1 - f / (VIDEOS.xfade * FPS))]);
      await p.evaluate(([tp, fl]) => { window.__tap = tp; window.__fl = fl; if (window.__season) { [W.cm, W.ct] = window.__season; W.snow = 0; } }, [tapAt && f - tapF < 14 && f >= tapF ? [tapAt[0], tapAt[1], (f - tapF) / 14] : null, VIDEOS.flash ? Math.max(0, 1 - f / 4) * .85 : 0]);
      await p.evaluate(([cx, cy, s, t, txt, a, pc]) => { cam.s = s; cam.x = cx; cam.y = cy; frame(t); const c = document.getElementById('cap'); c.innerHTML = txt; c.style.opacity = a; c.style.transform = `translateY(${(1 - a) * 10}px) scale(${.9 + .1 * Math.min(1, a * 1.4)})`;
        { let r = document.getElementById('tapr'); if (!r) { r = document.createElement('div'); r.id = 'tapr'; r.style.cssText = 'position:fixed;z-index:97;pointer-events:none;width:0;height:0'; r.innerHTML = '<i style="position:absolute;left:-26px;top:-26px;width:52px;height:52px;border-radius:50%;border:4px solid #fff;box-shadow:0 0 0 3px rgba(20,26,48,.5)"></i><b style="position:absolute;left:4px;top:6px;font:44px sans-serif">👆</b>'; document.body.append(r); }
          const tp = window.__tap; if (tp) { r.style.display = 'block'; r.style.left = ((tp[0] - cam.x) * cam.s / DPR + innerWidth / 2) + 'px'; r.style.top = ((tp[1] - cam.y) * cam.s / DPR + innerHeight / 2) + 'px'; const k = tp[2]; r.firstChild.style.transform = `scale(${.4 + k * 1.2})`; r.firstChild.style.opacity = 1 - k; r.lastChild.style.transform = `translate(${(1 - Math.min(1, k * 3)) * 10}px,${(1 - Math.min(1, k * 3)) * 14}px)`; } else r.style.display = 'none'; }
        { let fl = document.getElementById('flash'); if (!fl) { fl = document.createElement('div'); fl.id = 'flash'; fl.style.cssText = 'position:fixed;inset:0;z-index:96;background:#fff;pointer-events:none'; document.body.append(fl); } fl.style.opacity = window.__fl || 0; }
        const d = document.getElementById('pcard'); if (d) { d.style.opacity = pc; d.style.transform = `translateY(${(1 - pc) * 60}px) rotate(${-3 + pc * 1.5}deg)`; } },
        [cx0 + x0 + (x1 - x0) * e, cy0 + y0 + (y1 - y0) * e, setup === 'postcard' ? 3 : z0 + (z1 - z0) * e, t, (k === 0 && VIDEOS.badge ? `<b>${VIDEOS.badge}</b><br>` : '') + cap, Math.min(1, f / 6, (F - f) / 5), Math.min(1, f / 10)]);
      await shot(); }
    await p.evaluate(() => { const d = document.getElementById('pcard'); if (d) d.remove(); });
  }
  await p.evaluate(([icon, t, s, c]) => { document.getElementById('cap').style.opacity = 0; const d = document.createElement('div'); d.id = 'endc';
    d.innerHTML = `<img src="${icon}"><div class="t">${t}</div><div class="s">${s}</div><div class="c">${c}</div>`; document.body.append(d); }, [icon, ko ? '도트시티' : 'Dot City', VIDEOS.end[0], VIDEOS.end[1]]);
  for (let f = 0; f < Math.round(2.6 * FPS); f++) { await p.evaluate(a => { const d = document.getElementById('endc'); d.style.opacity = a; d.querySelector('img').style.transform = `scale(${.85 + .15 * a})`; }, Math.min(1, f / 8)); await shot(); }
  await b.close();
  const dst = PV ? path.join(__dirname, '..', 'store', 'preview', `dotcity-preview-${PV}-${LANG}.mp4`) : path.join(__dirname, '..', 'store', 'promo', `dotcity-${VID}-${LANG}.mp4`);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${OUT}/%05d.jpg`,
    ...(PV ? ['-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100', '-shortest', '-c:a', 'aac', '-b:a', '128k', '-vf', `scale=${VIEW.W}:${VIEW.H},setsar=1`, '-r', String(FPS)] : []),
    '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'slow', '-movflags', '+faststart', dst]);
  fs.rmSync(OUT, { recursive: true, force: true }); console.log('saved', dst, n, 'frames');
})();
