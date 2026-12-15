const undo = document.getElementById("undo");
const redo = document.getElementById("redo");
const hint = document.getElementById("hint");
const auto = document.getElementById("auto");
const init = document.getElementById("init");
const qinit = document.getElementById("qinit");
const qhint = document.getElementById("qhint");
const qauto = document.getElementById("qauto");
const speed = document.getElementById("speed");
const toggle = document.getElementById("toggle");
const qspeed = document.getElementById("qspeed");
const motion = document.getElementById("motion");
const options = document.getElementById("options");
const newgame = document.getElementById("newgame");
const factory = document.getElementById("factory");
const keyboard = document.querySelector(".keyboard");
const undodepth = document.getElementById("undodepth");
const statreset = document.getElementById("statreset");
const bestboard = document.getElementById("bestboard");
const bestreset = document.getElementById("bestreset");
const exportbtn = document.getElementById("exportbtn");
const importbtn = document.getElementById("importbtn");
const backbutton = document.getElementById("backbutton");
const importfile = document.getElementById("importfile");
const soundcheck = document.getElementById("soundcheck");
const overlayNew = document.getElementById("overlay-new");
const autorestart = document.getElementById("autorestart");
const pausehidden = document.getElementById("pausehidden");
const overlayUndo = document.getElementById("overlay-undo");
const overlayKeep = document.getElementById("overlay-keep");
const reloadbutton = document.getElementById("reloadbutton");
const swatches = [...document.querySelectorAll(".color td")];
const overlayClose = document.getElementById("overlay-close");

const direction = {"38": 0, "39": 1, "40": 2, "37": 3};

const touch = {
  "threshold": 30,
  "container": document.getElementById("main"),
  "swipe": {
    "direction": null
  },
  "dist": {
    'X': null,
    'Y': null
  },
  "start": {
    'X': null,
    'Y': null
  },
  "time": {
    "start": null,
    "elapsed": null,
    "allowed": 1000
  }
};

