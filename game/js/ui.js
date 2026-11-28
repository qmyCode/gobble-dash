// ui.js — every DOM overlay: HUD, farmer proximity bar, progress bar,
// transient score flashes, stage banners, countdown, and the end screens.

const $ = (id) => document.getElementById(id);

export class UI {
  constructor() {
    this.hud = $('hud');
    this.score = $('hud-score');
    this.dist = $('hud-dist');
    this.stage = $('hud-stage');
    this.corn = $('hud-corn');
    this.farmerFill = $('farmer-fill');
    this.farmerDanger = $('farmer-danger');
    this.progressFill = $('progress-fill');
    this.flashEl = $('flash');
    this.banner = $('banner');
    this.bannerTitle = $('banner-title');
    this.bannerSub = $('banner-sub');
    this.countdownEl = $('countdown');
    this.titleScreen = $('title-screen');
    this.pauseScreen = $('pause-screen');
    this.caughtScreen = $('caught-screen');
    this.escapedScreen = $('escaped-screen');
    this.flashTimer = null;
    this.lastHud = { score: -1, dist: -1, corn: -1 };
  }

  hideOverlays() {
    for (const el of [this.titleScreen, this.pauseScreen, this.caughtScreen, this.escapedScreen]) {
      el.classList.add('hidden');
    }
  }

  showTitle() { this.hideOverlays(); this.titleScreen.classList.remove('hidden'); this.hud.classList.add('hidden'); }
  showPause() { this.pauseScreen.classList.remove('hidden'); }
  hidePause() { this.pauseScreen.classList.add('hidden'); }
  showHUD() { this.hud.classList.remove('hidden'); }

  updateHUD({ score, dist, corn, stageName, gap01, danger }) {
    const s = Math.floor(score);
    if (s !== this.lastHud.score) { this.score.textContent = s.toLocaleString('en-US'); this.lastHud.score = s; }
    const d = Math.floor(dist);
    if (d !== this.lastHud.dist) {
      this.dist.textContent = d;
      this.progressFill.style.width = Math.min(100, (dist / 1000) * 100) + '%';
      this.lastHud.dist = d;
    }
    if (corn !== this.lastHud.corn) { this.corn.textContent = corn; this.lastHud.corn = corn; }
    if (stageName !== this.lastHud.stage) { this.stage.textContent = stageName; this.lastHud.stage = stageName; }
    // gap01: 1 = farmer far away (safe), 0 = on your tail.
    this.farmerFill.style.width = Math.round((1 - gap01) * 100) + '%';
    this.farmerDanger.classList.toggle('hidden', !danger);
  }

  flash(text) {
    this.flashEl.textContent = text;
    this.flashEl.classList.remove('hidden', 'pop');
    void this.flashEl.offsetWidth;   // restart the CSS animation
    this.flashEl.classList.add('pop');
    clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => this.flashEl.classList.add('hidden'), 920);
  }

  showBanner(stage) {
    this.bannerTitle.textContent = stage.name;
    this.bannerSub.textContent = stage.sub || '';
    this.banner.classList.remove('hidden', 'show');
    void this.banner.offsetWidth;
    this.banner.classList.add('show');
    setTimeout(() => this.banner.classList.add('hidden'), 2650);
  }

  showCountdown(n) {
    if (n <= 0) { this.countdownEl.classList.add('hidden'); return; }
    this.countdownEl.textContent = n;
    this.countdownEl.classList.remove('hidden', 'tick');
    void this.countdownEl.offsetWidth;
    this.countdownEl.classList.add('tick');
  }

  showCaught({ score, dist, corn, best }) {
    this.hideOverlays();
    this.hud.classList.add('hidden');
    $('caught-score').textContent = Math.floor(score).toLocaleString('en-US');
    $('caught-dist').textContent = Math.floor(dist) + ' m';
    $('caught-corn').textContent = corn;
    $('caught-best').textContent = Math.floor(best).toLocaleString('en-US');
    this.caughtScreen.classList.remove('hidden');
  }

  showEscaped({ score, corn, best }) {
    this.hideOverlays();
    this.hud.classList.add('hidden');
    $('escaped-score').textContent = Math.floor(score).toLocaleString('en-US');
    $('escaped-dist').textContent = '1,000 m';
    $('escaped-corn').textContent = corn;
    $('escaped-best').textContent = Math.floor(best).toLocaleString('en-US');
    this.escapedScreen.classList.remove('hidden');
  }
}
