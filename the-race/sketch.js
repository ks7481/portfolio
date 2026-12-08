const GAME_W = 800;
const GAME_H = 600;
const FRAME_MS = 1000 / 60;

let dt = 1;

function gameNow() {
  return Shell.now();
}

function lerpDt(a, b, k) {
  return lerp(a, b, 1 - pow(1 - k, dt));
}

function adapt(str) {
  if (!Shell.isTouch) return str;
  return str
    .replace("Use the ARROW KEYS to steer.", "Use the on-screen arrows to steer.")
    .replace("Press SPACE to continue.", "Tap to continue.")
    .replace("Shift = Speed Burst", "Boost button = Speed Burst")
    .replace("Boost ready (Shift)", "Boost ready");
}

let player;
let enemies = [];
let level = 1;

let playerSpeed = 4;

let gameState = "title";
let countdownStart;

let finishLineY;
let trackBaseLength = 700;

let trackLeft = 40;
let trackRight = GAME_W - 40;

let cameraOffset = 0;
let cameraTilt = 0;
let cameraSway = 0;

let canBoost = true;
let boostActive = false;
let boostCooldown = 8000;
let boostStartTime = 0;

let fade = 255;
let fadingIn = true;
let fadingOut = false;

let storyTexts = {
  2: [
    "You handled the first run well.",
    "Let's keep moving. No pressure—yet."
  ],

  3: [
    "You're getting the hang of this.",
    "But now, the others show up.",
    "They’re not just racing you—they're obstacles.",
    "If they hit you, you lose. Keep your distance."
  ],

  4: [
    "Now the REAL competition begins.",
    "Don't fall behind. I'm watching."
  ],
  5: [
    "They're getting faster now. You’ll have to earn this.",
    "Try not to embarrass yourself out there."
  ],
  6: [
    "You're still here? Huh.",
    "Let's see how long that lasts."
  ],
  7: [
    "You can't keep this up forever.",
    "But go on—prove me wrong, if you can."
  ],
  8: [
    "Try not to choke."
  ]
};

let branchTexts = {
  win: [
    "You pushed ahead when it counted."
  ],
  lose: [
    "They got you this time.",
    "But the road keeps going..."
  ]
};

let currentStoryLines = [];

let startTime = 0;
let lapTime = 0;

let nextPopupTime = 0;
let activePopup = null;
let popupAlpha = 0;
let popupQueue = [];
let popupStartTime = 0;

let popupDuration = 2200;
let popupSlideDistance = 40;

let lastPlayerPosition = 1;
let lastEnemyAheadCount = 0;

let lastContextTime = {
  passedEnemy: 0,
  gotPassed: 0,
  fallingBehind: 0,
  dominating: 0
};

let contextCooldown = 1200;

let contextMessages = {
  passedEnemy: [
    "Nice move!",
    "Clean pass!",
    "They're falling behind!",
    "You owned that one."
  ],
  gotPassed: [
    "They're catching you!",
    "Hold your line!",
    "Don't let them take it!",
    "Fight back!"
  ],
  fallingBehind: [
    "You're slipping...",
    "They're pulling away!",
    "Stay focused!",
    "Don't lose the race now!"
  ],
  dominating: [
    "You're leading!",
    "Commanding the track!",
    "They're struggling to keep up!",
    "This is YOUR race!"
  ],
  finalLevelsTaunts: [
    "They're hunting you...",
    "They want your spot.",
    "Don't fall apart now.",
    "Do you really think you can outrun them?"
  ],
  boosterUnlocked: [
    "Booster unlocked!",
    "Shift = Speed Burst",
    "Use it wisely."
  ]
};

let introMessages = [
    "Hey racer… yeah, you. I see you hovering at the start line.\n\nListen close.",

  "Life is like a race.",

  "Use the ARROW KEYS to steer. It’s simple.",
  "Stay in your lane. Or don’t. I’m not your coach.",
  "Alright. Breathe. The countdown’s about to start.\nTry not to embarrass yourself."
];

let showIntro = false;
let introIndex = 0;
let introRevealStart = 0;
let introDone = false;


let consecutiveLosses = 0;
let hasShownEnding = false;
let showEndingScreen = false;
let endingRevealStart = 0;
let endingType = "";

let darkEndingMessages = [
  "You tried. More than once.",
  "And still, the road slipped away.",
  "",
  "Life is a race no one truly wins.",
  "Not every finish line is meant for you.",
  "",
  "It’s okay. I guess.",
  "",
  "Press SPACE to continue."
];