const clamped = function (value, fallback, min, max) {
  const parsed = parseInt(value);
  if (isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
};

document.addEventListener("keydown", function (e) {
  const target = e.target;
  if (target && ["INPUT", "TEXTAREA", "SELECT"].indexOf(target.tagName) !== -1 && e.key !== "Escape") return;
  /*  */
  if (e.ctrlKey || e.metaKey) {
    if (config.app.view.current !== "game") return;
    const combo = e.key.toLowerCase();
    if (combo === "z") {
      e.preventDefault();
      if (e.shiftKey) config.app.redo();
      else config.app.undo();
    }
    if (combo === "y") {
      e.preventDefault();
      config.app.redo();
    }
    return;
  }
  /*  */
  if (e.altKey) return;
  /*  */
  if (config.app.view.current !== "game") {
    if (e.key === "Escape") {
      e.preventDefault();
      config.app.view.show("game");
      return;
    }
    /*  */
    if ((e.key === "Enter" || e.key === " ") && target && target.closest) {
      const el = target.closest("[role='button']");
      if (el) {
        e.preventDefault();
        el.click();
      }
    }
    /*  */
    return;
  }
  /*  */
  if (e.key === "Escape") {
    const overlay = document.getElementById("overlay");
    if (!overlay.hidden) config.app.overlay.hide();
    return;
  }
  /*  */
  const isButton = target && target.tagName === "BUTTON";
  if (e.key === "Enter" && !isButton && target && target.closest) {
    const el = target.closest("[role='button']");
    if (el) {
      e.preventDefault();
      el.click();
      return;
    }
  }
  /*  */
  const key = e.key.toLowerCase();
  const moves = {"arrowup": 0, "arrowright": 1, "arrowdown": 2, "arrowleft": 3, "w": 0, "d": 1, "s": 2, "a": 3};
  /*  */
  if (key in moves) {
    e.preventDefault();
    config.app.doMove(moves[key], "human");
    return;
  }
  /*  */
  if (key === "u") {
    e.preventDefault();
    config.app.undo();
    return;
  }
  /*  */
  if (key === "h") {
    e.preventDefault();
    showHint(qhint);
    return;
  }
  /*  */
  if (key === "n") {
    e.preventDefault();
    init.click();
    return;
  }
  /*  */
  if (key === " ") {
    const cell = target && target.closest && target.closest("[role='button']");
    if (cell) {
      e.preventDefault();
      cell.click();
      return;
    }
    /*  */
    if (isButton) return;
    /*  */
    e.preventDefault();
    auto.click();
  }
});

keyboard.addEventListener("click", function (e) {
  const td = e.target.closest("td[data-key]");
  if (!td) return;
  const key = td.getAttribute("data-key");
  if (key in direction) config.app.doMove(direction[key], "human");
});

speed.addEventListener("change", function () {
  const value = clamped(speed.value, 300, 30, 10000);
  speed.value = value;
  qspeed.value = value;
  config.storage.write("speed", value);
});

qspeed.addEventListener("change", function () {
  const value = clamped(qspeed.value, 300, 30, 10000);
  qspeed.value = value;
  speed.value = value;
  config.storage.write("speed", value);
});

undodepth.addEventListener("change", function () {
  const value = clamped(undodepth.value, 30, 1, 50);
  undodepth.value = value;
  config.storage.write("undo.depth", value);
});

document.querySelectorAll("input[name='size']").forEach(function (input) {
  input.addEventListener("change", function () {
    const size = parseInt(input.value);
    const s = config.app.state;
    if (!s || size === s.size) return;
    const live = s.moves > 0 && !s.over;
    if (live && !window.confirm("Start a new " + size + "x" + size + " game? The current game will be lost (best scores are kept).")) {
      config.app.sync();
      return;
    }
    config.app.auto.stop();
    config.app.overlay.hide();
    hint.textContent = "?";
    qhint.textContent = "?";
    config.app.newGame(size);
  });
});

document.querySelectorAll("input[name='strength']").forEach(function (input) {
  input.addEventListener("change", function () {
    config.storage.write("strength", input.value);
  });
});

document.querySelectorAll("input[name='thememode']").forEach(function (input) {
  input.addEventListener("change", function () {
    config.storage.write("theme", input.value);
    config.theme.apply();
    config.theme.button();
  });
});

document.querySelectorAll("input[name='quickbar']").forEach(function (input) {
  input.addEventListener("change", function () {
    config.storage.write("quickbar", input.value);
    config.app.quickbar.apply();
  });
});

document.querySelectorAll("input[name='newgame']").forEach(function (input) {
  input.addEventListener("change", function () {
    config.storage.write("newgame", input.value);
    config.app.newgame.apply();
  });
});

document.querySelectorAll("input[name='tilesize']").forEach(function (input) {
  input.addEventListener("change", function () {
    config.storage.write("tilesize", input.value);
    config.app.tiles.apply();
  });
});

document.querySelectorAll("input[name='tilefont']").forEach(function (input) {
  input.addEventListener("change", function () {
    config.storage.write("tilefont", input.value);
    config.app.render(null);
  });
});

document.querySelectorAll("input[name='volume']").forEach(function (input) {
  input.addEventListener("change", function () {
    config.storage.write("volume", input.value);
  });
});

document.querySelectorAll("input[name='anim']").forEach(function (input) {
  input.addEventListener("change", function () {
    config.storage.write("anim", input.value);
    config.app.anim.apply();
  });
});

autorestart.addEventListener("change", function () {
  config.storage.write("autorestart", autorestart.checked);
});

pausehidden.addEventListener("change", function () {
  config.storage.write("pausehidden", pausehidden.checked);
});

soundcheck.addEventListener("change", function () {
  if (soundcheck.checked !== config.sound.on()) config.sound.toggle();
});

motion.addEventListener("change", function () {
  config.storage.write("motion", motion.checked ? "reduced" : "full");
  document.documentElement.setAttribute("motion", motion.checked ? "reduced" : "full");
});

options.addEventListener("click", function () {
  config.app.view.toggle();
});

backbutton.addEventListener("click", function () {
  config.app.view.show("game");
});

reloadbutton.addEventListener("click", function () {
  document.location.reload();
});

toggle.addEventListener("click", function () {
  let state = config.storage.read("toggle") !== undefined ? config.storage.read("toggle") : "hide";
  state = state === "show" ? "hide" : "show";
  config.storage.write("toggle", state);
  /*  */
  document.documentElement.setAttribute("quicktoggle", state);
});

undo.addEventListener("click", function () {
  config.app.undo();
});

redo.addEventListener("click", function () {
  config.app.redo();
});

const showHint = function (button) {
  const s = config.app.state;
  if (!s || s.over) return;
  const p = config.app.predict(s);
  if (p === null) return;
  s.hints++;
  config.app.save();
  config.app.renderStatus();
  /*  */
  button.textContent = ["↑", "→", "↓", "←"][p];
  window.setTimeout(function () {
    button.textContent = "?";
  }, 1000);
};

hint.addEventListener("click", function () {
  showHint(hint);
});

qhint.addEventListener("click", function () {
  showHint(qhint);
});

auto.addEventListener("click", function () {
  if (!config.app.auto.running) {
    config.app.auto.start();
  } else {
    config.app.auto.stop();
  }
});

qauto.addEventListener("click", function () {
  auto.click();
});

init.addEventListener("click", function () {
  const s = config.app.state;
  const live = s && s.moves > 0 && !s.over;
  if (live && !window.confirm("Reset the current game? Best scores are kept.")) return;
  config.app.resetGame();
});

qinit.addEventListener("click", function () {
  init.click();
});

newgame.addEventListener("click", function () {
  init.click();
});

overlayNew.addEventListener("click", function () {
  config.app.resetGame();
});

overlayUndo.addEventListener("click", function () {
  config.app.undo();
});

overlayKeep.addEventListener("click", function () {
  config.app.overlay.hide();
});

statreset.addEventListener("click", function () {
  const reset = window.confirm("Reset all statistics?");
  if (!reset) return;
  config.stats.reset();
  config.app.renderStatus();
});

bestreset.addEventListener("click", function () {
  const reset = window.confirm("Reset best scores for ALL board sizes?");
  if (!reset) return;
  config.app.best.reset();
  config.app.renderStatus();
});

exportbtn.addEventListener("click", function () {
  config.app.exportGame();
});

importbtn.addEventListener("click", function () {
  importfile.value = '';
  importfile.click();
});

importfile.addEventListener("change", function () {
  const file = importfile.files && importfile.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function () {
    if (!config.app.checkImport(reader.result)) return;
    if (!window.confirm("Import this file? It replaces the current game, best scores and statistics.")) return;
    config.app.importGame(reader.result);
  };
  reader.readAsText(file);
});

factory.addEventListener("click", function () {
  config.app.factory();
});

overlayClose.addEventListener("click", function () {
  config.app.overlay.hide();
});

bestboard.addEventListener("click", function () {
  const size = config.app.state ? config.app.state.size : 4;
  const board = config.app.best.board(size);
  if (!board) {
    window.alert("No best board yet — beat your best score first.");
    return;
  }
  /*  */
  config.app.view.show("game");
  config.app.overlay.show("best", size);
});

swatches.forEach(function (td) {
  td.style.backgroundColor = td.id === "swatch-classic" ? '' : "hsla(" + td.getAttribute("hue") + ", " + td.getAttribute("saturation") + "%, " + td.getAttribute("lightness") + "%, " + td.getAttribute("alphavalue") + ")";
  /*  */
  td.addEventListener("click", function () {
    if (td.id === "swatch-classic") {
      config.app.color.set("classic");
    } else {
      config.app.color.set("hue");
      config.storage.write("HSLA", {
        "hue": parseInt(td.getAttribute("hue")),
        "lightness": parseInt(td.getAttribute("lightness")),
        "saturation": parseInt(td.getAttribute("saturation")),
        "alphavalue": parseFloat(td.getAttribute("alphavalue"))
      });
    }
    /*  */
    config.app.paletteMark();
    config.app.render(null);
  });
});

/* touch */

touch.container.addEventListener("touchmove", function (e) {
  e.preventDefault();
}, false);

touch.container.addEventListener("touchstart", function (e) {
  e.preventDefault();
  /*  */
  const current = e.changedTouches[0];
  touch.start.X = current.pageX;
  touch.start.Y = current.pageY;
  touch.swipe.direction = null;
  /*  */
  touch.time.start = new Date().getTime();
}, false);

touch.container.addEventListener("touchend", function (e) {
  e.preventDefault();
  /*  */
  const current = e.changedTouches[0];
  touch.dist.X = current.pageX - touch.start.X;
  touch.dist.Y = current.pageY - touch.start.Y;
  touch.time.elapsed = new Date().getTime() - touch.time.start;
  /*  */
  if (touch.time.elapsed <= touch.time.allowed) {
    const sideways = Math.abs(touch.dist.X) >= touch.threshold && Math.abs(touch.dist.X) > Math.abs(touch.dist.Y);
    const updown = Math.abs(touch.dist.Y) >= touch.threshold && Math.abs(touch.dist.Y) > Math.abs(touch.dist.X);
    /*  */
    if (sideways) {
      touch.swipe.direction = (touch.dist.X < 0) ? 37 : 39;
    } else if (updown) {
      touch.swipe.direction = (touch.dist.Y < 0) ? 38 : 40;
    }
  }
  /*  */
  const key = touch.swipe.direction;
  if (key in direction) config.app.doMove(direction[key], "human");
}, false);

/* visibility */

document.addEventListener("visibilitychange", function () {
  if (document.hidden) {
    if (config.storage.read("pausehidden") !== false) config.app.auto.pause();
  } else {
    config.app.auto.resume();
  }
});

/* resize */

let resizeTimer = null;

window.addEventListener("resize", function () {
  if (resizeTimer) window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(function () {
    resizeTimer = null;
    if (config.app.state) config.app.render();
  }, 120);
});

/* storage */

chrome.storage.onChanged.addListener(function (changes) {
  for (let key in changes) {
    if (changes[key].newValue === undefined) {
      delete config.storage.local[key];
    } else {
      config.storage.local[key] = changes[key].newValue;
    }
  }
});
