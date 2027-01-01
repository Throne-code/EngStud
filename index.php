<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#202139">
  <title>LinguaQuest — English learning adventure</title>
  <link rel="stylesheet" href="assets/style.css">
</head>
<body>
  <div class="app-shell">
    <aside class="sidebar" id="sidebar">
      <a class="brand" href="#dashboard" aria-label="LinguaQuest home"><span class="brand-mark" id="brandMark"></span><span>Lingua<span class="brand-accent">Quest</span><small>LEARNING ADVENTURE</small></span></a>
      <div class="nav-label">MAIN MENU</div>
      <nav id="navigation" aria-label="Main navigation"></nav>
      <div class="sidebar-bottom">
        <div class="player-box"><div class="player-top"><span class="player-avatar" id="sideAvatar"></span><div><strong>Explorer</strong><small>Player profile</small></div></div><div class="xp-label"><span>Level <b id="level">1</b></span><span id="xpText">0 / 100 XP</span></div><div class="meter"><i id="xpBar"></i></div></div>
        <div class="sidebar-foot">✦ &nbsp; LEARN · PLAY · LEVEL UP</div>
      </div>
    </aside>
    <div class="workspace">
      <header class="topbar"><button id="menuToggle" class="menu-toggle" aria-label="Toggle menu">☰</button><div class="crumb">Learning hub <span>/</span> <strong id="crumbPage">Dashboard</strong></div><div class="top-actions"><span class="stat-pill" id="streakPill">🔥 <b>0</b> day streak</span><span class="stat-pill xp-pill">✦ <b id="topXp">0</b> XP</span><span class="top-avatar" id="topAvatar"></span></div></header>
      <main id="main" tabindex="-1"></main>
    </div>
  </div>
  <div id="toast" class="toast" role="status" aria-live="polite"></div>
  <script>window.QUEST_API = 'api.php';</script>
  <script src="assets/art.js"></script>
  <script src="assets/app.js"></script>
</body>
</html>