let trueEndingMessages = [
  "Against all odds…",
  "You made it.",
  "",
  "The road bends, twists, and challenges you.",
  "But perseverance has its rewards.",
  "",
  "Not every game is unwinnable.",
  "",
  "Press SPACE to continue."
];

let calmMusic;
let chaosMusic;
let chaosIntensity = 0;
let chaosTarget = 0;

let musicStarted = false;
let shiftHeld = false;

function setMusicVolume(snd, v) {
  snd.amp(max(v, 0.0001), 0.05);
}

function loadSoundOrTimeout(path, ms = 15000) {
  return Promise.race([
    loadSound(path),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Timed out loading " + path)), ms))
  ]);
}

async function setup() {
  createCanvas(GAME_W, GAME_H);

  try {
    calmMusic = await loadSoundOrTimeout("527676__andrewkn__andrew-kn-race.mp3");
    chaosMusic = await loadSoundOrTimeout("639988__samsterbirdies__intense-music-fragment.mp3");

    calmMusic.loop(true);
    chaosMusic.loop(true);

    setMusicVolume(calmMusic, 0.25);
    setMusicVolume(chaosMusic, 0);
  } catch (err) {
    console.error("Could not load music:", err && err.message ? err.message : err);
    calmMusic = null;
    chaosMusic = null;
  }

  gameState = "title";

  introRevealStart = gameNow();
  setupLevel();

  Shell.onReady();
}

function setupLevel() {
  finishLineY = -1 * (trackBaseLength + (level - 1) * 700);

  player = {
    x: width / 2,
    y: height - 150,
    r: 15,
    finishDist: Infinity
  };

  enemies = [];
  generateEnemies(level);
  arrangeStartingGrid();

  gameState = (gameState === "title") ? "title" : "countdown";
  countdownStart = gameNow();
  startTime = 0;
  lapTime = 0;

  canBoost = true;
  boostActive = false;
  boostStartTime = 0;

  cameraTilt = 0;
  cameraSway = 0;

  fade = 255;
  fadingIn = true;
  fadingOut = false;

  currentStoryLines = [];

  if (level === 4) {
    currentStoryLines.push("Something new is coming your way...");
    currentStoryLines.push("An advantage. Keep your eyes open.");

    popupQueue.push(...contextMessages.boosterUnlocked);
  }
}

function generateEnemies(level) {
  enemies = [];
  if (level < 3) return;

  let enemyCount = pow(2, level - 2);

  let personalities;
  if (level <= 3) personalities = ["precision"];
  else if (level <= 4) personalities = ["precision", "blocker"];
  else personalities = ["aggressive", "blocker", "drifter", "precision"];

  for (let i = 0; i < enemyCount; i++) {
    let speedScale = level <= 4 ? 0.5 : 0.8;
    let eSpeed = playerSpeed * random(speedScale, speedScale + 0.1);

    enemies.push({
      x: width / 2,
      y: height + 100 + i * 10,
      r: 18,
      speed: eSpeed,
      personality: random(personalities),
      finishDist: Infinity
    });
  }
}

function arrangeStartingGrid() {
  let startY = height - 150;
  player.y = startY;

  let laneOffset = 40;
  for (let i = 0; i < enemies.length; i++) {
    let side = i % 2 === 0 ? -1 : 1;
    let col = floor(i / 2);
    enemies[i].x = player.x + side * (laneOffset + col * 25);
    enemies[i].y = startY;
  }
}

function draw() {
  dt = Shell.paused ? 0 : constrain(deltaTime / FRAME_MS, 0, 3);
  if (Shell.consumeResume()) dt = 1;
  Shell.setState(gameState, level >= 4);

  background(22);

  if (gameState === "title") {
    drawTitleScreen();
    return;
  }

  if (showIntro) {
    drawIntroScreen();
    return;
  }

  if (gameState === "ending") {
    drawEndingScreen();
    return;
  }
  
  handleFade();

  push();

  cameraOffset = -player.y + height - 150;

  let angle = Shell.reduceMotion ? 0 : cameraTilt + sin(gameNow() * 0.0012) * cameraSway;

  translate(width / 2, height / 2);
  rotate(radians(angle));
  translate(-width / 2, -height / 2 + cameraOffset);

  drawTrack();
  drawFinishLine();

  if (gameState === "countdown") {
    drawStartGrid();
    pop();
    drawHUD();
    drawMiniMap();
    drawCountdown();
    return;
  }

  if (gameState === "playing") {
    updateBoost();
    updateCameraMotion();
    updatePlayer();
    updateEnemies();
    updatePositions();
    checkCollisions();
    checkFinish();
    checkEnemyFinish();
  }

  drawPlayer();
  drawEnemies();

  pop();

  drawHUD();
  drawMiniMap();
  handleRandomPopups();
  handlePopups();
  

  if (gameState === "lost" && fade >= 255) {
    drawLossCutscene();
  }

  if (gameState === "story") {
    drawStoryScreen();
  }
  
  updateMusic();
}

