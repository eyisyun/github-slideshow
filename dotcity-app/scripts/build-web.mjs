// Builds www/ for Capacitor from the single game source (../dotcity/index.html).
// The game file is a full HTML page; this strips its document shell, rewraps it,
// swaps Google Fonts for the bundled copies, and adds the native-app glue.
import { readFile, writeFile, mkdir, rm, cp } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, '..', 'dotcity', 'index.html');
const www = join(root, 'www');

let game = await readFile(src, 'utf8');
const title = (game.match(/<title>([^<]*)<\/title>/) || [, '도트시티'])[1];
game = game
  .replace(/<!doctype html>\s*|<\/?html[^>]*>\s*|<\/?head>\s*|<\/?body>\s*|<meta charset="[^"]*">\s*/gi, '')
  .replace(/<title>[^<]*<\/title>\s*/, '')
  .replace(/<meta name="viewport"[^>]*>\s*/, '')
  .replace(/<link rel="preconnect"[^>]*>\s*/g, '')
  .replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>\s*/g, '');

// "시대 골라 시작" is a testing aid (it hands out late-era funds), so store builds leave it out.
// Keep it for device testing with: DOT_TEST=1 npm run sync
if (!process.env.DOT_TEST) {
  const before = game.length;
  game = game.replace(/\s*<h3 class="msub">[\s\S]*?<\/h3>\s*<div class="eras" id="mEras">[\s\S]*?<\/div>/, '');
  if (game.length === before) throw new Error('era picker markup not found; update build-web.mjs');
}

if (!existsSync(join(root, 'assets', 'fonts', 'fonts.css'))) {
  throw new Error('assets/fonts is missing. Run `npm run fonts` once with network access.');
}

// Preload the font files the loading screen needs (both languages) so its title never waits on them.
const bootText = '도트시티도시를 불러오는 중Dot CityLoading your city…';
const bootPreload = [...(await readFile(join(root, 'assets', 'fonts', 'fonts.css'), 'utf8')).matchAll(/@font-face\s*{([^}]*)}/g)]
  .map(m => m[1]).filter(b => /Do Hyeon/.test(b)).filter(b => {
    const ranges = (b.match(/unicode-range:([^;]*)/) || [, ''])[1].split(',').map(r => r.trim().replace('U+', '').split('-').map(h => parseInt(h, 16)));
    return [...bootText].some(ch => { const c = ch.codePointAt(0); return ranges.some(([a, z]) => c >= a && c <= (z ?? a)); });
  }).map(b => b.match(/url\(([^)]+)\)/)[1]).map(u => `<link rel="preload" href="${u}" as="font" type="font/woff2" crossorigin>\n`).join('');
