/* Little Lift: the screens (DOM over the 3D view).
   The home screen (title, one big Play button, the four buildings as picture cards, the Shop tile, the coins; the
   all-games button in hub mode), the HUD while playing (Home, coins and the trip's stops top left, sound top right, the
   clock chip in hub mode), the floor panel (a button for every floor of the building: columns of ten on the right of a
   wide screen, rows of five beside or under the view on a phone or an upright screen; 1 always at the bottom; with a
   little floor display), the floor bubbles and counting badges over the people, the big number for floors above 10, the
   trip-done banner, the "New building!" card, the decoration shop (try on with one tap, buy with a second), the goodnight
   overlay. One paper-tile look. */
(function () {
  'use strict';
  const LL = window.LL, W = LL.world, G = LL.game, P = LL.P;
  const U = LL.ui = {};
  const FONT = "'Fredoka', ui-rounded, system-ui, sans-serif";

  LL.css(`
  .llu-tile { pointer-events: auto; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
    width: var(--bh); height: var(--bh); box-sizing: border-box; border: none; border-radius: 18px; padding: 4px; cursor: pointer;
    background: #fff6e0; box-shadow: inset -3px -4px 0 rgba(217,181,127,.45), 0 4px 0 rgba(120,80,40,.15); touch-action: manipulation;
    font: 700 13px/1 ${FONT}; color: #4a3424; flex: none; }
  .llu-tile svg, .llu-tile canvas { width: 62%; height: 62%; display: block; }
  .llu-tile.pressed { transform: translateY(3px); box-shadow: inset -3px -4px 0 rgba(217,181,127,.45), 0 1px 0 rgba(120,80,40,.15); }
  .llu-top { position: absolute; top: var(--st); left: var(--sl); right: var(--sr); display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; pointer-events: none; z-index: 10; }
  .llu-grp { display: flex; gap: 10px; align-items: flex-start; }
  .llu-coins { pointer-events: auto; height: var(--bh); box-sizing: border-box; display: flex; align-items: center; gap: 6px; padding: 0 16px 0 8px;
    background: #fff6e0; border-radius: 18px; box-shadow: inset -3px -4px 0 rgba(217,181,127,.45), 0 4px 0 rgba(120,80,40,.15);
    font: 700 30px/1 ${FONT}; color: #3a2a3c; font-variant-numeric: tabular-nums; }
  .llu-coins canvas { width: calc(var(--bh) * .62); height: calc(var(--bh) * .62); }
  .llu-coins.bump { animation: llu-bump .4s; }
  @keyframes llu-bump { 40% { transform: scale(1.15); } }
  .llu-dots { display: flex; gap: 6px; align-items: center; height: var(--bh); padding: 0 12px; background: #fff6e0; border-radius: 18px;
    box-shadow: inset -3px -4px 0 rgba(217,181,127,.45), 0 4px 0 rgba(120,80,40,.15); pointer-events: none; }
  .llu-dots i { width: 16px; height: 16px; border-radius: 50%; background: #eadfca; border: 2px solid #d9b57f; box-sizing: border-box; }
  .llu-dots i.done { background: #5cb85c; border-color: #3f913f; }
  .llu-dots i.now { background: #ffd45c; border-color: #d98700; animation: llu-now 1.2s ease-in-out infinite; }
  .llu-dots i.down { border-radius: 4px; }
  @keyframes llu-now { 50% { transform: scale(1.25); } }
  .llu-hud.off, .llu-panel.off, .llu-home.off { display: none; }
  .llu-hud .llu-top { right: var(--tr, var(--sr)); }          /* (left of a panel that uses the whole height) */
  /* narrow screens: the trip's dots hang under the coins, the tiles are a little smaller */
  html.narrow .llu-dots { position: absolute; left: calc(var(--bh) + 10px); top: calc(var(--bh) + 8px); height: 26px; padding: 0 8px; gap: 4px; border-radius: 13px; }
  html.narrow .llu-dots i { width: 13px; height: 13px; }
  html.narrow .llu-top .llu-grp { gap: 6px; }
  html.narrow .llu-coins { font-size: 24px; padding: 0 10px 0 6px; }
  html.narrow .llu-dots { left: auto; right: 0; }
  html.narrow .llu-mid { top: calc(var(--st) + var(--bh) + 6px); }
  html.narrow .llu-mid .llu-clock, html.narrow .llu-home .llu-clock { height: 40px; font-size: 21px; padding: 0 12px 0 8px; margin-top: 0; }
  html.narrow .llu-clock svg { width: 26px; height: 26px; }
  html.narrow .llu-home .llu-clock { position: absolute; left: 50%; top: calc(var(--bh) + 8px); transform: translateX(-50%); }
  html.narrow .llu-home:not(.wide) .llu-title { top: calc(var(--st) + var(--bh) + 56px); }
  /* the floor panel */
  .llu-panel { position: absolute; z-index: 9; right: var(--pr); top: var(--pt); display: grid; gap: var(--pg); padding: 10px; box-sizing: border-box;
    background: #e9e0f4; border-radius: 26px; box-shadow: inset -4px -5px 0 #cbbde0, 0 6px 0 rgba(80,50,110,.18); pointer-events: auto;
    transition: transform .35s cubic-bezier(.3,1.2,.5,1), opacity .3s; }
  .llu-panel.tuck { transform: translateX(calc(100% + 30px)); opacity: 0; pointer-events: none; }
  .llu-panel.low.tuck { transform: translateY(calc(100% + 30px)); }
  .llu-disp { grid-column: 1 / -1; height: var(--dh); border-radius: 14px; background: #3a2a3c; color: #ffd45c; display: flex; align-items: center;
    justify-content: center; gap: 6px; font: 700 calc(var(--dh) * .7)/1 ${FONT}; box-shadow: inset 0 -3px 0 rgba(0,0,0,.3); }
  .llu-disp .ar { width: calc(var(--dh) * .5); height: calc(var(--dh) * .5); opacity: 0; transition: opacity .2s, transform .2s; }
  .llu-disp .ar.on { opacity: 1; }
  .llu-disp .ar.dn { transform: rotate(180deg); }
  .llu-fb { width: var(--fb); height: var(--fb); border: none; padding: 0; border-radius: 50%; cursor: pointer; touch-action: manipulation; position: relative;
    font: 700 calc(var(--fb) * .52)/1 ${FONT}; color: #6f47a8; background: #fff6e0;
    box-shadow: inset -4px -5px 0 rgba(217,181,127,.5), 0 0 0 4px #b9a6d6, 0 5px 0 4px rgba(80,50,110,.2); transition: transform .12s, background .2s; }
  .llu-fb.hi { background: #ffe9b8; color: #a3541c; }          /* 11-20: the second ten, on honey paper */
  .llu-fb.two { font-size: calc(var(--fb) * .47); }
  .llu-fb.pressed { transform: translateY(3px) scale(.96); }
  .llu-fb.target { background: #ffd45c; color: #fff; text-shadow: 0 2px 0 #d98700; box-shadow: inset -4px -5px 0 rgba(217,135,0,.35), 0 0 0 4px #ffb81f, 0 0 22px 6px rgba(255,212,92,.9); }
  .llu-fb.glow { animation: llu-glow .8s ease-in-out infinite alternate; }
  @keyframes llu-glow { from { box-shadow: inset -4px -5px 0 rgba(217,181,127,.5), 0 0 0 4px #ffb81f, 0 0 8px 2px rgba(255,212,92,.6); transform: scale(1); }
    to { box-shadow: inset -4px -5px 0 rgba(217,181,127,.5), 0 0 0 6px #ffb81f, 0 0 26px 10px rgba(255,212,92,.95); transform: scale(1.1); } }
  .llu-fb.no { animation: llu-no .35s; }
  @keyframes llu-no { 25%, 75% { translate: -5px 0; } 50% { translate: 5px 0; } }
  /* button styles (a decoration) */
  .bs-candy .llu-fb { color: #fff; text-shadow: 0 2px 0 rgba(0,0,0,.18); background: var(--c); box-shadow: inset -4px -5px 0 rgba(0,0,0,.14), 0 0 0 4px var(--cd), 0 5px 0 4px rgba(80,50,110,.2); }
  .bs-star .llu-fb, .bs-heart .llu-fb, .bs-flower .llu-fb { border-radius: 0; box-shadow: none !important; background: none !important; color: #fff; text-shadow: 0 2px 0 rgba(0,0,0,.25); }
  .llu-fb .shape { position: absolute; inset: -6%; width: 112%; height: 112%; z-index: -1; display: none; }
  .bs-star .shape, .bs-heart .shape, .bs-flower .shape { display: block; }
  .llu-fb .lbl { position: relative; z-index: 1; }
  .bs-star .llu-fb.target .shape, .bs-heart .llu-fb.target .shape, .bs-flower .llu-fb.target .shape { filter: drop-shadow(0 0 10px #ffd45c) brightness(1.15); }
  .bs-star .llu-fb.glow, .bs-heart .llu-fb.glow, .bs-flower .llu-fb.glow { animation: llu-glow2 .8s ease-in-out infinite alternate; }
  @keyframes llu-glow2 { to { transform: scale(1.14); filter: drop-shadow(0 0 12px #ffd45c); } }
  /* bubbles over the people: the floor they want, and counting badges */
  .llu-bub { position: absolute; left: 0; top: 0; z-index: 5; pointer-events: none; min-width: 34px; height: 34px; padding: 0 6px; box-sizing: border-box;
    border-radius: 17px; background: #fff6e0; font: 700 24px/34px ${FONT}; text-align: center; color: var(--c, #6f47a8);
    box-shadow: 0 0 0 3px var(--c, #b9a6d6), 0 4px 0 3px rgba(60,40,80,.18); will-change: transform; }
  .llu-bub::after { content: ''; position: absolute; left: 50%; bottom: -9px; margin-left: -6px; border: 6px solid transparent; border-top: 7px solid var(--c, #b9a6d6); border-bottom: 0; }
  .llu-bub.mark { background: #ff6b5c; color: #fff; box-shadow: 0 3px 0 #c84a3c; }
  .llu-bub.mark::after { display: none; }
  html.small .llu-bub:not(.big):not(.mark) { min-width: 28px; height: 28px; line-height: 28px; font-size: 21px; padding: 0 4px; }
  html.short .llu-bub.mark { min-width: 26px; height: 26px; line-height: 26px; font-size: 19px; padding: 0 4px; }
  .llu-bub.big { min-width: 46px; height: 46px; line-height: 46px; font-size: 32px; border-radius: 23px; padding: 0 8px; }
  /* home screen */
  .llu-home { position: absolute; inset: 0; pointer-events: none; z-index: 12; }
  .llu-title { position: absolute; left: 50%; top: calc(var(--st) + 6px); transform: translateX(-50%); display: flex; gap: .02em; white-space: nowrap;
    font: 700 var(--tf)/1.05 ${FONT}; letter-spacing: .01em; }
  .llu-title span { color: var(--c); text-shadow: 0 .05em 0 var(--cd), 0 .1em 0 rgba(255,255,255,.9), 0 .16em .12em rgba(60,40,80,.25); display: inline-block; animation: llu-bob 2.6s ease-in-out infinite; }
  .llu-title span.sp { width: .3em; }
  .llu-home.wide .llu-title { left: calc(var(--hw) / 2 + var(--sl)); top: var(--ht); width: min-content; white-space: normal; display: block; text-align: center; line-height: .98; }
  .llu-home.wide .llu-title span.sp { display: block; width: 0; height: 0; }
  .llu-title .word { white-space: nowrap; display: inline-block; }
  @keyframes llu-bob { 50% { transform: translateY(-.06em) rotate(-2deg); } }
  .llu-play { position: absolute; left: 50%; bottom: calc(var(--sb) + 8px); transform: translateX(-50%); pointer-events: auto; border: none; cursor: pointer;
    display: flex; align-items: center; gap: 14px; padding: 0 40px 0 26px; height: var(--pb); border-radius: calc(var(--pb) / 2); touch-action: manipulation;
    background: #5cb85c; color: #fff; font: 700 calc(var(--pb) * .48)/1 ${FONT}; text-shadow: 0 3px 0 #3f913f;
    box-shadow: inset -6px -7px 0 rgba(0,0,0,.12), 0 8px 0 #3f913f, 0 12px 18px rgba(40,80,40,.25); animation: llu-pbob 2.2s ease-in-out infinite; }
  .llu-home.wide .llu-play { left: calc(var(--hw) / 2 + var(--sl)); bottom: auto; top: var(--hp); }
  .llu-play svg { width: calc(var(--pb) * .55); height: calc(var(--pb) * .55); }
  .llu-play.pressed { translate: 0 4px; }
  @keyframes llu-pbob { 50% { translate: 0 -4px; } }
  .llu-shopt { position: absolute; left: var(--sl); bottom: var(--sb); width: calc(var(--bh) * 1.35); height: calc(var(--bh) * 1.35); font-size: 17px; z-index: 2; }
  .llu-shopt.ready { animation: llu-ready 1.4s ease-in-out infinite; }
  @keyframes llu-ready { 50% { box-shadow: inset -3px -4px 0 rgba(217,181,127,.45), 0 0 0 5px #ffd45c, 0 0 18px #ffb81f; } }
  /* the buildings: picture cards on the home screen */
  .llu-places { position: absolute; right: var(--sr); top: var(--ct); display: grid; grid-template-columns: repeat(var(--cc), var(--cw)); gap: var(--cg); }
  .llu-bcard { position: relative; width: var(--cw); height: var(--ch); box-sizing: border-box; padding: 0; border: none; cursor: pointer; pointer-events: auto; touch-action: manipulation;
    display: flex; flex-direction: column; align-items: center; justify-content: space-evenly; border-radius: 20px; background: #fff6e0; color: #4a3424; font: 700 var(--cf)/1.02 ${FONT};
    box-shadow: inset -3px -4px 0 rgba(217,181,127,.45), 0 5px 0 rgba(120,80,40,.18); transition: transform .15s; }
  .llu-bcard .pic { position: relative; width: var(--cp); height: var(--cp); border-radius: 14px; overflow: hidden; background: linear-gradient(#a9dcf5, #e4f5ff); flex: none; }
  .llu-bcard .pic svg { width: 100%; height: 100%; display: block; }
  .llu-bcard.pressed { transform: translateY(3px) scale(.97); }
  .llu-bcard.on { box-shadow: inset 0 0 0 5px #19a79b, 0 5px 0 rgba(120,80,40,.18); }
  .llu-bcard.on::after { content: ''; position: absolute; left: -7px; top: -7px; width: 28px; height: 28px; border-radius: 50%; background: #19a79b url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M6 12.5l4 4 8-9' stroke='white' stroke-width='3.4' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/74% no-repeat; box-shadow: 0 2px 0 #127a71; }
  .llu-bcard.new { animation: llu-new 1.3s ease-in-out infinite; }
  @keyframes llu-new { 50% { box-shadow: inset -3px -4px 0 rgba(217,181,127,.45), 0 0 0 5px #ffd45c, 0 0 20px #ffb81f; } }
  .llu-bcard .spark { position: absolute; left: -10px; top: -11px; width: 34px; height: 34px; display: none; }
  .llu-bcard.new .spark { display: block; animation: llu-now 1.2s ease-in-out infinite; }
  .llu-bcard.locked { background: #efe6d6; }
  .llu-bcard.locked .pic svg.art, .llu-bcard.locked .pic > svg { filter: grayscale(.75); opacity: .5; }
  .llu-bcard .lock { position: absolute; left: 50%; top: 50%; width: 46%; height: 46%; transform: translate(-50%, -50%); display: none; }
  .llu-bcard.locked .lock { display: block; }
  .llu-bcard .lock svg { filter: none !important; opacity: 1 !important; }
  .llu-bcard.no .lock { animation: llu-lock .5s; }
  @keyframes llu-lock { 20%, 60% { transform: translate(-50%, -50%) rotate(-12deg); } 40%, 80% { transform: translate(-50%, -50%) rotate(12deg); } }
  .llu-left { display: none; grid-template-columns: repeat(5, auto); gap: 3px 4px; justify-content: center; }
  .llu-bcard.locked .llu-left { display: grid; } .llu-bcard.locked .nm { display: none; }
  .llu-left i { width: var(--cs, 12px); height: var(--cs, 12px); border-radius: 50%; background: #ffb81f; box-shadow: inset -1.5px -2px 0 #d98700; }
  .llu-bcard.no .llu-left i { animation: llu-count .45s calc(var(--i) * .13s) both; }
  @keyframes llu-count { 50% { transform: scale(1.6); } }
  /* "New building!" after the trip that opens one */
  .llu-newb { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 30; pointer-events: auto; background: #fff6e0; border: 5px solid #ffb81f; border-radius: 34px;
    padding: 0 26px 20px; display: flex; flex-direction: column; align-items: center; gap: 12px; box-shadow: 0 9px 0 rgba(120,80,40,.2); font-family: ${FONT}; animation: llu-bin .5s cubic-bezier(.2,1.5,.5,1); }
  .llu-newb h2 { margin: -22px 0 0; font: 700 38px/1 ${FONT}; color: #fff; background: #ff6b5c; padding: 9px 26px 11px; border-radius: 18px; text-shadow: 0 3px 0 #c84a3c; box-shadow: 0 4px 0 #c84a3c; white-space: nowrap; }
  .llu-newb .art { width: min(44vh, 56vw, 300px); height: min(44vh, 56vw, 300px); border-radius: 24px; overflow: hidden; background: linear-gradient(#a9dcf5, #e4f5ff); animation: llu-stamp .7s cubic-bezier(.2,1.5,.5,1); }
  .llu-newb svg { display: block; width: 100%; height: 100%; }
  .llu-newb .nm { font: 700 32px/1 ${FONT}; color: #3a2a3c; }
  .llu-newb .row { display: flex; gap: 16px; align-items: center; }
  .llu-newb .go { white-space: nowrap; height: 84px; padding: 0 34px 0 22px; border: none; border-radius: 42px; background: #5cb85c; color: #fff; font: 700 36px/1 ${FONT}; text-shadow: 0 3px 0 #3f913f; display: flex; align-items: center; gap: 10px; cursor: pointer; touch-action: manipulation;
    box-shadow: inset -6px -7px 0 rgba(0,0,0,.12), 0 7px 0 #3f913f; animation: llu-pbob 2.2s ease-in-out infinite; }
  .llu-newb .go svg { width: 44px; height: 44px; }
  .llu-newb .stay { width: 84px; height: 84px; font-size: 15px; } .llu-newb .stay .mini { width: 54px; height: 54px; border-radius: 10px; overflow: hidden; background: #cdeafa; }
  .llu-newb .side { display: contents; }
  @media (max-width: 480px) { .llu-newb { padding: 0 18px 18px; } .llu-newb .go { font-size: 30px; padding: 0 24px 0 14px; } .llu-newb .go svg { width: 38px; height: 38px; } }
  @media (max-height: 520px) { .llu-newb { display: grid; grid-template-columns: auto auto; justify-items: center; gap: 12px 26px; } .llu-newb h2 { grid-column: 1 / 3; } .llu-newb .art { width: 200px; height: 200px; }
    .llu-newb .side { display: flex; flex-direction: column; gap: 26px; align-items: center; } .llu-newb .go { font-size: 30px; padding: 0 24px 0 14px; } .llu-newb .row { gap: 12px; } }
  /* the big number when the lift stops above floor 10: a full ten and the rest, to see */
  .llu-big { position: absolute; z-index: 7; pointer-events: none; transform: translateX(-50%); display: flex; align-items: center; gap: 14px; padding: 6px 20px 10px 18px; background: #fff6e0; border-radius: 26px;
    border: 5px solid var(--c); box-shadow: 0 7px 0 rgba(120,80,40,.2); font: 700 var(--bf)/1 ${FONT}; color: var(--c); animation: llu-pop2 .45s cubic-bezier(.2,1.6,.5,1); }
  @keyframes llu-pop2 { from { transform: translateX(-50%) scale(.3); opacity: 0; } }
  .llu-big.out { opacity: 0; transition: opacity .25s; }
  .llu-big .tens { display: flex; gap: calc(var(--bf) * .12); }
  .llu-big .ten { display: grid; grid-template-columns: repeat(2, 1fr); gap: calc(var(--bf) * .04); }
  .llu-big .ten i { width: calc(var(--bf) * .15); height: calc(var(--bf) * .15); border-radius: 50%; background: #eadfca; }
  .llu-big .ten.a i { background: #8e62c8; } .llu-big .ten.b i.on { background: #ff6b5c; }
  /* the shared "all games" button (hub mode, home screen), with its word on a little tag */
  .llu-exit { position: relative; width: 64px; height: 64px; padding: 0; border-radius: 50%; flex: none;
    background: #fff6e0; border: 3px solid #d9b57f; box-sizing: border-box; pointer-events: auto; cursor: pointer; touch-action: manipulation;
    box-shadow: inset -4px -5px 0 rgba(217,181,127,.42), 0 4px 10px rgba(60,40,20,.25); animation: llu-ebob 2.4s ease-in-out infinite; }
  .llu-exit svg { width: 100%; height: 100%; display: block; }
  .llu-exit .tag { position: absolute; left: 50%; top: calc(100% + 1px); transform: translateX(-50%); background: #fff6e0; border: 2px solid #d9b57f;
    border-radius: 10px; padding: 1px 8px 2px; font: 700 13px/1.1 ${FONT}; color: #4a3424; white-space: nowrap; box-shadow: 0 2px 0 rgba(120,80,40,.15); }
  .llu-exit.pressed { transform: translateY(2px); }
  @keyframes llu-ebob { 0%, 100% { translate: 0 -2px; } 50% { translate: 0 2px; } }
  /* the shared play clock chip (hub mode): cream pill, drawn clock, m:ss; orange with a moon in the last minute */
  .llu-clock { pointer-events: auto; display: flex; align-items: center; gap: 6px; height: 56px; box-sizing: border-box; padding: 0 16px 0 10px;
    background: #fff6e0; border-radius: 999px; font: 700 28px/1 ${FONT}; color: #3a2a3c; white-space: nowrap; flex: none; cursor: pointer;
    font-variant-numeric: tabular-nums; box-shadow: inset -3px -4px 0 rgba(217,181,127,.45), 0 4px 0 rgba(120,80,40,.15);
    transition: background .4s, color .4s; -webkit-touch-callout: none; user-select: none; touch-action: none; }
  .llu-clock svg { width: 34px; height: 34px; display: block; }
  .llu-clock .ic-moon, .llu-clock.late .ic-clock { display: none; } .llu-clock.late .ic-moon { display: block; }
  .llu-clock.late { background: #ff9a2e; color: #fff; text-shadow: 0 2px 0 rgba(0,0,0,.2); box-shadow: inset -3px -4px 0 rgba(180,90,10,.35), 0 4px 0 rgba(0,0,0,.15); }
  .llu-clock.hidden { display: none; }
  .llu-hring { position: fixed; z-index: 99; pointer-events: none; overflow: visible; }
  .llu-hring rect { fill: none; stroke-width: 6; stroke-linecap: round; }
  .llu-hring .bg { stroke: rgba(255,246,224,.85); }
  .llu-hring .fg { stroke: #4fb659; stroke-dasharray: 100 120; stroke-dashoffset: 100; }
  .llu-hring.hr-on .fg { stroke-dashoffset: 0; transition: stroke-dashoffset 2.75s linear .25s; }
  .llu-mid { position: absolute; left: 50%; top: var(--st); transform: translateX(-50%); z-index: 11; pointer-events: none; }
  .llu-mid .llu-clock { margin-top: calc((var(--bh) - 56px) / 2); }
  html.hub-sound-wait .llu-snd { visibility: hidden; }
  /* the trip-done banner */
  .llu-banner { position: absolute; left: 50%; top: calc(var(--st) + var(--bh) + 14px); transform: translateX(-50%); z-index: 20; pointer-events: none;
    background: #fff6e0; border: 4px solid #d9b57f; border-radius: 28px; padding: 16px 26px 18px; box-shadow: 0 8px 0 rgba(120,80,40,.18);
    display: flex; flex-direction: column; align-items: center; gap: 10px; animation: llu-bin .5s cubic-bezier(.2,1.5,.5,1); font-family: ${FONT}; }
  .llu-banner.out { animation: llu-bout .35s ease-in forwards; }
  @keyframes llu-bin { from { transform: translate(-50%, -40px) scale(.6); opacity: 0; } }
  @keyframes llu-bout { to { transform: translate(-50%, -30px) scale(.8); opacity: 0; } }
  .llu-banner h2 { margin: 0; font: 700 40px/1 ${FONT}; color: #fff; background: #8e62c8; padding: 8px 26px 10px; border-radius: 16px; text-shadow: 0 3px 0 #6f47a8; box-shadow: 0 4px 0 #6f47a8; }
  .llu-path { display: flex; align-items: center; gap: 8px; }
  .llu-path .slot { width: 46px; height: 46px; border-radius: 50%; background: #eadfca; border: 3px dashed #d9b57f; box-sizing: border-box; display: flex; align-items: center; justify-content: center; }
  .llu-path .slot svg { width: 86%; height: 86%; }
  .llu-path .slot.on { background: #fff; border: 3px solid #ffb81f; }
  .llu-path .slot.now { animation: llu-stamp .6s cubic-bezier(.2,1.6,.5,1); }
  @keyframes llu-stamp { from { transform: scale(2.2) rotate(-25deg); opacity: 0; } }
  .llu-path .cup { width: 58px; height: 58px; }
  .llu-path .cup.win { animation: llu-win .9s ease-in-out infinite alternate; filter: drop-shadow(0 0 10px #ffd45c); }
  @keyframes llu-win { to { transform: scale(1.15) rotate(6deg); } }
  .llu-banner .next { display: flex; align-items: center; gap: 8px; } .llu-banner .next .pic { position: relative; width: 50px; height: 50px; border-radius: 10px; overflow: hidden; background: #cdeafa; }
  .llu-banner .next .pic > svg { width: 100%; height: 100%; opacity: .55; filter: grayscale(.6); } .llu-banner .next .lock { position: absolute; left: 25%; top: 25%; width: 50%; height: 50%; } .llu-banner .next .llu-left { display: flex; --cs: 16px; }
  .llu-banner .coins { display: flex; align-items: center; gap: 6px; font: 700 30px/1 ${FONT}; color: #3a2a3c; }
  .llu-banner .coins canvas { width: 38px; height: 38px; }
  /* small cards */
  .llu-card { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 30; pointer-events: auto; background: #fff6e0; border: 4px solid #d9b57f;
    border-radius: 28px; padding: 20px 26px; box-shadow: 0 8px 0 rgba(120,80,40,.18); display: flex; flex-direction: column; align-items: center; gap: 16px; font: 700 34px/1 ${FONT}; }
  .llu-card .row { display: flex; gap: 18px; }
  .llu-yn { width: 110px; height: 96px; border: none; border-radius: 24px; cursor: pointer; touch-action: manipulation; display: flex; align-items: center; justify-content: center; }
  .llu-yn svg { width: 56px; height: 56px; }
  .llu-yn.yes { background: #5cb85c; box-shadow: inset -5px -6px 0 rgba(0,0,0,.12), 0 6px 0 #3f913f; }
  .llu-yn.no { background: #4fa3e0; box-shadow: inset -5px -6px 0 rgba(0,0,0,.12), 0 6px 0 #2f7fbc; }
  .llu-yn.pressed { transform: translateY(4px); }
  .llu-shade { position: absolute; inset: 0; background: rgba(40,24,60,.35); z-index: 29; pointer-events: auto; }
  .llu-toast { position: absolute; left: 50%; top: 38%; transform: translate(-50%, -50%); z-index: 25; pointer-events: none; display: flex; align-items: center; gap: 8px;
    background: #fff6e0; border-radius: 22px; padding: 10px 22px; font: 700 40px/1 ${FONT}; box-shadow: 0 6px 0 rgba(120,80,40,.18); animation: llu-bin .4s cubic-bezier(.2,1.5,.5,1); }
  .llu-confetti { position: absolute; top: -20px; width: 10px; height: 16px; z-index: 26; pointer-events: none; animation: llu-fall linear forwards; border-radius: 2px; }
  @keyframes llu-fall { to { transform: translateY(110vh) rotate(720deg); } }
  /* goodnight */
  .llu-night { position: absolute; inset: 0; z-index: 40; pointer-events: auto; opacity: 0; transition: opacity 2.5s;
    background: radial-gradient(ellipse at 50% 30%, rgba(40,48,120,.25), rgba(14,18,60,.62)); }
  .llu-night.on { opacity: 1; }
  .llu-night .moon { position: absolute; right: 12%; top: 10%; width: 110px; height: 110px; filter: drop-shadow(0 0 22px rgba(255,243,184,.7)); }
  .llu-night .zzz { position: absolute; left: 50%; top: 22%; transform: translateX(-50%); font: 700 60px/1 ${FONT}; color: #fff6c8; text-shadow: 0 3px 0 rgba(40,40,100,.5); animation: llu-z 3s ease-in-out infinite; }
  @keyframes llu-z { 50% { transform: translate(-50%, -16px); opacity: .7; } }
  .llu-night .star { position: absolute; width: 8px; height: 8px; border-radius: 50%; background: #fff6c8; animation: llu-tw 2s ease-in-out infinite alternate; }
  @keyframes llu-tw { to { opacity: .2; } }
  /* the shop */
  .lls { position: absolute; z-index: 15; pointer-events: auto; background: #fff6e0; box-sizing: border-box; display: flex; flex-direction: column; gap: 10px;
    padding: 12px 14px calc(var(--sb) + 4px); box-shadow: -6px 0 0 rgba(120,80,40,.12); font-family: ${FONT}; }
  .lls.side { top: 0; right: 0; bottom: 0; width: min(52%, 560px); border-radius: 30px 0 0 30px; padding-top: calc(var(--st) + 6px); padding-right: var(--sr); }
  .lls.low { left: 0; right: 0; bottom: 0; height: 52%; border-radius: 30px 30px 0 0; box-shadow: 0 -6px 0 rgba(120,80,40,.12); padding-left: var(--sl); padding-right: var(--sr); }
  .lls-head { display: flex; align-items: center; gap: 10px; }
  .lls-head h2 { margin: 0 auto 0 4px; font: 700 34px/1 ${FONT}; color: #8e62c8; }
  .lls-tabs { display: flex; gap: 8px; flex-wrap: nowrap; overflow-x: auto; padding: 2px 2px 8px; }
  .lls-tab { width: auto; min-width: 74px; height: 70px; padding: 4px 8px; font-size: 13px; }
  .lls.low .lls-tab { flex: 1 1 0; min-width: 0; padding: 4px 2px; }
  .narrow .lls.low .lls-tabs { gap: 5px; } .narrow .lls.low .lls-tab { font-size: 11.5px; letter-spacing: -.2px; }
  .lls-tab canvas { width: auto; height: 62%; aspect-ratio: 1; }
  /* phones held upright: a taller panel and smaller parts, so a whole row of things shows */
  .narrow .lls.low { height: 58%; gap: 6px; } .narrow .lls-head { gap: 8px; } .narrow .lls-head h2 { font-size: 26px; }
  .narrow .lls-go { height: var(--bh); padding: 0 14px 0 8px; gap: 4px; font-size: 21px; } .narrow .lls-go svg { width: 24px; height: 24px; }
  .narrow .lls.low .lls-tab { height: 60px; } .narrow .lls-item { height: 106px; } .narrow .lls-item canvas { width: 60px; height: 60px; }
  .narrow .lls-grid { grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); }
  .narrow .lls-prev { padding: 0; } .narrow .lls-prev .llu-fb { --fb: 42px; }
  .lls-item { box-shadow: inset 0 0 0 2px rgba(217,181,127,.4), inset -3px -4px 0 rgba(217,181,127,.45), 0 4px 0 rgba(120,80,40,.15); }
  .lls-tab.on { background: #8e62c8; color: #fff; box-shadow: inset -3px -4px 0 rgba(0,0,0,.18), 0 4px 0 #6f47a8; }
  .lls-grid { flex: 1; overflow-y: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 12px; align-content: start; padding: 10px 8px 14px 4px; }
  .lls-item { position: relative; height: 122px; width: auto; font-size: 15px; gap: 4px; }
  .lls-item canvas { width: 72px; height: 72px; }
  .lls-item .price { position: absolute; right: -6px; top: -8px; display: flex; align-items: center; gap: 2px; background: #ffd45c; color: #3a2a3c; border-radius: 12px; padding: 2px 8px 2px 3px; font: 700 16px/1 ${FONT}; box-shadow: 0 2px 0 #d98700; }
  .lls-item .price canvas { width: 20px; height: 20px; }
  .lls-item.on { box-shadow: inset 0 0 0 4px #19a79b, 0 4px 0 rgba(120,80,40,.15); }
  .lls-item.on::after { content: ''; position: absolute; right: 6px; top: 6px; width: 22px; height: 22px; border-radius: 50%; background: #19a79b url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M6 12.5l4 4 8-9' stroke='white' stroke-width='3' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/80% no-repeat; }
  .lls-item.trying { box-shadow: inset 0 0 0 4px #ffb81f, 0 0 0 4px #ffd45c, 0 4px 0 rgba(120,80,40,.15); animation: llu-try 1s ease-in-out infinite alternate; }
  @keyframes llu-try { to { transform: scale(1.05); } }
  .lls-item .again { position: absolute; left: 50%; bottom: -11px; transform: translateX(-50%); background: #5cb85c; color: #fff; border-radius: 10px; padding: 3px 8px; font: 700 13px/1.1 ${FONT}; white-space: nowrap; box-shadow: 0 2px 0 #3f913f; }
  .lls-go { height: 64px; padding: 0 24px 0 16px; width: auto; flex-direction: row; gap: 8px; background: #5cb85c; color: #fff; font-size: 26px; text-shadow: 0 2px 0 #3f913f; box-shadow: inset -4px -5px 0 rgba(0,0,0,.12), 0 5px 0 #3f913f; }
  .lls-go svg { width: 30px; height: 30px; }
  .lls-prev { display: flex; gap: 10px; justify-content: center; padding: 4px; }
  .lls-prev .llu-fb { --fb: 58px; pointer-events: none; }
  @media (min-width: 740px) and (min-height: 700px) { .lls-grid { grid-template-columns: repeat(auto-fill, minmax(124px, 1fr)); gap: 16px; } .lls-item { height: 142px; font-size: 18px; } .lls-item canvas { width: 86px; height: 86px; } }
  @media (max-height: 520px) { .lls.side { width: 56%; gap: 4px; padding-bottom: 6px; } .lls-head { gap: 8px; } .lls-head h2 { font-size: 24px; } .lls-go { height: 52px; font-size: 21px; padding: 0 14px 0 8px; gap: 4px; } .lls-go svg { width: 24px; height: 24px; }
    .lls-tabs { gap: 5px; padding-bottom: 6px; } .lls-tab { height: 54px; flex: 1 1 0; min-width: 0; padding: 3px 1px; font-size: 11.5px; letter-spacing: -.2px; } .lls-prev { padding: 0; } .lls-prev .llu-fb { --fb: 38px; }
    .lls-grid { grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 12px 10px; } .lls-item { height: 92px; } .lls-item canvas { width: 50px; height: 50px; } }
  @media (max-height: 520px) and (max-width: 720px), (max-width: 350px) { .lls-head h2 { visibility: hidden; width: 0; margin-left: 0; } }
  `);

  // ---------- pictures (paper-cut SVG and canvas) ----------
  const ICON = {
    home: '<svg viewBox="0 0 48 48"><path d="M8 24 L24 9 L40 24 Z" fill="#c8332b"/><path d="M7 22 L24 7 L41 22 L38 25 L24 12 L10 25 Z" fill="#ef4d41"/><rect x="12" y="23" width="24" height="18" rx="3" fill="#ffd45c"/><rect x="12" y="23" width="22" height="16" rx="3" fill="#ffe28a"/><rect x="20" y="29" width="8" height="12" rx="2" fill="#8e62c8"/></svg>',
    soundOn: '<svg viewBox="0 0 48 48"><path d="M8 18h8l10-8v28l-10-8H8z" fill="#8e62c8"/><path d="M32 17a9 9 0 0 1 0 14M36.5 12a16 16 0 0 1 0 24" stroke="#8e62c8" stroke-width="4" fill="none" stroke-linecap="round"/></svg>',
    soundOff: '<svg viewBox="0 0 48 48"><path d="M8 18h8l10-8v28l-10-8H8z" fill="#9a8cae"/><path d="M32 18l10 12M42 18L32 30" stroke="#ff6b5c" stroke-width="4.5" stroke-linecap="round"/></svg>',
    musicOn: '<svg viewBox="0 0 48 48"><path d="M18 34V12l20-4v22" stroke="#19a79b" stroke-width="4" fill="none" stroke-linejoin="round"/><ellipse cx="13" cy="35" rx="6" ry="4.5" fill="#19a79b"/><ellipse cx="33" cy="31" rx="6" ry="4.5" fill="#19a79b"/></svg>',
    musicOff: '<svg viewBox="0 0 48 48"><path d="M18 34V12l20-4v22" stroke="#9a8cae" stroke-width="4" fill="none" stroke-linejoin="round"/><ellipse cx="13" cy="35" rx="6" ry="4.5" fill="#9a8cae"/><ellipse cx="33" cy="31" rx="6" ry="4.5" fill="#9a8cae"/><path d="M8 8l32 32" stroke="#ff6b5c" stroke-width="4.5" stroke-linecap="round"/></svg>',
    shop: '<svg viewBox="0 0 48 48"><path d="M10 18h28l-3 24H13z" fill="#c45a9e"/><path d="M10 17h27l-3 23H13z" fill="#ff8fab"/><path d="M17 18v-4a7 7 0 0 1 14 0v4" stroke="#8e62c8" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="20" cy="29" r="3.5" fill="#ffd45c"/><circle cx="29" cy="31" r="3" fill="#fff6e0"/></svg>',
    play: '<svg viewBox="0 0 48 48"><path d="M14 9 L40 24 L14 39 Z" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/></svg>',
    yes: '<svg viewBox="0 0 48 48"><path d="M10 25l9 9 19-20" stroke="#fff" stroke-width="7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    no: '<svg viewBox="0 0 48 48"><path d="M13 13l22 22M35 13L13 35" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M12 3 L21 14 H15 V21 H9 V14 H3 Z" fill="#ffd45c"/></svg>',
    lock: '<svg viewBox="0 0 48 48"><path d="M14 23v-7a10 10 0 0 1 20 0v7" stroke="#8a7a9a" stroke-width="6" fill="none"/><rect x="9" y="21" width="32" height="24" rx="6" fill="#d98700"/><rect x="8" y="20" width="31" height="23" rx="6" fill="#ffc93a"/><circle cx="23.5" cy="29.5" r="4" fill="#8a5a10"/><rect x="21.7" y="30" width="3.6" height="8" rx="1.8" fill="#8a5a10"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z" fill="#ffb81f" stroke="#d98700" stroke-width="1.2" stroke-linejoin="round"/></svg>',
    cup: (win) => `<svg class="cup${win ? ' win' : ''}" viewBox="0 0 48 48"><path d="M14 8h20v8a10 10 0 0 1-20 0z" fill="${win ? '#ffd45c' : '#e9cf8f'}" stroke="${win ? '#d98700' : '#c9ac6a'}" stroke-width="2"/><path d="M14 11H8a6 6 0 0 0 6 8M34 11h6a6 6 0 0 1-6 8" stroke="${win ? '#d98700' : '#c9ac6a'}" stroke-width="2.5" fill="none"/><rect x="21" y="26" width="6" height="7" fill="${win ? '#ffb81f' : '#d9bf80'}"/><rect x="14" y="33" width="20" height="7" rx="2" fill="${win ? '#8e62c8' : '#b9a6d6'}"/></svg>`,
  };
  const CARDS = [['#f26b5b', 17.3, 17.3], ['#f5b83d', 35.85, 17.3], ['#5cb85c', 17.3, 35.85], ['#4fa3e0', 35.85, 35.85]];
  const GAMES_SVG = '<svg viewBox="0 0 64 64" aria-hidden="true">' + CARDS.map(([c, x, y]) =>
    `<rect x="${x}" y="${y}" width="10.85" height="10.85" rx="2.4" fill="${c}" stroke="${LL.dark(c, 0.3)}" stroke-width="1.3"/>`).join('') + '</svg>';
  // a gold coin, paper-cut
  let coinImg = null;
  U.coinCanvas = function (size) {
    if (!coinImg) {
      const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
      x.fillStyle = '#d98700'; x.beginPath(); x.arc(50, 51, 40, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ffb81f'; x.beginPath(); x.arc(47, 47, 39, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ffd45c'; x.beginPath(); x.arc(47, 47, 28, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#d98700'; x.font = `700 40px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('★', 47, 49);
      coinImg = c;
    }
    const c = document.createElement('canvas'); c.width = c.height = size * 2; c.getContext('2d').drawImage(coinImg, 0, 0, size * 2, size * 2);
    return c;
  };

  // ---------- layout ----------
  // Works upright and sideways. The floor panel (L.mode): 'col' = columns of ten on the right, the whole height of the
  // screen (a tablet held sideways; the top bar ends left of it), 'grid' = rows of five on the right under the top bar (a
  // phone held sideways), 'low' = rows of five along the bottom (every upright screen). Low numbers are always at the
  // bottom, and 11 stands beside (or above) 1. The question card sits bottom left (sideways) or along the bottom
  // (upright); where it needs the panel's room the panel tucks away while a question is on.
  const L = { w: 0, h: 0, bh: 64, top: 80, tall: false, short: false, mode: 'col', fb: 70, chips: { right: 0, top: 0 }, panel: { x0: 0, y0: 0, x1: 0, y1: 0 }, tuck: false };
  U.L = L;
  let probe;
  function insets() {
    if (!probe) { probe = LL.el('div', '', document.body); probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;left:var(--sl);top:var(--st);right:var(--sr);bottom:var(--sb)'; }
    const r = probe.getBoundingClientRect();
    return { l: r.left, t: r.top, r: innerWidth - r.right, b: innerHeight - r.bottom };
  }
  U.layout = function () {
    const w = innerWidth, h = innerHeight, s = insets();
    L.w = w; L.h = h; L.s = s;
    L.small = Math.min(w, h) < 520;
    L.narrow = w < 560;
    document.documentElement.classList.toggle('narrow', L.narrow);
    document.documentElement.classList.toggle('small', L.small);
    document.documentElement.classList.toggle('short', h < 560 && w > h);
    L.bh = L.narrow ? 50 : L.small ? 54 : 66;
    L.top = s.t + L.bh + (L.narrow ? 40 : 10);
    L.short = h < 560 && w > h;
    L.tall = h > w && w < 1100;
    const nf = LL.topFloor(W.building), dh = L.small ? 32 : 42, gap = L.small ? 8 : 9, pad = 20;      // (pad: the panel's own edges)
    const five = nf === 9 ? 3 : 5;                                  // (Callum's nine floors: rows of three, bigger)
    let cols, rows, fb, pw, ph, top, x1 = w - s.r;
    L.mode = h >= w ? 'low' : L.short ? 'grid' : 'col';
    if (L.mode === 'col') {
      rows = Math.min(10, nf); cols = Math.ceil(nf / 10);
      fb = Math.min((h - s.t - s.b - pad - dh - rows * gap) / rows, 80);
      if (fb < 46) L.mode = 'grid';
    }
    if (L.mode !== 'col') { cols = five; rows = Math.ceil(nf / cols); }
    if (L.mode === 'grid') fb = LL.clamp(Math.min((h - L.top - s.b - pad - dh - rows * gap) / rows, (w * 0.43 - pad - (cols - 1) * gap) / cols), 40, 68);
    if (L.mode === 'low') fb = LL.clamp(Math.min((w - s.l - s.r - pad - (cols - 1) * gap) / cols, (h * 0.42 - pad - dh - rows * gap) / rows), 40, L.small ? 76 : 84);
    L.fb = Math.floor(fb); L.cols = cols; L.rows = rows;
    pw = cols * L.fb + (cols - 1) * gap + pad; ph = dh + rows * L.fb + rows * gap + pad;
    if (L.mode === 'col') top = s.t + Math.max(0, (h - s.t - s.b - ph) / 2);
    else if (L.mode === 'grid') top = Math.max(L.top, L.top + (h - L.top - s.b - ph) / 2);
    else { top = h - s.b - ph; x1 = (w + pw) / 2; }
    L.panel = { x0: x1 - pw, y0: top, x1, y1: top + ph };
    // the top bar's right end, and where a strip of small chips can hang under Sound and Music (net.js)
    const tr = L.mode === 'col' ? w - L.panel.x0 + 12 : s.r;
    L.chips.right = L.mode === 'grid' ? w - L.panel.x0 + 10 : tr; L.chips.top = L.top;
    const root = document.documentElement.style;
    root.setProperty('--bh', L.bh + 'px');
    if (panelEl) {
      panelEl.style.setProperty('--fb', L.fb + 'px'); panelEl.style.setProperty('--dh', dh + 'px'); panelEl.style.setProperty('--pg', gap + 'px');
      panelEl.style.setProperty('--pt', top + 'px'); panelEl.style.setProperty('--pr', (w - x1) + 'px');
      hud.style.setProperty('--tr', tr + 'px');
      panelEl.classList.toggle('low', L.mode === 'low');
      panelEl.style.gridTemplateColumns = `repeat(${cols}, ${L.fb}px)`;
      layoutButtons();
    }
    layoutHome();
    if (card) { tuck(); placeCard(card); G.cardResized(); }         // (the screen was turned with a question on)
    if (shopEl) layoutShop();
  };
  // The home screen. Sideways: the title in two lines with Play under it on the left, the building in the middle from top
  // to bottom, the four building cards two by two on the right. Upright: the title on top, the building, the cards in a
  // column beside it, Play at the bottom. (The title keeps clear of the coins and the clock.)
  let titleEl = null, homeLeft = null, homeRight = null, titleRow = false, placesEl = null, playEl = null;
  const H0 = { x0: 0, x1: 0, y0: 0, y1: 0 };       // the building's part of the home screen
  function layoutHome() {
    if (!homeEl || !titleEl) return;
    const w = L.w, h = L.h, s = L.s, wide = L.wide = w > h, st = homeEl.style, px = (k, v) => st.setProperty(k, Math.round(v) + 'px');
    homeEl.classList.toggle('wide', wide);
    const pb = L.small ? 72 : 92, under = s.t + L.bh + 14;          // (under the top bar)
    px('--pb', pb);
    titleEl.style.left = titleEl.style.top = ''; titleRow = false;
    let cw, ch, cg = L.small ? 10 : 14, ct;
    if (wide) {
      const tag = L.small && LL.HUB;                                // (clear of the all-games button's "Home" tag)
      const tf = LL.clamp(Math.min(w * 0.1, h * (tag ? 0.14 : 0.155)), 44, 128);
      px('--tf', tf);
      const hw = Math.max(titleEl.offsetWidth, playEl.offsetWidth) + 20, block = tf * 1.96 + pb + 26, foot = L.bh * 1.35 + s.b + 14;
      const ht = LL.clamp(under + (h - under - foot - block) / 2, under + (tag ? 14 : L.small ? -6 : 0), h);
      px('--hw', hw); px('--ht', ht); px('--hp', Math.min(ht + tf * 1.96 + (L.small ? 12 : 30), h - s.b - pb - 8));
      cw = LL.clamp(w * 0.128, 88, 172); ch = Math.min(cw * 1.2, (h - under - s.b - cg - 6) / 2); st.setProperty('--cc', 2);
      ct = under + Math.max(0, (h - under - s.b - 2 * ch - cg) / 2);
      H0.x0 = s.l + hw + 6; H0.x1 = w - s.r - 2 * cw - cg - 12; H0.y0 = s.t; H0.y1 = h - 8;
    } else {
      const tf = LL.clamp(Math.min(w * 0.11, h * 0.12), 40, 100);
      px('--tf', tf);
      if (!L.narrow && homeLeft.offsetWidth) {                      // the coins or the clock in its way: its own row under them
        const x0 = homeLeft.getBoundingClientRect().right + 14, x1 = homeRight.getBoundingClientRect().left - 14, tw = titleEl.offsetWidth;
        if (w / 2 - tw / 2 < x0 || w / 2 + tw / 2 > x1) { titleRow = true; titleEl.style.top = (s.t + L.bh + 30) + 'px'; }
      }
      H0.y0 = s.t + (L.narrow ? L.bh + 50 : titleRow ? L.bh + 24 : 0) + tf * 1.25 + 10; H0.y1 = h - s.b - pb - 20;
      cw = LL.clamp(w * 0.25, 84, 176); ch = Math.min(cw * 1.2, (H0.y1 - H0.y0 - 3 * cg - 6) / 4); st.setProperty('--cc', 1);
      ct = H0.y0 + 4 + Math.max(0, (H0.y1 - H0.y0 - 4 * ch - 3 * cg) / 2);
      H0.x0 = s.l; H0.x1 = w - s.r - cw - 12;
    }
    px('--cw', cw); px('--ch', ch); px('--cg', cg); px('--ct', ct);
    const cf = LL.clamp(cw * 0.125, 12, 20), cs = LL.clamp(cw * 0.085, 8, 13);
    px('--cf', cf); px('--cs', cs); px('--cp', Math.min(cw - 14, ch - Math.max(cf * 2, cs * 3 + 6) - 14));
  }
  U.cardClass = () => (L.tall ? 'tall' : L.short ? 'short' : '');
  // the question card: sizes for the screen, and where it sits
  let card = null, cardTop = 0;
  U.cardUp = () => !!card;
  function placeCard(c) {
    c.classList.toggle('tall', L.tall); c.classList.toggle('short', L.short);
    const st = c.style;
    if (L.tall) { const cell = LL.clamp((L.w - L.s.l - L.s.r - 90) / 6.2, 34, L.w < 640 ? 56 : 66); st.setProperty('--cell', cell + 'px'); st.setProperty('--btn', LL.clamp(cell * 1.45, 60, 96) + 'px'); st.setProperty('--pip', cell * 1.5 + 'px'); }
    else if (L.short) { st.setProperty('--cell', '34px'); st.setProperty('--btn', '58px'); st.setProperty('--pip', '50px'); }
    else {
      for (let cell = L.w < 1000 ? 46 : 52; cell >= 34; cell -= 4) {        // (smaller until it fits beside the panel)
        st.setProperty('--cell', cell + 'px'); st.setProperty('--btn', (cell + 32) + 'px'); st.setProperty('--pip', (cell * 1.6) + 'px');
        if (c.offsetWidth <= (L.tuck ? L.w - L.s.r : L.panel.x0 - 12) - L.s.l) break;
      }
    }
    if (!L.tall) {
      // centred in the room left of the panel (or in the whole width when the panel is tucked away)
      st.setProperty('--qx', ((L.s.l + (L.tuck ? L.w - L.s.r : L.panel.x0)) / 2) + 'px'); st.setProperty('--qtx', '-50%');
    }
    cardTop = c.offsetTop;             // (where it rests: its slide-in animation doesn't count)
  }
  U.cardChanged = function (c) {
    card = c;
    tuck();
    if (c) placeCard(c);
  };
  function tuck() { L.tuck = !!card && (L.mode !== 'col' || L.w < 960); if (panelEl) panelEl.classList.toggle('tuck', L.tuck); }
  // The part of the screen the 3D view should use (the camera fits its subject into it: world.js)
  const box = { x0: 0, y0: 0, x1: 0, y1: 0 };      // (one object, reused every frame)
  const setBox = (x0, y0, x1, y1) => { box.x0 = x0; box.y0 = y0; box.x1 = x1; box.y1 = y1; return box; };
  U.free = function () {
    if (mode === 'home') return setBox(H0.x0, H0.y0, H0.x1, H0.y1);
    if (mode === 'shop' && shopEl) {
      if (shopEl.classList.contains('side')) return setBox(L.s.l, L.s.t, L.shopX - 10, L.h - L.s.b);
      return setBox(L.s.l, L.s.t, L.w - L.s.r, L.shopY - 10);
    }
    if (mode === 'night' || mode === 'move') return setBox(0, 0, L.w, L.h);
    const low = L.mode === 'low', x1 = L.tuck || low ? L.w - L.s.r : L.panel.x0 - 8;
    let y1 = low && !L.tuck ? L.panel.y0 - 6 : L.h - L.s.b;
    if (card) y1 = cardTop - 6;
    return setBox(L.s.l, L.top, x1, Math.max(L.top + 60, y1));
  };

  // ---------- init ----------
  let mode = 'home';
  let hud, coinsEl, coinsNum, dotsEl, soundBtn, musicBtn, panelEl, dispEl, dispNum, dispUp, dispDn, homeEl, shopEl = null, bubLayer, exitBtn, shopTile;
  const fbEls = [];
  U.init = function () {
    U.root = document.getElementById('ui');
    bubLayer = LL.el('div', '', U.root);
    // the HUD
    hud = LL.el('div', 'llu-hud off', U.root);
    const top = LL.el('div', 'llu-top', hud), left = LL.el('div', 'llu-grp', top), right = LL.el('div', 'llu-grp', top);
    const homeBtn = tile(left, ICON.home, 'Home', () => askHome());
    homeBtn.classList.add('llu-home-btn');
    coinsEl = LL.el('div', 'llu-coins', left); coinsEl.appendChild(U.coinCanvas(40)); coinsNum = LL.el('span', '', coinsEl, String(LL.save.coins));
    LL.tap(coinsEl, () => say(LL.save.coins === 1 ? 'You have 1 coin!' : `You have ${LL.save.coins} coins!`));
    dotsEl = LL.el('div', 'llu-dots', left);
    soundBtn = tile(right, '', 'Sound', () => LL.audio.setSound(!LL.audio.mute, LL.audio.music, true)); soundBtn.classList.add('llu-snd');
    musicBtn = tile(right, '', 'Music', () => LL.audio.setSound(LL.audio.mute, !LL.audio.music, true)); musicBtn.classList.add('llu-snd');
    syncSound();
    LL.on('sound:changed', syncSound);
    if (LL.HUB) { const mid = LL.el('div', 'llu-mid', hud); mid.appendChild(U.makeClock()); }
    // the floor panel
    panelEl = LL.el('div', 'llu-panel off', U.root);
    dispEl = LL.el('div', 'llu-disp', panelEl);
    dispUp = LL.el('span', 'ar', dispEl, ICON.arrow); dispNum = LL.el('span', '', dispEl, '1'); dispDn = LL.el('span', 'ar dn', dispEl, ICON.arrow);
    for (let f = 1; f <= 20; f++) {
      const b = LL.el('button', 'llu-fb' + (f > 9 ? ' two' : '') + (f > 10 ? ' hi' : ''), null, `<svg class="shape" viewBox="0 0 100 100"></svg><span class="lbl">${f}</span>`);
      b.dataset.f = f; b.setAttribute('aria-label', 'Floor ' + f);
      LL.tap(b, () => pressFloor(f, b));
      fbEls[f] = b;
    }
    LL.on('lift:floor', (d) => { dispNum.textContent = d.floor; });
    LL.on('lift:moving', (d) => { const up = d.to > W.car.floor; dispUp.classList.toggle('on', up); dispDn.classList.toggle('on', !up); });
    LL.on('lift:arrived', (d) => { dispNum.textContent = d.floor; dispUp.classList.remove('on'); dispDn.classList.remove('on'); });
    // the home screen
    homeEl = LL.el('div', 'llu-home', U.root);
    const title = titleEl = LL.el('div', 'llu-title', homeEl);
    let word = LL.el('div', 'word', title);
    const TC = ['#ff6b5c', '#f5a623', '#5cb85c', '#4fa3e0', '#8e62c8', '#ff8fab'];
    'Little Lift'.split('').forEach((ch, i) => {
      const s = LL.el('span', ch === ' ' ? 'sp' : '', ch === ' ' ? title : word, ch === ' ' ? '' : ch);
      if (ch === ' ') word = LL.el('div', 'word', title);
      const c = TC[i % TC.length]; s.style.setProperty('--c', c); s.style.setProperty('--cd', LL.dark(c, 0.3)); s.style.animationDelay = (i * 0.12) + 's';
    });
    const homeTop = LL.el('div', 'llu-top', homeEl), hl = LL.el('div', 'llu-grp', homeTop), hr = LL.el('div', 'llu-grp', homeTop);
    homeLeft = hl; homeRight = hr;
    if (LL.HUB) {
      exitBtn = LL.el('button', 'llu-exit', hl, GAMES_SVG + '<span class="tag">Home</span>');
      exitBtn.setAttribute('aria-label', 'All games');
      LL.tap(exitBtn, () => { LL.sfx.pop(); LL.hush(); LL.hub.post({ hub: 'exit' }); });
    }
    const hc = LL.el('div', 'llu-coins', hl); hc.appendChild(U.coinCanvas(40)); const hcn = LL.el('span', '', hc, String(LL.save.coins));
    LL.tap(hc, () => say(LL.save.coins === 1 ? 'You have 1 coin!' : `You have ${LL.save.coins} coins!`));
    LL.on('coins:changed', (n) => { hcn.textContent = n; });
    if (LL.HUB) hl.appendChild(U.makeClock());           // (for grown-ups: tap for the settings, hold for admin)
    const s2 = tile(hr, '', 'Sound', () => LL.audio.setSound(!LL.audio.mute, LL.audio.music, true)); s2.classList.add('llu-snd');
    const m2 = tile(hr, '', 'Music', () => LL.audio.setSound(LL.audio.mute, !LL.audio.music, true)); m2.classList.add('llu-snd');
    homeSound = [s2, m2]; syncSound();
    const play = playEl = LL.el('button', 'llu-play', homeEl, ICON.play + '<span>Play</span>');
    play.setAttribute('aria-label', 'Play');
    LL.tap(play, () => U.startPlay());
    shopTile = tile(homeEl, ICON.shop, 'Shop', () => U.openShop());
    shopTile.classList.add('llu-shopt');
    buildCards();
    LL.on('coins:changed', (n) => { coinsNum.textContent = n; coinsEl.classList.remove('bump'); void coinsEl.offsetWidth; coinsEl.classList.add('bump'); syncShopTile(); });
    LL.on('trip:done', syncCards);
    LL.on('building:changed', () => { U.layout(); syncCards(); dispNum.textContent = '1'; dispUp.classList.remove('on'); dispDn.classList.remove('on'); applyButtonStyle(LL.look().buttons); });
    LL.on('trip:start', syncDots); LL.on('trip:progress', syncDots); LL.on('trip:stopped', syncDots); LL.on('trip:end', syncDots);
    applyButtonStyle(LL.look().buttons);
    U.layout();
    addEventListener('resize', () => U.layout());
    syncShopTile();
  };
  let homeSound = [];
  function tile(parent, icon, label, fn) {
    const b = LL.el('button', 'llu-tile', parent, icon + `<span class="lb">${label}</span>`);
    b.setAttribute('aria-label', label);
    if (fn) LL.tap(b, fn);
    return b;
  }
  const say = (t, o) => LL.say(t, o);
  function syncSound() {
    const A = LL.audio;
    for (const b of [soundBtn].concat(homeSound[0] || [])) if (b) { const s = b.querySelector('svg'); if (s) s.remove(); b.insertAdjacentHTML('afterbegin', A.mute ? ICON.soundOff : ICON.soundOn); }
    for (const b of [musicBtn].concat(homeSound[1] || [])) if (b) { const s = b.querySelector('svg'); if (s) s.remove(); b.insertAdjacentHTML('afterbegin', A.music ? ICON.musicOn : ICON.musicOff); }
  }
  function syncDots() {
    const t = G.trip;
    dotsEl.innerHTML = '';
    dotsEl.style.display = t ? '' : 'none';
    if (!t) return;
    const n = t.stops.length + 1;
    for (let i = 0; i < n; i++) LL.el('i', (i < t.index ? 'done' : i === t.index ? 'now' : '') + (i === n - 1 ? ' down' : ''), dotsEl);
  }
  function syncShopTile() {
    // the Shop tile glows when there are enough coins for something new
    const can = !LL.callum && cheapestNew() <= LL.save.coins;
    if (shopTile) shopTile.classList.toggle('ready', can);
  }

  // ---------- the buildings: picture cards on the home screen ----------
  // Open ones have their name, locked ones a padlock and a dot for every trip still to go (in rows of five). Every tap
  // is spoken. A newly opened one glows until it has been visited. (The top right corner of a card is net.js's.)
  const cardEls = {};
  function dotsHtml(n) { let s = ''; for (let i = 0; i < n; i++) s += `<i style="--i:${i}"></i>`; return s; }
  const tripsLeft = (b) => Math.max(0, b.trips - (LL.save.trips | 0));
  function buildCards() {
    placesEl = LL.el('div', 'llu-places', homeEl);
    for (const b of W.BUILDINGS) {
      const c = cardEls[b.id] = LL.el('button', 'llu-bcard', placesEl, `<span class="pic">${LL.buildingPic(b.id)}<span class="lock">${ICON.lock}</span></span><span class="nm">${b.name}</span><span class="llu-left"></span><span class="spark">${ICON.star}</span>`);
      c.dataset.b = b.id;
      LL.tap(c, () => tapCard(b, c));
    }
    syncCards();
  }
  function syncCards() {
    for (const b of W.BUILDINGS) {
      const c = cardEls[b.id], open = LL.buildingOpen(b), left = open ? 0 : tripsLeft(b);
      c.classList.toggle('locked', !open); c.classList.toggle('on', b === W.building);
      c.classList.toggle('new', open && b.trips > 0 && !LL.callum && b !== W.building && !LL.save.seen['b:' + b.id]);
      c.classList.remove('no');
      c.querySelector('.llu-left').innerHTML = dotsHtml(left);
      c.setAttribute('aria-label', open ? b.name : `${b.name}: ${LL.pl(left, 'more trip', 'more trips')} to open`);
    }
  }
  function tapCard(b, c) {
    if (mode !== 'home') return;
    if (!LL.buildingOpen(b)) {
      LL.sfx.tick(); c.classList.remove('no'); void c.offsetWidth; c.classList.add('no');
      say(`${LL.pl(tripsLeft(b), 'more trip', 'more trips')} to open ${b.the}!`);
      return;
    }
    if (b !== W.building) { goTo(b.id); LL.sfx.whoosh(); } else LL.sfx.pop();
    say(b.name + '!');
  }
  function goTo(id) {
    if (!LL.callum) LL.save.seen['b:' + id] = true;                 // (setBuilding saves)
    W.setBuilding(id); W.popUp();
  }
  // After a trip opened a building and the child tapped "Let's go!": the new place pops up in a wide shot, then the
  // camera swings down to the lift and the first trip there starts.
  U.moveTo = function (id) {
    mode = 'move';
    hud.classList.add('off'); panelEl.classList.add('off');
    W.view = 'home'; LL.sfx.whoosh();
    goTo(id); W.snapCamera();
    say(W.building.name + '!');
    LL.later(2600, () => {
      if (mode !== 'move' || LL.bedtime) return;
      mode = 'play';
      hud.classList.remove('off'); panelEl.classList.remove('off');
      W.view = 'play'; syncDots();
      LL.later(1100, () => { if (mode === 'play' && !G.trip && !LL.bedtime) G.start(); });
    });
  };
  // "New building!": a big picture, "Let's go!" or stay here (a picture of this building). Resolves choice: true = go.
  // Nobody taps: it asks once more, then the lift stays; at bedtime it goes away by itself after a moment.
  U.newBuilding = function (b) {
    if (closeAsk) closeAsk();                                       // ("Go home?" was still on the screen)
    const shade = LL.el('div', 'llu-shade', U.root), c = LL.el('div', 'llu-newb', U.root, `<h2>New building!</h2><div class="art">${LL.buildingPic(b.id)}</div><div class="side"><div class="nm">${b.name}</div><div class="row"></div></div>`);
    const row = c.querySelector('.row'), timers = [];
    const go = LL.el('button', 'go', row, ICON.play + "<span>Let's go!</span>"), stay = tile(row, `<span class="mini">${LL.buildingPic(W.building.id)}</span>`, 'Stay');
    stay.classList.add('stay');
    let lateN = 0, res; const choice = new Promise((r) => { res = r; });
    const end = (v) => { timers.forEach(LL.cancelLater); shade.remove(); c.remove(); res(v); };
    LL.tap(go, () => { LL.sfx.pop(); end(true); });
    LL.tap(stay, () => { LL.sfx.pop(); end(false); });
    LL.sfx.jingle(); U.confetti();
    const line = `New building! ${b.the[0].toUpperCase() + b.the.slice(1)} is open!`;
    say(line).then(() => { if (c.isConnected) say("Let's go there!", { queue: true }); });
    timers.push(LL.later(12000, () => say("Tap the green button to go to " + b.the + '!')), LL.later(30000, () => end(false)));
    (function late() { timers.push(LL.later(1000, () => { if (LL.hub.timeUp() && ++lateN > 4) end(false); else late(); })); })();
    return { choice, close: () => end(false) };
  };
  // The big number when the lift stops on a floor above 10, with a full ten and the rest beside it.
  U.floorCard = function (f) {
    const c = LL.el('div', 'llu-big', U.root), fr = U.free(), wide = fr.x1 - fr.x0, h = fr.y1 - fr.y0;
    c.style.setProperty('--c', LL.dark(W.doorColor(f), 0.12)); c.style.setProperty('--bf', Math.round(LL.clamp(Math.min(wide * 0.2, h * 0.24), 50, 130)) + 'px');
    c.style.left = (fr.x0 + fr.x1) / 2 + 'px'; c.style.top = fr.y0 + 4 + 'px';
    let dots = ''; for (let i = 0; i < 10; i++) dots += `<i class="${i < f - 10 ? 'on' : ''}"></i>`;
    c.innerHTML = `<span>${f}</span><span class="tens"><span class="ten a">${'<i></i>'.repeat(10)}</span><span class="ten b">${dots}</span></span>`;
    return { close() { c.classList.add('out'); LL.later(300, () => c.remove()); } };
  };

  // ---------- the floor panel ----------
  // Low numbers at the bottom, like the building. Columns of ten: 11 stands beside 1, 12 beside 2; rows of five: 1-5,
  // 6-10, 11-15, 16-20 from the bottom up (Callum: rows of three).
  function layoutButtons() {
    const nf = LL.topFloor(W.building), { cols, rows, mode: m } = L;
    for (let f = 1; f <= 20; f++) {
      const b = fbEls[f];
      if (f > nf) { b.remove(); continue; }
      const c = m === 'col' ? Math.floor((f - 1) / 10) : (f - 1) % cols, r = m === 'col' ? (f - 1) % 10 : Math.floor((f - 1) / cols);
      b.style.gridColumn = c + 1; b.style.gridRow = rows - r + 1;                 // (row 1 is the display)
      if (b.parentNode !== panelEl) panelEl.appendChild(b);
    }
  }
  function pressFloor(f, b) {
    if (mode !== 'play') return;
    const ok = G.press(f);
    if (!ok) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); }
  }
  U.panelGlow = (f) => { for (let i = 1; i <= 20; i++) fbEls[i].classList.toggle('glow', i === f); };
  U.panelTarget = (f) => { for (let i = 1; i <= 20; i++) fbEls[i].classList.toggle('target', i === f); };
  // button styles (a decoration)
  const CANDY = ['#ff6b5c', '#f5a623', '#ffcf3a', '#6fc45a', '#19a79b', '#4fa3e0', '#5d73e8', '#8e62c8', '#ff8fab'];
  const SHAPES = {
    star: '<path d="M50 4l13 28 30 3-23 21 7 30-27-16-27 16 7-30L7 35l30-3z"/>',
    heart: '<path d="M50 90 C10 62 2 40 14 22 C26 6 46 12 50 28 C54 12 74 6 86 22 C98 40 90 62 50 90Z"/>',
    flower: '<g>' + [0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${50 + Math.cos(i * Math.PI / 3) * 27}" cy="${50 + Math.sin(i * Math.PI / 3) * 27}" r="22"/>`).join('') + '<circle cx="50" cy="50" r="26"/></g>',
  };
  function applyButtonStyle(style, el) {
    const panel = el || panelEl;
    panel.classList.remove('bs-round', 'bs-candy', 'bs-star', 'bs-heart', 'bs-flower');
    panel.classList.add('bs-' + (style || 'round'));
    (el ? [...el.querySelectorAll('.llu-fb')] : fbEls.slice(1)).forEach((b) => {
      const f = +b.dataset.f || 1, c = CANDY[(f - 1) % 9];
      b.style.setProperty('--c', c); b.style.setProperty('--cd', LL.dark(c, 0.25));
      const sh = b.querySelector('.shape');
      if (sh && SHAPES[style]) sh.innerHTML = `<g fill="${LL.dark(c, 0.22)}" transform="translate(3 4)">${SHAPES[style]}</g><g fill="${c}">${SHAPES[style]}</g>`;
    });
  }
  U.applyButtonStyle = applyButtonStyle;

  // ---------- bubbles over the people (their floor) and counting badges ----------
  const bubs = new Map(), proj = { x: 0, y: 0, behind: false }, seen = new Set();   // (reused every frame: no garbage)
  let marksMap = null;
  U.marksChanged = (m) => { marksMap = m; };
  function updateBubbles() {
    const showDest = mode === 'play' && !card && G.phase !== 'done';
    seen.clear();
    for (let i = 0; i < W.people.length; i++) {
      const p = W.people[i];
      let txt = null, cls = '';
      if (marksMap && marksMap.has(p)) { txt = marksMap.get(p); cls = 'mark'; }
      else if (showDest && p.dest && (p.showDest || G.waiting.includes(p))) { txt = String(p.dest); cls = p.showDest && G.read ? 'big' : ''; }
      if (txt == null) continue;
      seen.add(p);
      let b = bubs.get(p);
      if (!b) { b = LL.el('div', 'llu-bub', bubLayer); bubs.set(p, b); b._t = ''; b._c = null; b._x = b._y = NaN; b._b = false; }
      let measure = false;
      if (b._t !== txt) { b.textContent = txt; b._t = txt; measure = true; }
      if (b._c !== cls) { b.className = 'llu-bub ' + cls; b._c = cls; measure = true; if (cls !== 'mark') b.style.setProperty('--c', W.doorColor(+txt || 1)); }
      if (measure) { b._w = b.offsetWidth; b._h = b.offsetHeight; }       // (measured only when it changes)
      W.project(p.mesh.position.x, W.headY(p) + 0.18, p.mesh.position.z, proj);
      // (the back row of the queue holds its numbers higher, a whole line where it is tight, so none covers another)
      const up = p.back && cls === '' ? (b._h + 5) * (L.small || p.back > 6 ? 1 : 0.6) : 0;
      const bx = Math.round(proj.x - b._w / 2), by = Math.round(proj.y - b._h - 8 - up);
      if (bx !== b._x || by !== b._y) { b._x = bx; b._y = by; b.style.transform = `translate(${bx}px, ${by}px)`; }
      if (proj.behind !== b._b) { b._b = proj.behind; b.style.display = proj.behind ? 'none' : ''; }
    }
    for (const [p, b] of bubs) if (!seen.has(p)) { b.remove(); bubs.delete(p); }
  }

  // ---------- screens ----------
  U.playing = () => mode === 'play';
  U.homeShown = () => mode === 'home';
  U.showHome = function () {
    mode = 'home';
    homeEl.classList.remove('off'); hud.classList.add('off'); panelEl.classList.add('off');
    layoutHome(); syncCards();
    W.view = 'home';
    syncShopTile();
  };
  U.startPlay = function () {
    if (LL.bedtime) return;
    if (LL.hub.timeUp()) { say('Time for bed, little lift!'); return; }
    LL.sfx.pop();
    mode = 'play';
    homeEl.classList.add('off'); hud.classList.remove('off'); panelEl.classList.remove('off');
    W.view = 'play';
    LL.music.start();
    syncDots();
    LL.emit('play:start');
    LL.later(1100, () => { if (mode === 'play' && !G.trip && !LL.bedtime) G.start(); });
  };
  let closeAsk = null;
  function askHome() {
    if (closeAsk) return;
    if (!G.trip) { goHome(); return; }
    // a trip is on: a spoken "Go home?" with big Yes/No pictures
    const shade = LL.el('div', 'llu-shade', U.root), c = LL.el('div', 'llu-card', U.root, '<div>Go home?</div>');
    const row = LL.el('div', 'row', c);
    const yes = LL.el('button', 'llu-yn yes', row, ICON.yes), no = LL.el('button', 'llu-yn no', row, ICON.no);
    const close = closeAsk = () => { closeAsk = null; shade.remove(); c.remove(); };
    LL.tap(yes, () => { close(); goHome(); });
    LL.tap(no, () => { close(); LL.sfx.pop(); });
    LL.tap(shade, () => { close(); });
    say('Go home?');
  }
  function goHome() {
    if (LL.bedtime) return;
    LL.sfx.pop(); LL.hush();
    G.stop(false, true);
    if (W.doorsOpen()) W.doors(false);
    U.showHome();
  }

  // ---------- trip-done banner ----------
  U.tripBanner = function (n, coins) {
    const b = LL.el('div', 'llu-banner', U.root, '<h2>Trip done!</h2>');
    const path = LL.el('div', 'llu-path', b), inRow = ((n - 1) % 5) + 1, trophy = n % 5 === 0;
    for (let i = 1; i <= 4; i++) { const s = LL.el('div', 'slot' + (i <= inRow ? ' on' : '') + (i === inRow ? ' now' : ''), path); if (i <= inRow) s.innerHTML = ICON.star; }
    path.insertAdjacentHTML('beforeend', ICON.cup(trophy));
    // the next building is near: its picture with a padlock and the trips still to go
    const near = LL.callum ? null : W.BUILDINGS.find((x) => x.trips > n);
    if (near && near.trips - n <= 3) LL.el('div', 'next', b, `<span class="pic">${LL.buildingPic(near.id)}<span class="lock">${ICON.lock}</span></span><span class="llu-left">${dotsHtml(near.trips - n)}</span>`);
    const c = LL.el('div', 'coins', b); c.appendChild(U.coinCanvas(38)); LL.el('span', '', c, '+' + coins);
    LL.sfx.cheer();
    if (trophy) U.confetti();
    LL.later(700, () => { LL.emit('coins:changed', LL.save.coins); LL.sfx.coin(); });
    return { close() { b.classList.add('out'); LL.later(400, () => b.remove()); } };
  };
  U.confetti = function () {
    const cols = [P.coral, P.honey, P.teal, P.berry, P.leaf, P.rose];
    for (let i = 0; i < 40; i++) {
      const c = LL.el('div', 'llu-confetti', U.root);
      c.style.left = Math.random() * 100 + 'vw'; c.style.background = cols[i % cols.length];
      c.style.animationDuration = (1.8 + Math.random() * 1.6) + 's'; c.style.animationDelay = Math.random() * 0.5 + 's';
      LL.later(4200, () => c.remove());
    }
  };
  U.toast = function (html, ms = 1400) { const t = LL.el('div', 'llu-toast', U.root, html); LL.later(ms, () => t.remove()); return t; };
  U.coinTarget = () => (mode === 'shop' ? document.querySelector('.lls .llu-coins canvas') : coinsEl.querySelector('canvas'));
  U.hideAll = function () { if (closeAsk) closeAsk(); hud.classList.add('off'); panelEl.classList.add('off'); homeEl.classList.add('off'); if (shopEl) U.closeShop(true); mode = 'night'; };

  // ---------- goodnight overlay ----------
  let nightEl = null;
  U.night = function (on) {
    if (!on) { if (nightEl) nightEl.remove(); nightEl = null; return; }
    if (nightEl) return;
    nightEl = LL.el('div', 'llu-night', U.root, '<svg class="moon" viewBox="0 0 24 24"><path d="M15.5 3.2a9.3 9.3 0 1 0 5.6 13.7A7.6 7.6 0 0 1 15.5 3.2z" fill="#fff3b8"/>'
      + '<circle cx="9.5" cy="15.5" r="1.1" fill="#f2c94c"/><circle cx="13.5" cy="18.2" r=".8" fill="#f2c94c"/></svg><div class="zzz">z z z</div>');
    for (let i = 0; i < 18; i++) { const s = LL.el('i', 'star', nightEl); s.style.left = (4 + Math.random() * 92) + '%'; s.style.top = (3 + Math.random() * 40) + '%'; s.style.animationDelay = (Math.random() * 2) + 's'; }
    requestAnimationFrame(() => requestAnimationFrame(() => nightEl && nightEl.classList.add('on')));
  };

  // ---------- play clock chip (hub mode) ----------
  const clocks = [];
  const CLOCK_SVG = '<svg class="ic-clock" viewBox="0 0 24 24" aria-hidden="true">'
    + '<circle cx="12" cy="13" r="9.5" fill="#f26b5b"/><circle cx="12" cy="13" r="7" fill="#fffdf6"/>'
    + '<rect x="9.5" y="1.2" width="5" height="2.6" rx="1.2" fill="#f26b5b"/>'
    + '<path d="M12 13V8.6M12 13l3 1.8" stroke="#3a2a3c" stroke-width="2" stroke-linecap="round" fill="none"/>'
    + '<circle cx="12" cy="13" r="1.3" fill="#3a2a3c"/></svg>'
    + '<svg class="ic-moon" viewBox="0 0 24 24" aria-hidden="true">'
    + '<path d="M15.5 3.2a9.3 9.3 0 1 0 5.6 13.7A7.6 7.6 0 0 1 15.5 3.2z" fill="#fff3b8"/>'
    + '<circle cx="9.5" cy="15.5" r="1.1" fill="#f2c94c"/><circle cx="13.5" cy="18.2" r=".8" fill="#f2c94c"/></svg>';
  // For grown-ups: a tap asks the hub for its settings ({hub:'settings'}), a press held 3 s for its admin panel
  // ({hub:'admin'}), with a green ring filling round the chip meanwhile (from 0.25 s; sliding 40 px away cancels).
  U.makeClock = function () {
    const c = LL.el('div', 'llu-clock hidden', null, CLOCK_SVG + '<span class="t"></span>');
    c.setAttribute('aria-label', 'Time left (grown-ups: tap for settings)');
    clockPress(c);
    clocks.push(c); syncClock(true);
    return c;
  };
  function clockPress(c) {
    let timer = 0, ring = null, down = null;
    const end = () => { clearTimeout(timer); timer = 0; if (ring) ring.remove(); ring = null; c.classList.remove('pressed'); };
    c.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      end(); down = { x: e.clientX, y: e.clientY };
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      c.classList.add('pressed');
      const r = c.getBoundingClientRect(), g = 5, w = r.width + 2 * g, h = r.height + 2 * g;
      ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      ring.setAttribute('class', 'llu-hring');
      ring.setAttribute('width', w + 8); ring.setAttribute('height', h + 8);
      ring.style.left = (r.left - g - 4) + 'px'; ring.style.top = (r.top - g - 4) + 'px';
      const rect = (cls) => `<rect class="${cls}" x="4" y="4" width="${w}" height="${h}" rx="${h / 2}" pathLength="100"/>`;
      ring.innerHTML = rect('bg') + rect('fg');
      ring.querySelector('.bg').style.opacity = '0';
      document.body.appendChild(ring);
      ring.getBoundingClientRect();
      ring.classList.add('hr-on');
      setTimeout(() => { if (ring) ring.querySelector('.bg').style.opacity = '1'; }, 250);
      timer = setTimeout(() => { timer = 0; down = null; end(); LL.hub.post({ hub: 'admin' }); }, 3000);
    });
    c.addEventListener('pointermove', (e) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 40) { down = null; end(); } });
    c.addEventListener('pointerup', (e) => {
      if (!down) return;
      const d = down; down = null; end();
      LL.audio.unlock();
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) <= 40) LL.hub.post({ hub: 'settings' });
    });
    c.addEventListener('pointercancel', () => { down = null; end(); });
  }
  let clockKey = '';
  function syncClock(force) {
    const H = LL.hub, on = LL.HUB && H.limit > 0 && H.left != null, key = on ? H.left : 'off';
    if (key === clockKey && !force) return;
    clockKey = key;
    const was = clocks.length > 0 && !clocks[0].classList.contains('hidden');
    for (const c of clocks) {
      c.classList.toggle('hidden', !on);
      if (!on) continue;
      c.classList.toggle('late', H.left <= 60);
      c.lastChild.textContent = `${Math.floor(H.left / 60)}:${String(H.left % 60).padStart(2, '0')}`;
    }
    if (was !== on && L.w) layoutHome();            // (the clock came or went)
  }
  if (LL.HUB) LL.on('hub:time', () => syncClock());

  // ---------- the shop: decorations for the lift ----------
  // Try on with one tap (the lift shows it at once), buy with a second ("Tap again to buy!"). The free ones are
  // always owned. Callum mode: everything is free and never saved as bought (his own look, LL.look()).
  const SHOP = [
    { id: 'paint', label: 'Colour', say: 'Colours for the lift!', items: [['cream', 'Cream', 0], ['coral', 'Coral', 5], ['sky', 'Sky', 5], ['mint', 'Mint', 5], ['honey', 'Honey', 6], ['plum', 'Plum', 6], ['rose', 'Rose', 6]] },
    { id: 'buttons', label: 'Buttons', say: 'Buttons!', items: [['round', 'Round', 0], ['candy', 'Rainbow', 8], ['star', 'Stars', 10], ['heart', 'Hearts', 10], ['flower', 'Flowers', 12]] },
    { id: 'lights', label: 'Lights', say: 'Lights for the lift!', items: [['plain', 'Lamp', 0], ['fairy', 'Fairy lights', 10], ['lanterns', 'Lanterns', 12], ['disco', 'Disco ball', 15]] },
    { id: 'paper', label: 'Wallpaper', say: 'Wallpaper!', items: [['plain', 'Plain', 0], ['stripes', 'Stripes', 6], ['dots', 'Dots', 6], ['stars', 'Stars', 8], ['leaves', 'Leaves', 8]] },
    { id: 'bell', label: 'Bell', say: 'Bells! Tap one to hear it!', items: [['dingdong', 'Ding dong', 0], ['chime', 'Chime', 6], ['xylo', 'Xylophone', 8], ['cuckoo', 'Cuckoo', 10]] },
  ];
  U.SHOP = SHOP;
  const priceOf = (cat, id) => { const c = SHOP.find((x) => x.id === cat), it = c && c.items.find((x) => x[0] === id); return it ? it[2] : 0; };
  U.owns = (cat, id) => LL.callum || priceOf(cat, id) === 0 || LL.save.owned.includes(cat + ':' + id);
  function cheapestNew() {
    let m = Infinity;
    for (const c of SHOP) for (const it of c.items) if (!U.owns(c.id, it[0])) m = Math.min(m, it[2]);
    return m;
  }
  // (a look item the save says is in use but that isn't owned goes back to the free one)
  (function () { const look = LL.save.look, def = LL.DEFAULT_LOOK(); for (const k in def) if (!U.owns(k, look[k]) || !priceOfKnown(k, look[k])) look[k] = def[k]; })();
  function priceOfKnown(cat, id) { const c = SHOP.find((x) => x.id === cat); return !!(c && c.items.find((x) => x[0] === id)); }

  let shopTab = 'paint', trying = null, preview = null, prevEl = null;
  U.openShop = function () {
    if (shopEl || LL.bedtime) return;
    LL.sfx.pop();
    mode = 'shop';
    homeEl.classList.add('off');
    preview = Object.assign({}, LL.look());
    shopEl = LL.el('div', 'lls', U.root);
    const head = LL.el('div', 'lls-head', shopEl);
    const back = tile(head, ICON.home, 'Home', () => U.closeShop()); back.style.flex = 'none';
    LL.el('h2', '', head, 'Shop');
    const cc = LL.el('div', 'llu-coins', head); cc.appendChild(U.coinCanvas(40)); const ccn = LL.el('span', '', cc, String(LL.save.coins));
    shopEl._coins = ccn;
    const go = tile(head, ICON.play, 'Play!', () => { U.closeShop(); U.startPlay(); });
    go.classList.add('lls-go');
    const tabs = LL.el('div', 'lls-tabs', shopEl);
    SHOP.forEach((c) => {
      const t = tile(tabs, '', c.label, () => { shopTab = c.id; trying = null; LL.sfx.click(); say(c.say); drawShop(); });
      t.classList.add('lls-tab'); t.dataset.tab = c.id;
      t.prepend(tabPic(c.id));
    });
    prevEl = LL.el('div', 'lls-prev', shopEl);
    LL.el('div', 'lls-grid', shopEl);
    W.view = 'shop';
    if (W.doorsOpen()) W.doors(false);
    layoutShop();
    drawShop();
    say(LL.callum ? 'The shop! Everything is free for you! Tap to choose!' : 'The shop! Tap a thing to try it on!');
  };
  function layoutShop() { if (!shopEl) return; const side = L.w > L.h * 1.05; shopEl.classList.toggle('side', side); shopEl.classList.toggle('low', !side); L.shopX = shopEl.offsetLeft; L.shopY = shopEl.offsetTop; }
  U.closeShop = function (quiet) {
    if (!shopEl) return;
    shopEl.remove(); shopEl = null; trying = null;
    W.setLook(LL.look()); applyButtonStyle(LL.look().buttons);      // a thing only tried on goes back
    if (!quiet) { LL.sfx.pop(); U.showHome(); }
  };
  function drawShop() {
    if (!shopEl) return;
    shopEl.querySelectorAll('.lls-tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === shopTab));
    const grid = shopEl.querySelector('.lls-grid'), cat = SHOP.find((c) => c.id === shopTab), look = LL.look();
    grid.innerHTML = '';
    prevEl.innerHTML = '';
    if (shopTab === 'buttons') {               // a few buttons in the style being tried
      prevEl.className = 'lls-prev llu-panel-prev';
      for (const f of [1, 2, 3]) { const b = LL.el('button', 'llu-fb', prevEl, `<svg class="shape" viewBox="0 0 100 100"></svg><span class="lbl">${f}</span>`); b.dataset.f = f; }
      applyButtonStyle(preview.buttons, prevEl);
    } else prevEl.className = 'lls-prev';
    for (const [id, name, price] of cat.items) {
      const own = U.owns(cat.id, id), on = look[cat.id] === id && !trying, tr = trying === id;
      const b = tile(grid, '', name, () => tapItem(cat, id, name, price));
      b.classList.add('lls-item'); b.classList.toggle('on', on || (own && preview[cat.id] === id && !trying)); b.classList.toggle('trying', tr);
      b.prepend(itemPic(cat.id, id));
      if (!own) { const p = LL.el('span', 'price', b); p.appendChild(U.coinCanvas(20)); LL.el('span', '', p, String(price)); }
      if (tr) LL.el('span', 'again', b, 'Tap again!');
    }
    shopEl._coins.textContent = LL.save.coins;
  }
  function tapItem(cat, id, name, price) {
    const look = LL.look();
    const show = () => { preview[cat.id] = id; W.setLook(preview); if (cat.id === 'buttons') applyButtonStyle(preview.buttons, prevEl); if (cat.id === 'bell') LL.sfx.bell(id); };
    if (U.owns(cat.id, id)) {
      trying = null; look[cat.id] = id; LL.saveNow(); show(); LL.sfx.sparkle();
      applyButtonStyle(look.buttons);
      if (cat.id !== 'bell') say(name + '!');
      drawShop(); return;
    }
    if (trying !== id) {                       // first tap: try it on
      trying = id; show(); LL.sfx.click();
      say(`${name}! ${price} coins. Tap again to buy!`);
      drawShop(); return;
    }
    if (LL.save.coins < price) {               // second tap without enough coins: how many more
      const more = price - LL.save.coins;
      LL.sfx.wrong();
      say(more === 1 ? 'You need 1 more coin! Keep riding the lift!' : `You need ${more} more coins! Keep riding the lift!`);
      return;
    }
    LL.save.coins -= price; LL.save.owned.push(cat.id + ':' + id); look[cat.id] = id; LL.saveNow();
    trying = null; show(); applyButtonStyle(look.buttons);
    LL.emit('coins:changed', LL.save.coins);
    LL.sfx.jingle(); U.confetti();
    say(`It's yours! ${name}!`);
    drawShop();
  }
  // tile pictures, drawn once each
  const picCache = {};
  function itemPic(cat, id) {
    const key = cat + ':' + id;
    if (!picCache[key]) {
      const c = document.createElement('canvas'); c.width = c.height = 144; const x = c.getContext('2d');
      x.scale(1.44, 1.44); x.lineJoin = 'round';
      if (cat === 'paint') {
        const col = W.PAINTS[id];
        x.fillStyle = LL.dark(col, 0.25); rr(x, 24, 26, 56, 64, 10); x.fill();
        x.fillStyle = col; rr(x, 22, 24, 54, 62, 10); x.fill();
        x.fillStyle = 'rgba(255,255,255,.75)'; rr(x, 30, 34, 38, 44, 6); x.fill();
        x.fillStyle = LL.dark(col, 0.2); x.fillRect(46, 34, 2, 44);
        x.strokeStyle = LL.dark(col, 0.35); x.lineWidth = 3; rr(x, 22, 24, 54, 62, 10); x.stroke();
      } else if (cat === 'buttons') {
        const cols = id === 'candy' ? ['#ff6b5c', '#6fc45a', '#4fa3e0'] : id === 'round' ? ['#fff6e0', '#fff6e0', '#fff6e0'] : ['#ff8fab', '#ffcf3a', '#8e62c8'];
        [[30, 30], [70, 30], [50, 68]].forEach(([cx, cy], i) => {
          x.save(); x.translate(cx, cy); x.scale(0.34, 0.34); x.translate(-50, -50);
          const p = id === 'star' ? new Path2D('M50 4l13 28 30 3-23 21 7 30-27-16-27 16 7-30L7 35l30-3z') : id === 'heart' ? new Path2D('M50 90 C10 62 2 40 14 22 C26 6 46 12 50 28 C54 12 74 6 86 22 C98 40 90 62 50 90Z') : null;
          if (id === 'flower') { x.fillStyle = cols[i]; for (let k = 0; k < 6; k++) { x.beginPath(); x.arc(50 + Math.cos(k * Math.PI / 3) * 27, 50 + Math.sin(k * Math.PI / 3) * 27, 22, 0, 7); x.fill(); } x.beginPath(); x.arc(50, 50, 26, 0, 7); x.fill(); }
          else if (p) { x.fillStyle = LL.dark(cols[i], 0.2); x.save(); x.translate(3, 4); x.fill(p); x.restore(); x.fillStyle = cols[i]; x.fill(p); }
          else { x.fillStyle = id === 'round' ? '#b9a6d6' : LL.dark(cols[i], 0.25); x.beginPath(); x.arc(50, 50, 48, 0, 7); x.fill(); x.fillStyle = cols[i]; x.beginPath(); x.arc(48, 47, 42, 0, 7); x.fill(); }
          x.fillStyle = id === 'round' ? '#6f47a8' : '#fff'; x.font = `700 46px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(i + 1), 50, 52);
          x.restore();
        });
      } else if (cat === 'lights') {
        if (id === 'plain') { x.fillStyle = '#fff3c4'; x.beginPath(); x.arc(50, 52, 26, 0, 7); x.fill(); x.fillStyle = '#ffd45c'; x.beginPath(); x.arc(50, 52, 16, 0, 7); x.fill(); x.fillStyle = '#b9a6d6'; x.fillRect(44, 18, 12, 12); }
        else if (id === 'fairy') { x.strokeStyle = '#8a7a9a'; x.lineWidth = 2; x.beginPath(); x.moveTo(8, 34); x.quadraticCurveTo(50, 70, 92, 34); x.stroke(); ['#ff6b5c', '#ffd45c', '#6fc45a', '#5d9df7', '#ff8fab', '#ffd45c', '#ff6b5c'].forEach((c, i) => { const t = (i + 0.5) / 7, px = 8 + 84 * t, py = 34 + (1 - Math.pow(2 * t - 1, 2)) * 18 + 8; x.fillStyle = c; x.beginPath(); x.ellipse(px, py, 6, 8, 0, 0, 7); x.fill(); }); }
        else if (id === 'lanterns') { [[30, '#ffb81f'], [70, '#ff6b5c']].forEach(([cx, c]) => { x.strokeStyle = '#8a7a9a'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, 8); x.lineTo(cx, 30); x.stroke(); x.fillStyle = c; x.beginPath(); x.ellipse(cx, 52, 18, 22, 0, 0, 7); x.fill(); x.fillStyle = '#d98700'; x.fillRect(cx - 10, 28, 20, 6); x.fillRect(cx - 10, 72, 20, 6); }); }
        else { x.strokeStyle = '#8a7a9a'; x.lineWidth = 2; x.beginPath(); x.moveTo(50, 6); x.lineTo(50, 26); x.stroke(); x.fillStyle = '#c9d2e2'; x.beginPath(); x.arc(50, 52, 26, 0, 7); x.fill(); for (let i = 0; i < 16; i++) { x.fillStyle = ['#ff8fab', '#7cc4f0', '#ffd45c', '#fff'][i % 4]; x.fillRect(32 + (i % 4) * 9, 36 + Math.floor(i / 4) * 8, 7, 6); } }
      } else if (cat === 'paper') {
        const t = W.paperTex(id).image;
        x.save(); rr(x, 14, 14, 72, 72, 12); x.clip(); x.drawImage(t, 0, 0, 256, 192, 6, 14, 96, 72); x.restore();
        x.strokeStyle = '#d9b57f'; x.lineWidth = 3; rr(x, 14, 14, 72, 72, 12); x.stroke();
      } else if (cat === 'bell') {
        const col = { dingdong: '#ffb81f', chime: '#7cc4f0', xylo: '#ff8fab', cuckoo: '#8fe0c4' }[id];
        x.fillStyle = LL.dark(col, 0.25); x.beginPath(); x.moveTo(30, 70); x.quadraticCurveTo(30, 24, 52, 24); x.quadraticCurveTo(74, 24, 74, 70); x.closePath(); x.fill();
        x.fillStyle = col; x.beginPath(); x.moveTo(28, 68); x.quadraticCurveTo(28, 22, 50, 22); x.quadraticCurveTo(72, 22, 72, 68); x.closePath(); x.fill();
        x.fillStyle = LL.dark(col, 0.3); x.fillRect(22, 66, 56, 8); x.beginPath(); x.arc(50, 80, 7, 0, 7); x.fill();
        const notes = { dingdong: 2, chime: 3, xylo: 4, cuckoo: 1 }[id];
        for (let i = 0; i < notes; i++) { x.fillStyle = '#8e62c8'; x.beginPath(); x.arc(80 + (i % 2) * 6, 22 + i * 14, 4, 0, 7); x.fill(); x.fillRect(83 + (i % 2) * 6, 10 + i * 14, 2, 12); }
      }
      picCache[key] = c;
    }
    const out = document.createElement('canvas'); out.width = out.height = 144; out.getContext('2d').drawImage(picCache[key], 0, 0);
    return out;
  }
  function tabPic(cat) {
    const first = { paint: 'coral', buttons: 'candy', lights: 'fairy', paper: 'stripes', bell: 'dingdong' }[cat];
    return itemPic(cat, first);
  }
  function rr(x, X, Y, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h); }

  U.update = function () {
    updateBubbles();
  };
})();