function drawTitleScreen() {
  background(0, 0, 0, 240);

  fill(255);
  textAlign(CENTER, CENTER);
  textSize(72);
  text("THE RACE.", width / 2, height / 2 - 40);

  textSize(22);
  text(Shell.hint("Press ENTER to begin", "Tap to begin"), width / 2, height / 2 + 60);
}

function drawTrack() {
  fill(60);
  noStroke();
  rect(trackLeft, finishLineY - 500, trackRight - trackLeft, height + 6000);

  stroke(255);
  strokeWeight(4);
  line(trackLeft, finishLineY - 500, trackLeft, height + 3000);
  line(trackRight, finishLineY - 500, trackRight, height + 3000);

  stroke(200, 180);
  strokeWeight(2);
  for (let y = finishLineY - 500; y < height + 3000; y += 40) {
    line(width / 2, y, width / 2, y + 20);
  }
}

function drawFinishLine() {
  let boxW = 20;
  for (let x = trackLeft; x < trackRight; x += boxW) {
    for (let y = finishLineY; y < finishLineY + boxW; y += boxW) {
      fill(((floor((x + y) / boxW)) % 2) ? 255 : 0);
      rect(x, y, boxW, boxW);
    }
  }
}

function drawStartGrid() {
  drawPlayer();
  drawEnemies();
  stroke(255);
  strokeWeight(3);
  line(trackLeft, player.y + 40, trackRight, player.y + 40);
}

function updateCameraMotion() {
  if (boostActive) {
    cameraTilt = lerpDt(cameraTilt, -6, 0.1);
    cameraSway = lerpDt(cameraSway, 2.5, 0.1);
  } else {
    cameraTilt = lerpDt(cameraTilt, 0, 0.05);
    cameraSway = lerpDt(cameraSway, 1.2, 0.05);
  }
}

function updatePlayer() {
  let curSpeed = playerSpeed;
  if (boostActive) curSpeed += 4;
  curSpeed *= dt;

  const input = Shell.input;
  if (keyIsDown(LEFT_ARROW) || input.left) player.x -= curSpeed;
  if (keyIsDown(RIGHT_ARROW) || input.right) player.x += curSpeed;
  if (keyIsDown(UP_ARROW) || input.up) player.y -= curSpeed;
  if (keyIsDown(DOWN_ARROW) || input.down) player.y += curSpeed;

  player.x = constrain(player.x, trackLeft + 20, trackRight - 20);

  if (level >= 4 && (shiftHeld || Shell.input.boost) && canBoost) {
    boostActive = true;
    canBoost = false;
    boostStartTime = gameNow();
  }
}

function drawPlayer() {
  if (boostActive) {
    for (let i = 0; i < 6; i++) {
      fill(0, 200, 120, 60 - i * 8);
      ellipse(player.x, player.y + i * 6, player.r * 2);
    }
  }
  fill(0, 230, 120);
  ellipse(player.x, player.y, player.r * 2);
}

function updateBoost() {
  if (boostActive && gameNow() - boostStartTime > 1200) {
    boostActive = false;
  }
  if (!canBoost && gameNow() - boostStartTime > boostCooldown) {
    canBoost = true;
  }
}

function updateEnemies() {
  for (let e of enemies) {

    if (e.personality === "aggressive") {
      e.x += (player.x - e.x) * (1 - pow(0.98, dt));
    }
    else if (e.personality === "blocker") {
      if (abs(player.x - e.x) < 80) e.x += random([-1, 1]) * 1.2 * dt;
    }
    else if (e.personality === "drifter") {
      e.x += random(-2, 2) * dt;
      if (random() < 0.01 * dt) e.speed += random(-0.1, 0.2);
    }
    else if (e.personality === "precision") {
      e.x += random(-0.4, 0.4) * dt;
    }

    if (level > 5) {
      e.speed += 0.001 * (level - 5) * dt;
    }

    e.x = constrain(e.x, trackLeft + 20, trackRight - 20);
    e.y -= e.speed * dt;
  }
}