const head = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="theme-color" content="#141a30">
<meta name="color-scheme" content="dark">
<meta name="format-detection" content="telephone=no">
<title>${title}</title>
${bootPreload}<link rel="stylesheet" href="fonts.css">
<style>
  html, body { margin: 0; height: 100%; background: #141a30; overscroll-behavior: none; }
  body { -webkit-touch-callout: none; -webkit-text-size-adjust: 100%; touch-action: manipulation; }
  [hidden] { display: none !important; }
</style>
</head>
<body>
`;

// Native glue: Android back button, auto-save when the app goes to the background, status bar, in-app purchases, rewarded ads.
// AdMob rewarded unit. Store builds use the real ids; DOT_TEST builds keep Google's public test units
// (tapping your own live ads during development can get the AdMob account suspended).
const AD_IOS = process.env.DOT_TEST ? 'ca-app-pub-3940256099942544/1712485313' : 'ca-app-pub-2841633824543051/3219774790';
const AD_AND_REAL = 'ca-app-pub-2841633824543051/6512727908'; // AdMob > Apps > 도트시티 Android > Ad units > 게임머니 충전 (ca-app-pub-.../...)
const AD_AND = process.env.DOT_TEST || !AD_AND_REAL ? 'ca-app-pub-3940256099942544/5224354917' : AD_AND_REAL;
if (!AD_AND_REAL && !process.env.DOT_TEST) console.warn('\n!! Android: AD_AND_REAL is empty, the Android build shows TEST ads. Do not upload it to Google Play.\n');

const native = `
<script>
(function () {
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  var P = C.Plugins || {}, App = P.App, Bar = P.StatusBar, Splash = P.SplashScreen;
  var $ = function (s) { return document.querySelector(s); };
  try { if (Bar) { Bar.setStyle({ style: 'DARK' }); if (C.getPlatform() === 'android') Bar.setBackgroundColor({ color: '#141a30' }); } } catch (e) {}
  try { if (Splash) Splash.hide(); } catch (e) {}
  function persist() { try { save(); } catch (e) {} }
  if (App) {
    App.addListener('backButton', function () {
      if (!$('#eraModal').hidden) { closeEra(); return; }
      if (!$('#menu').hidden) { closeMenu(); return; }
      if (!$('#info').hidden) { $('#info').hidden = true; selected = null; return; }
      if (tool !== 'inspect') { setTool('inspect'); return; }
      persist(); if (App.minimizeApp) App.minimizeApp();
    });
    App.addListener('pause', persist);
    App.addListener('appStateChange', function (s) { if (!s.isActive) persist(); else if (window.dotAudioWake) window.dotAudioWake(); });
    App.addListener('resume', function () { if (window.dotAudioWake) window.dotAudioWake(); if (window.dotInputReset) window.dotInputReset(); });   // sound and touch back after leaving the app
    App.addListener('pause', function () { if (window.dotInputReset) window.dotInputReset(); if (window.dotAudioSleep) window.dotAudioSleep(); });
  }
  window.addEventListener('pagehide', persist);

  // Store rating prompt (SKStoreReviewController / Play In-App Review). The OS decides whether the sheet actually shows
  // (Apple: at most 3 times a year); the game only asks at happy moments.
  if (P.InAppReview) window.DotReview = { request: function () { return P.InAppReview.requestReview().catch(function () {}); } };

  // In-app purchase through @capgo/native-purchases (StoreKit 2 / Play Billing): consumable fund packs, and the
  // supporter pack (a one-time, non-consumable product). Every pack transaction id is recorded on the device so a pack
  // is never granted twice; the supporter pack is looked up in the store's purchase history on launch and on restore.
  var NP = P.NativePurchases;
  if (NP) {
    var IDS = ['dotcity.coins.small', 'dotcity.coins.medium', 'dotcity.coins.large'], SUP = 'dotcity.supporter';
    var ios = C.getPlatform() === 'ios';
    var supPaid = function (t) { return !!t && t.productIdentifier === SUP && (ios || !t.purchaseState || t.purchaseState === '1'); };
    var supGrant = function (t, bought) { if (!supPaid(t)) return false; try { window.dotGrantSupporter(bought); } catch (e) {} return true; };
    // look the supporter pack up in the purchase history (iOS: only the signed-in Apple ID's current entitlements)
    var supCheck = function () {
      return NP.getPurchases(ios ? { onlyCurrentEntitlements: true } : { productType: 'inapp' }).then(function (r) {
        var has = (r.purchases || []).some(supPaid);
        if (has) try { window.dotGrantSupporter(false); } catch (e) {}
        return has;
      });
    };
    var KEY = 'dotcity.iap.done', done = [];
    try { done = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) {}
    var android = C.getPlatform() === 'android';
    var grant = function (t) {
      if (!t || IDS.indexOf(t.productIdentifier) < 0) return false;
      if (android && t.purchaseState && t.purchaseState !== '1') return false; // pending, not paid yet
      var id = t.transactionId || t.purchaseToken;
      if (!id || done.indexOf(id) >= 0) return false;
      done.push(id); if (done.length > 200) done = done.slice(-200);
      try { localStorage.setItem(KEY, JSON.stringify(done)); } catch (e) {}
      try { window.dotGrantPack(t.productIdentifier); } catch (e) {}
      return true;
    };
    window.DotIAP = {
      products: function () {
        return NP.getProducts({ productIdentifiers: IDS.concat([SUP]), productType: 'inapp' }).then(function (r) { return r.products || []; });
      },
      buy: function (id) {
        if (id === SUP) return NP.purchaseProduct({ productIdentifier: SUP, productType: 'inapp', quantity: 1, isConsumable: false })
          .then(function (t) { supGrant(t, true); return t; });
        return NP.purchaseProduct({ productIdentifier: id, productType: 'inapp', quantity: 1, isConsumable: true })
          .then(function (t) { grant(t); return t; });
      },
      // the "restore purchases" button (Apple requires one for non-consumables)
      restore: function () {
        return NP.restorePurchases().catch(function () {}).then(supCheck);
      }
    };
    // Purchases finished outside the buy() call: Ask to Buy approvals, interrupted payments, app killed mid-purchase.
    try { NP.addListener('transactionUpdated', function (t) { if (!supGrant(t, true)) grant(t); }); } catch (e) {}
    // a supporter who reinstalled or moved to a new phone gets the perks back without tapping anything
    setTimeout(function () { supCheck().catch(function () {}); }, 2500);
    if (android) {
      NP.getPurchases({ productType: 'inapp' }).then(function (r) {
        (r.purchases || []).forEach(function (t) {
          if (IDS.indexOf(t.productIdentifier) < 0 || t.purchaseState !== '1') return;
          grant(t);
          if (t.purchaseToken) NP.consumePurchase({ purchaseToken: t.purchaseToken }).catch(function () {});
        });
      }).catch(function () {});
    }
  }

  // Photo mode: save / send the city picture through the native share sheet (Photos, Messages, ...)
  var SH = P.Share, FS = P.Filesystem;
  if (SH && FS) {
    window.DotShare = function (blob, name) {
      return new Promise(function (resolve, reject) {
        var r = new FileReader();
        r.onload = function () {
          FS.writeFile({ path: name, data: String(r.result).split(',')[1], directory: 'CACHE' })
            .then(function (f) { return SH.share({ title: '도트시티', files: [f.uri] }); })
            .then(resolve, reject);
        };
        r.onerror = reject; r.readAsDataURL(blob);
      });
    };
  }

  // Rewarded ads (AdMob). Unit ids are filled in by build-web.mjs (test units in DOT_TEST builds).
  var AM = P.AdMob;
  if (AM) {
    var IOS = C.getPlatform() === 'ios';
    var UNIT = IOS ? '${AD_IOS}' : '${AD_AND}';
    var adReady = false, adLoading = null, adErr = '';
    AM.addListener('onRewardedVideoAdFailedToLoad', function (e) { adErr = (e && e.message) || 'load failed'; });
    var adInit = AM.initialize({})
      .then(function () { // iOS 14.5+: ask once for tracking; ads still work when declined (non-personalised)
        if (!IOS) return;
        return AM.trackingAuthorizationStatus().then(function (r) { if (r.status === 'notDetermined') return AM.requestTrackingAuthorization(); });
      }).catch(function () {})
      .then(function () { // GDPR/US-state consent form when Google says one is required for this user
        return AM.requestConsentInfo().then(function (ci) { if (ci.isConsentFormAvailable && ci.status === 'REQUIRED') return AM.showConsentForm(); });
      }).catch(function () {});
    var loadAd = function () {
      if (adReady) return Promise.resolve(true);
      if (adLoading) return adLoading;
      adLoading = adInit.then(function () { return AM.prepareRewardVideoAd({ adId: UNIT }); })
        .then(function () { adReady = true; adErr = ''; adLoading = null; return true; },
              function (e) { adErr = adErr || (e && e.message) || 'load failed'; adLoading = null; return false; });
      return adLoading;
    };
    window.DotAds = {
      ready: loadAd,
      test: ${process.env.DOT_TEST ? 'true' : AD_AND_REAL ? 'false' : '!IOS'},
      lastError: function () { return adErr; },
      // resolves true only when the viewer watched long enough to earn the reward
      show: function () {
        return loadAd().then(function (ok) {
          if (!ok) throw new Error(adErr || 'noad');
          adReady = false;
          var earned = false, hs = [];
          // window.Capacitor.Plugins.X.addListener returns a plain {remove} handle (no promise) without @capacitor/core
          var on = function (ev, fn) { return Promise.resolve(AM.addListener(ev, fn)).then(function (h) { hs.push(h); }); };
          var done = function () { hs.forEach(function (h) { try { h.remove(); } catch (e) {} }); loadAd(); };
          return new Promise(function (resolve, reject) {
            Promise.all([
              on('onRewardedVideoAdReward', function () { earned = true; }),
              on('onRewardedVideoAdDismissed', function () { done(); resolve(earned); }),
              on('onRewardedVideoAdFailedToShow', function (e) { adErr = 'show: ' + ((e && e.message) || 'failed'); done(); reject(e); })
            ]).then(function () {
              AM.showRewardVideoAd().then(function () { earned = true; }, function (e) { adErr = 'show: ' + ((e && e.message) || 'failed'); done(); reject(e); });
            });
          });
        });
      }
    };
    loadAd();
  }
})();
</script>
`;

await rm(www, { recursive: true, force: true });
await mkdir(www, { recursive: true });
await cp(join(root, 'assets', 'fonts'), join(www, 'fonts'), { recursive: true });
// The fonts ship inside the app, so they load in a moment: 'block' keeps text invisible for that moment instead of drawing it
// in a fallback face and swapping (the loading-screen title used to flick between thin and bold as each Hangul subset arrived).
await writeFile(join(www, 'fonts.css'), (await readFile(join(root, 'assets', 'fonts', 'fonts.css'), 'utf8')).replace(/font-display:\s*swap/g, 'font-display: block'));
await writeFile(join(www, 'index.html'), head + game + native + '</body>\n</html>\n');
console.log('Built www/index.html from dotcity/index.html' + (process.env.DOT_TEST ? ' (test build: era picker and test ads kept)' : ''));