function drawEnemies() {
  for (let e of enemies) {
    if (e.personality === "aggressive") fill(255, 70, 70);
    else if (e.personality === "blocker") fill(255, 180, 40);
    else if (e.personality === "drifter") fill(180, 80, 255);
    else fill(80, 160, 255);

    noStroke();
    ellipse(e.x, e.y, e.r * 2);
  }
}

function checkCollisions() {
  for (let e of enemies) {
    if (dist(player.x, player.y, e.x, e.y) < player.r + e.r) {      
      consecutiveLosses++;

      if (!hasShownEnding && level >= 6 && consecutiveLosses >= 3) {
        showEndingScreen = true;
        endingType = "dark";
        endingRevealStart = gameNow();
        gameState = "ending";
        hasShownEnding = true;
        fadingOut = false;
      }
      else {
        gameState = "lost";
        fadingOut = true;
      }

      return;
    }
  }
}

function updatePositions() {
  player.finishDist = abs(player.y - finishLineY);
  for (let e of enemies) e.finishDist = abs(e.y - finishLineY);

  let newPosition = calculatePosition();

  if (newPosition > lastPlayerPosition) {
    if (gameNow() - lastContextTime.gotPassed > contextCooldown) {
      triggerPopup(random(contextMessages.gotPassed));
      lastContextTime.gotPassed = gameNow();
    }
  }
  lastPlayerPosition = newPosition;

  let enemiesAhead = enemies.filter(e => e.finishDist < player.finishDist).length;
  if (enemiesAhead < lastEnemyAheadCount) {
    if (gameNow() - lastContextTime.passedEnemy > contextCooldown) {
      triggerPopup(random(contextMessages.passedEnemy));
      lastContextTime.passedEnemy = gameNow();
    }
  }
  lastEnemyAheadCount = enemiesAhead;
}

function calculatePosition() {
  let all = [player, ...enemies];
  all.sort((a, b) => a.finishDist - b.finishDist);
  return all.indexOf(player) + 1;
}

function drawMiniMap() {
  let mapX = width - 140;
  let mapY = 20;
  let mapW = 100;
  let mapH = 200;

  fill(0, 140);
  rect(mapX, mapY, mapW, mapH, 8);

  let totalDist = abs(finishLineY - (height - 150));
  totalDist = max(1, totalDist);

  function mapYPos(obj) {
    return map(obj.finishDist, 0, totalDist, mapY + 10, mapY + mapH - 10);
  }

  for (let e of enemies) {
    if (e.personality === "aggressive") fill(255, 70, 70);
    else if (e.personality === "blocker") fill(255, 180, 40);
    else if (e.personality === "drifter") fill(180, 80, 255);
    else fill(80, 160, 255);

    ellipse(mapX + mapW / 2, mapYPos(e), 6);
  }

  fill(0, 230, 120);
  ellipse(mapX + mapW / 2, mapYPos(player), 9);
}

function checkFinish() {
  if (player.y <= finishLineY + 40) {
    consecutiveLosses = 0;

    if (!hasShownEnding && level >= 9) {
      showEndingScreen = true;
      endingType = "true";
      endingRevealStart = gameNow();
      gameState = "ending";
      hasShownEnding = true;
      return;
    }

    level++;

    let playerWon = true;
    for (let e of enemies) {
      if (e.finishDist < player.finishDist) playerWon = false;
    }

    if (playerWon) currentStoryLines = branchTexts.win.slice();
    else currentStoryLines = branchTexts.lose.slice();

    if (storyTexts[level]) {
      currentStoryLines = storyTexts[level].slice();
      gameState = "story";
    } else {
      setupLevel();
    }
  }
}

function checkEnemyFinish() {
  for (let e of enemies) {
    if (e.y <= finishLineY + 40) {
      consecutiveLosses++;

      if (!hasShownEnding && level >= 5 && consecutiveLosses >= 2) {
        showEndingScreen = true;
        endingType = "dark";
        endingRevealStart = gameNow();
        gameState = "ending";
        hasShownEnding = true;
        fadingOut = false;
      }
      else {
        gameState = "lost";
        fadingOut = true;
      }

    }
  }
}

function drawCountdown() {
  let elapsed = gameNow() - countdownStart;
  let n = floor(3 - elapsed / 1000);

  textAlign(CENTER);
  textSize(64);
  fill(255);

  if (n > 0) text(n, width / 2, height / 2);
  else {
    text("GO!", width / 2, height / 2);
    if (elapsed > 3200) {
      gameState = "playing";
      startTime = gameNow();
    }
  }
}

function handleFade() {
  if (fadingIn) {
    fade -= 6 * dt;
    if (fade <= 0) {
      fade = 0;
      fadingIn = false;
    }
  }
  if (fadingOut) {
    fade += 7 * dt;
  }

  fill(22, fade);
  rect(0, 0, width, height);
}

function drawLossCutscene() {
  fill(255);
  textAlign(CENTER);
  textSize(18);
  text("They beat you.", width / 2, height / 2 + 10);
  text("I guess you can try again.", width / 2, height / 2 + 40);
  text(Shell.hint("Press R to restart this level", "Tap to restart this level"), width / 2, height / 2 + 70);
}

function drawStoryScreen() {
  if (!currentStoryLines || currentStoryLines.length === 0) {
    fill(255);
    textAlign(CENTER);
    textSize(22);
    text("(No story text loaded)", width / 2, height / 2);
    return;
  }

  fill(12, 12, 16, 220);
  rect(0, 0, width, height);

  fill(255);
  textAlign(CENTER);
  textSize(22);

  let fullText = adapt(currentStoryLines.join("\n"));
  let shownLength = floor((gameNow() - countdownStart) / 30);
  let displayText = fullText.substring(0, shownLength);

  text(displayText, width / 2, height / 2);

  textSize(12);
  text(Shell.hint("(press space to continue)", "(tap to continue)"), width / 2, height - 60);
}

function drawIntroScreen() {
  background(10, 10, 14);

  fill(255);
  textAlign(CENTER);
  textSize(26);

  let msg = adapt(introMessages[introIndex]);
  let elapsed = gameNow() - introRevealStart;

  let revealSpeed = 28;
  let totalChars = floor(elapsed / revealSpeed);
  let shown = msg.substring(0, min(totalChars, msg.length));
  text(shown, width / 2, height / 2);

  if (introIndex === 2) {
    drawArrowKeyDemo();
  }

  textSize(16);
  text(Shell.hint("(Press SPACE)", "(Tap to continue)"), width / 2, height - 80);
}

function drawArrowKeyDemo() {
  push();
  translate(width / 2, height / 2 + 80);

  noStroke();
  fill(255, 255, 255, 200);

  rect(-25, -60, 50, 50, 8);
  fill(0);
  triangle(0, -45, -10, -25, 10, -25);

  fill(255, 255, 255, 200);
  rect(-90, 0, 50, 50, 8);
  fill(0);
  triangle(-77, 25, -57, 15, -57, 35);

  fill(255, 255, 255, 200);
  rect(40, 0, 50, 50, 8);
  fill(0);
  triangle(77, 25, 57, 15, 57, 35);

  fill(255, 255, 255, 200);
  rect(-25, 60, 50, 50, 8);
  fill(0);
  triangle(0, 95, -10, 75, 10, 75);

  pop();
}

function triggerPopup(msg) {
  popupQueue.push(msg);
}

function handleRandomPopups() {
  if (gameState !== "playing") return;

  if (gameNow() > nextPopupTime && !activePopup) {
    popupStartTime = gameNow();
    nextPopupTime = gameNow() + random(4000, 9000);
  }
}

function handlePopups() {
  if (!activePopup && popupQueue.length > 0) {
    activePopup = popupQueue.shift();
    popupStartTime = gameNow();
  }

  if (!activePopup) return;

  let t = (gameNow() - popupStartTime) / popupDuration;
  if (t >= 1) {
    activePopup = null;
    return;
  }

  popupAlpha = t < 0.1 ? t * 10 : t > 0.9 ? (1 - t) * 10 : 1;
  let slide = sin(t * PI) * popupSlideDistance;

  push();
  translate(0, slide);

  fill(0, 0, 0, 180 * popupAlpha);
  noStroke();
  rect(0, 0, width, 60);

  fill(255, 255, 255, 255 * popupAlpha);
  textSize(20);
  textAlign(CENTER, CENTER);
  text(adapt(activePopup), width / 2, 30);

  pop();
}

function drawHUD() {
  if (gameState === "playing") {
    fill(0, 140);
    rect(12, 10, 150, 90);
    
    lapTime = (gameNow() - startTime) / 1000;

    fill(255);
    textSize(16);
    textAlign(LEFT);

    let pos = calculatePosition();
    text("Position: " + pos + "/" + (enemies.length + 1), 20, 30);
    
    if (level >= 4) {
      if (boostActive) {
        fill(0, 230, 120);
        text("BOOST ACTIVE", 20, 60);
      }
      else if (!canBoost) {
        text("Boost recharging...", 20, 60);
        let t = constrain((gameNow() - boostStartTime) / boostCooldown, 0, 1);
        fill(255, 80, 80);
        rect(20, 75, 100 * t, 8);
        noFill();
        stroke(180);
        rect(20, 75, 100, 8);
        noStroke();
      }
      else {
        fill(255);
        text(adapt("Boost ready (Shift)"), 20, 60);
      }
    }
  }
}

function startMusic() {
  if (musicStarted || !calmMusic || !chaosMusic) return;
  musicStarted = true;
  userStartAudio();
  calmMusic.play();
  chaosMusic.play();
}

function keyReleased() {
  if (key === 'Shift') shiftHeld = false;
}

function keyPressed() {
  if (key === 'Shift') shiftHeld = true;
  handleAction(key);
}

function handleTap() {
  if (gameState === "title") handleAction('Enter');
  else if (gameState === "lost") handleAction('r');
  else handleAction(' ');
}

function handleAction(k) {
  if (gameState === "title") {
    if (k === 'Enter') {
      startMusic();
      showIntro = true;
      introIndex = 0;
      introRevealStart = gameNow();
      gameState = "intro";
    }
    return;
  }

  if (gameState === "intro") {
    if (k === ' ') {
      introIndex++;
      if (introIndex >= introMessages.length) {
        showIntro = false;
        gameState = "countdown";
        countdownStart = gameNow();
      } else {
        introRevealStart = gameNow();
      }
    }
    return;
  }

  if (gameState === "story") {
    if (k === ' ') {
      setupLevel();
      countdownStart = gameNow();
      gameState = "countdown";
    }
  }

  if (gameState === "ending") {
    if (k === ' ') {
      showEndingScreen = false;
      gameState = "story";
      consecutiveLosses = 0;
      currentStoryLines = ["The race continues.", "Keep going."];
      countdownStart = gameNow();
    }
    return;
  }

  if (gameState === "lost") {
    if (k === 'r' || k === 'R') {
      setupLevel();
    }
  }
}

function startMusic() {
  if (musicStarted || !calmMusic || !chaosMusic) return;
  musicStarted = true;
  userStartAudio();
  calmMusic.play();
  chaosMusic.play();
}

function onPauseChange(isPaused) {
  shiftHeld = false;
  if (!musicStarted) return;
  try {
    const ctx = getAudioContext();
    if (isPaused) ctx.suspend();
    else ctx.resume();
  } catch (e) {}
}

function applyMusicVolumes() {
  if (!calmMusic || !chaosMusic) return;
  const calmLevel = Shell.muted ? 0 : 0.25 * (1 - chaosIntensity * 0.95);
  const chaosLevel = Shell.muted ? 0 : chaosIntensity;
  setMusicVolume(calmMusic, calmLevel);
  setMusicVolume(chaosMusic, chaosLevel);
}

function drawEndingScreen() {
  background(0);

  let elapsed = gameNow() - endingRevealStart;
  let totalChars = floor(elapsed / 25);

  fill(255);
  textAlign(CENTER, CENTER);
  textSize(24);

  let fullText;
  if (endingType === "true") fullText = trueEndingMessages.join("\n");
  else fullText = darkEndingMessages.join("\n");
  fullText = adapt(fullText);

  let visibleText = fullText.substring(0, min(totalChars, fullText.length));

  text(visibleText, width / 2, height / 2);
}

function getEnemyProximityFactor() {
  if (enemies.length === 0) return 0;

  let closestDist = Infinity;
  for (let e of enemies) {
    let d = dist(player.x, player.y, e.x, e.y);
    if (d < closestDist) closestDist = d;
  }

  let intensity = map(closestDist, 300, 80, 0, 1);
  return constrain(intensity, 0, 1);
}

function updateMusic() {
  if (!calmMusic || !chaosMusic) return;
  let proximity = getEnemyProximityFactor();

  let levelChaos = 0;
  if (level >= 3) {
    levelChaos = map(level, 3, 12, 0.05, 0.45);
  }

  chaosTarget = constrain(levelChaos + proximity * 0.9, 0, 1);
  chaosIntensity = lerpDt(chaosIntensity, chaosTarget, 0.05);

  applyMusicVolumes();
}