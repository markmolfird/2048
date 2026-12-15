var config = {
  "LOG": false,
  "addon": {
    "homepage": function () {
      return chrome.runtime.getManifest().homepage_url;
    }
  },
  "resize": {
    "timeout": null,
    "method": function () {
      if (config.port.name === "win") {
        if (config.resize.timeout) window.clearTimeout(config.resize.timeout);
        config.resize.timeout = window.setTimeout(async function () {
          const current = await chrome.windows.getCurrent();
          /*  */
          const width = Math.max(300, Math.min(current.width, window.screen.availWidth));
          const height = Math.max(400, Math.min(current.height, window.screen.availHeight));
          config.storage.write("interface.size", {
            "width": width,
            "height": height,
            "top": current.top,
            "left": current.left
          });
        }, 1000);
      }
    }
  },
  "port": {
    "name": '',
    "connect": function () {
      config.port.name = "webapp";
      const context = document.documentElement.getAttribute("context");
      /*  */
      if (chrome.runtime) {
        if (chrome.runtime.connect) {
          if (context !== config.port.name) {
            if (document.location.search === "?tab") config.port.name = "tab";
            if (document.location.search === "?win") config.port.name = "win";
            /*  */
            chrome.runtime.connect({
              "name": config.port.name
            });
          }
        }
      }
      /*  */
      document.documentElement.setAttribute("context", config.port.name);
    }
  },
  "storage": {
    "local": {},
    "read": function (id) {
      return config.storage.local[id];
    },
    "load": function (callback) {
      chrome.storage.local.get(null, function (e) {
        config.storage.local = e;
        callback();
      });
    },
    "write": function (id, data) {
      if (id) {
        if (data !== '' && data !== null && data !== undefined) {
          let tmp = {};
          tmp[id] = data;
          config.storage.local[id] = data;
          chrome.storage.local.set(tmp, function () {});
        } else {
          delete config.storage.local[id];
          chrome.storage.local.remove(id, function () {});
        }
      }
    }
  },
  "theme": {
    "media": null,
    "apply": function () {
      const mode = config.storage.read("theme") || "auto";
      const query = window.matchMedia("(prefers-color-scheme: dark)");
      const dark = mode === "dark" || (mode === "auto" && query.matches);
      /*  */
      document.documentElement.setAttribute("theme", dark ? "dark" : "light");
      if (mode === "auto" && !config.theme.media) {
        config.theme.media = query;
        config.theme.media.addEventListener("change", function () {
          config.theme.apply();
        });
      }
    },
    "cycle": function () {
      const mode = config.storage.read("theme") || "auto";
      const query = window.matchMedia("(prefers-color-scheme: dark)");
      const dark = mode === "dark" || (mode === "auto" && query.matches);
      /*  */
      config.storage.write("theme", dark ? "light" : "dark");
      config.theme.apply();
      config.app.sync();
    },
    "button": function () {
      const button = document.getElementById("theme");
      if (button) {
        const mode = config.storage.read("theme") || "auto";
        const label = mode === "auto" ? "Auto" : (mode === "light" ? "Light" : "Dark");
        button.setAttribute("title", "Theme: " + label);
      }
    }
  },
  "sound": {
    "ctx": null,
    "on": function () {
      return config.storage.read("sound") === true;
    },
    "level": function () {
      const mode = config.storage.read("volume");
      return mode === "quiet" ? 0.4 : (mode === "loud" ? 1.8 : 1);
    },
    "ensure": function () {
      if (!config.sound.on()) return null;
      try {
        if (!config.sound.ctx) config.sound.ctx = new window.AudioContext();
        if (config.sound.ctx.state === "suspended") config.sound.ctx.resume();
      } catch (e) {
        return null;
      }
      /*  */
      return config.sound.ctx;
    },
    "tone": function (freq, duration, delay, type, volume) {
      const ctx = config.sound.ensure();
      if (!ctx) return;
      /*  */
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + (delay || 0);
      /*  */
      osc.type = type || "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime((volume || 0.06) * config.sound.level(), start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      /*  */
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    },
    "move": function () {
      config.sound.tone(180, 0.06, 0, "triangle", 0.04);
    },
    "merge": function () {
      config.sound.tone(520, 0.09, 0, "square", 0.05);
      config.sound.tone(660, 0.08, 0.04, "square", 0.04);
    },
    "win": function () {
      const notes = [523, 659, 784, 1047];
      notes.forEach(function (freq, i) {
        config.sound.tone(freq, 0.18, i * 0.12, "triangle", 0.07);
      });
    },
    "over": function () {
      config.sound.tone(330, 0.2, 0, "sine", 0.06);
      config.sound.tone(220, 0.3, 0.15, "sine", 0.06);
    },
    "toggle": function () {
      const next = config.storage.read("sound") !== true;
      config.storage.write("sound", next);
      if (next) config.sound.ensure();
      /*  */
      config.sound.icon();
    },
    "icon": function () {
      const button = document.getElementById("sound");
      const checkbox = document.getElementById("soundcheck");
      const on = config.sound.on();
      /*  */
      if (button) {
        button.classList.toggle("off", !on);
        button.setAttribute("title", on ? "Sound on" : "Sound off");
      }
      if (checkbox) checkbox.checked = on;
    }
  },
  "stats": {
    "cache": null,
    "defaults": function () {
      return {"time": 0, "won": 0, "played": 0, "moves": 0, "merges": 0};
    },
    "load": function () {
      const stored = config.storage.read("stats");
      config.stats.cache = stored ? stored : config.stats.defaults();
    },
    "save": function () {
      config.storage.write("stats", config.stats.cache);
    },
    "bump": function (key, amount) {
      config.stats.cache[key] = (config.stats.cache[key] || 0) + amount;
      config.stats.save();
    },
    "reset": function () {
      config.stats.cache = config.stats.defaults();
      config.stats.save();
    }
  },
  "load": function () {
    const theme = document.getElementById("theme");
    const sound = document.getElementById("sound");
    const reload = document.getElementById("reload");
    const popout = document.getElementById("popout");
    const support = document.getElementById("support");
    const donation = document.getElementById("donation");
    /*  */
    const label = document.documentElement.getAttribute("context") === "win" ? "Open in tab" : "Open in window";
    popout.setAttribute("title", label);
    popout.setAttribute("aria-label", label);
    /*  */
    reload.addEventListener("click", function () {
      document.location.reload();
    });
    /*  */
    theme.addEventListener("click", function () {
      config.theme.cycle();
    }, false);
    /*  */
    sound.addEventListener("click", function () {
      config.sound.toggle();
    }, false);
    /*  */
    popout.addEventListener("click", function () {
      config.app.popout();
    }, false);
    /*  */
    support.addEventListener("click", function () {
      if (config.port.name !== "webapp") {
        const url = config.addon.homepage();
        chrome.tabs.create({"url": url, "active": true});
      }
    }, false);
    /*  */
    donation.addEventListener("click", function () {
      if (config.port.name !== "webapp") {
        const url = config.addon.homepage() + "?reason=support";
        chrome.tabs.create({"url": url, "active": true});
      }
    }, false);
    /*  */
    window.removeEventListener("load", config.load, false);
    config.storage.load(function () {
      config.app.start();
    });
  },
  "app": {
    "table": [],
    "state": null,
    "trfCache": {},
    "popTimer": null,
    "lightness": {
      "1": 85,
      "2": 75,
      "3": 65,
      "4": 60,
      "5": 55,
      "6": 50,
      "7": 45,
      "8": 43,
      "9": 40,
      "10": 37,
      "11": 35
    },
    "classic": {
      "2": ["#eee4da", "#776e65"],
      "4": ["#ede0c8", "#776e65"],
      "8": ["#f2b179", "#f9f6f2"],
      "16": ["#f59563", "#f9f6f2"],
      "32": ["#f67c5f", "#f9f6f2"],
      "64": ["#f65e3b", "#f9f6f2"],
      "128": ["#edcf72", "#f9f6f2"],
      "256": ["#edcc63", "#f9f6f2"],
      "512": ["#edc850", "#f9f6f2"],
      "1024": ["#edc53f", "#f9f6f2"],
      "2048": ["#edc22e", "#f9f6f2"],
      "4096": ["#3c3a32", "#f9f6f2"]
    },
    "tiles": {
      "apply": function () {
        const size = config.storage.read("tilesize") || "large";
        document.documentElement.setAttribute("tile", size);
      },
      "font": function () {
        const font = config.storage.read("tilefont");
        const stored = font === "small" ? 0.85 : (font === "medium" ? 1 : 1.2);
        const width = window.innerWidth;
        if (width <= 350) return 0.85;
        if (width <= 550) return Math.min(stored, 1);
        return stored;
      }
    },
    "newgame": {
      "apply": function () {
        const visible = config.storage.read("newgame") !== "hide";
        document.documentElement.setAttribute("newgame", visible ? "show" : "hide");
      }
    },
    "quickbar": {
      "apply": function () {
        const visible = config.storage.read("quickbar") !== "hide";
        const state = config.storage.read("toggle") === "show" ? "show" : "hide";
        document.documentElement.setAttribute("quickbar", visible ? "show" : "hide");
        document.documentElement.setAttribute("quicktoggle", state);
      }
    },
    "anim": {
      "apply": function () {
        const mode = config.storage.read("anim");
        document.documentElement.setAttribute("anim", mode === "off" ? "off" : (mode === "fast" ? "fast" : "on"));
      }
    },
    "color": {
      "mode": function () {
        return config.storage.read("palette") === "classic" ? "classic" : "hue";
      },
      "set": function (value) {
        config.storage.write("palette", value);
      },
      get HSLA() {
        const fallback = {"hue": 28, "saturation": 80, "lightness": 75, "alphavalue": 1};
        return config.storage.read("HSLA") !== undefined ? config.storage.read("HSLA") : fallback;
      }
    },
    "best": {
      "read": function (size) {
        return {
          "score": config.storage.read("best-" + size) || 0,
          "tile": config.storage.read("besttile-" + size) || 0
        };
      },
      "board": function (size) {
        return config.storage.read("bestboard-" + size);
      },
      "write": function (size, score, tile) {
        const current = config.app.best.read(size);
        if (score > current.score) config.storage.write("best-" + size, score);
        if (tile > current.tile) config.storage.write("besttile-" + size, tile);
      },
      "reset": function () {
        [3, 4, 5].forEach(function (size) {
          config.storage.write("best-" + size, 0);
          config.storage.write("besttile-" + size, 0);
          config.storage.write("bestboard-" + size, null);
        });
      },
      "maxtile": function () {
        let max = 0;
        [3, 4, 5].forEach(function (size) {
          max = Math.max(max, config.storage.read("besttile-" + size) || 0);
        });
        /*  */
        return max;
      }
    },
    "trf": function (n) {
      const key = "n" + n;
      if (!config.app.trfCache[key]) config.app.trfCache[key] = new config.app.matrix.compute(n);
      /*  */
      return config.app.trfCache[key];
    },
    "weights": function (n) {
      const key = "w" + n;
      if (config.app.trfCache[key]) return config.app.trfCache[key];
      let raw = null;
      /*  */
      if (n === 4) {
        raw = [
          [10, 8, 7, 6.5],
          [0.5, 0.7, 1, 3],
          [-0.5, -1.5, -1.8, -2],
          [-3.8, -3.7, -3.5, -3]
        ];
      } else {
        raw = [];
        for (let i = 0; i < n; i++) {
          raw[i] = [];
          for (let j = 0; j < n; j++) {
            const index = i % 2 === 0 ? i * n + j : i * n + (n - 1 - j);
            raw[i][j] = 10 - (20 * (index + 1)) / (n * n);
          }
        }
      }
      /*  */
      const result = raw.map(function (row) {
        return row.map(Math.exp);
      });
      config.app.trfCache[key] = result;
      return result;
    },
    "copyGrid": function (grid) {
      return grid.map(function (row) {
        return row.slice();
      });
    },
    "maxTile": function (grid) {
      let max = 0;
      for (let i = 0; i < grid.length; i++) {
        for (let j = 0; j < grid.length; j++) {
          if (grid[i][j] > max) max = grid[i][j];
        }
      }
      /*  */
      return max;
    },
    "canMove": function (grid) {
      const n = grid.length;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          if (!grid[i][j]) return true;
          if (j + 1 < n && grid[i][j] === grid[i][j + 1]) return true;
          if (i + 1 < n && grid[i][j] === grid[i + 1][j]) return true;
        }
      }
      /*  */
      return false;
    },
    "validGame": function (game) {
      if (!game || [3, 4, 5].indexOf(game.size) === -1) return false;
      /*  */
      return config.app.validGrid(game.grid, game.size);
    },
    "validSnapshot": function (snap, size) {
      if (!snap) return false;
      if (typeof snap.score !== "number" || typeof snap.moves !== "number") return false;
      if (typeof snap.won !== "boolean" || typeof snap.over !== "boolean") return false;
      /*  */
      return config.app.validGrid(snap.grid, size);
    },
    "validGrid": function (grid, size) {
      if (!grid || grid.length !== size) return false;
      for (let i = 0; i < size; i++) {
        if (!grid[i] || grid[i].length !== size) return false;
        for (let j = 0; j < size; j++) {
          const v = grid[i][j];
          if (v === 0) continue;
          if (!Number.isInteger(v) || v <= 0 || (v & (v - 1)) !== 0 || v > 2097152) return false;
        }
      }
      /*  */
      return true;
    },
    "spawn": function (grid) {
      const free = [];
      for (let i = 0; i < grid.length; i++) {
        for (let j = 0; j < grid.length; j++) {
          if (!grid[i][j]) free.push([i, j]);
        }
      }
      if (!free.length) return null;
      const pick = free[Math.floor(Math.random() * free.length)];
      grid[pick[0]][pick[1]] = Math.random() < 0.9 ? 2 : 4;
      /*  */
      return pick;
    },
    "snapshot": function () {
      const s = config.app.state;
      return {
        "grid": config.app.copyGrid(s.grid),
        "won": s.won,
        "over": s.over,
        "score": s.score,
        "moves": s.moves
      };
    },
    "applySnapshot": function (snap) {
      const s = config.app.state;
      s.grid = config.app.copyGrid(snap.grid);
      s.won = snap.won;
      s.over = snap.over;
      s.score = snap.score;
      s.moves = snap.moves;
    },
    "depth": function () {
      return Math.min(50, Math.max(1, parseInt(config.storage.read("undo.depth")) || 30));
    },
    "undo": function () {
      const s = config.app.state;
      if (!s || !s.history.length) return;
      config.app.auto.stop();
      s.redo.push(config.app.snapshot());
      while (s.redo.length > config.app.depth()) {
        s.redo.shift();
      }
      config.app.applySnapshot(s.history.pop());
      config.app.overlay.hide();
      config.app.render(null);
      config.app.save();
    },
    "redo": function () {
      const s = config.app.state;
      if (!s || !s.redo.length) return;
      config.app.auto.stop();
      s.history.push(config.app.snapshot());
      while (s.history.length > config.app.depth()) {
        s.history.shift();
      }
      config.app.applySnapshot(s.redo.pop());
      config.app.overlay.hide();
      config.app.render(null);
      config.app.save();
    },
    "buildBoard": function (n) {
      const main = document.getElementById("main");
      main.setAttribute("data-size", n);
      main.replaceChildren();
      config.app.table = [];
      /*  */
      for (let i = 0; i < n; i++) {
        const tr = document.createElement("tr");
        config.app.table[i] = [];
        for (let j = 0; j < n; j++) {
          const td = document.createElement("td");
          config.app.table[i][j] = td;
          tr.appendChild(td);
        }
        main.appendChild(tr);
      }
    },
    "save": function () {
      const s = config.app.state;
      if (!s) return;
      config.storage.write("game", {
        "won": s.won,
        "grid": s.grid,
        "size": s.size,
        "over": s.over,
        "time": s.time,
        "redo": s.redo,
        "hints": s.hints,
        "score": s.score,
        "moves": s.moves,
        "history": s.history,
        "celebrated": s.celebrated
      });
    },
    "migration": function () {
      const legacy = config.storage.read("storage");
      if (legacy && legacy.e && legacy.e.grid) {
        const grid = legacy.e.grid;
        /*  */
        config.storage.write("game", {
          "size": 4,
          "time": 0,
          "hints": 0,
          "redo": [],
          "grid": grid,
          "won": false,
          "history": [],
          "moves": (legacy.e.steps || 0),
          "score": parseInt(legacy.s) || 0,
          "over": !config.app.canMove(grid)
        });
        /*  */
        config.storage.write("storage", null);
      }
      /*  */
      ["O_state", "N_state"].forEach(function (key) {
        config.storage.write(key, null);
      });
      /*  */
      const bestscore = config.storage.read("bestscore");
      if (bestscore !== undefined) {
        config.storage.write("best-4", bestscore);
        const besttile = config.storage.read("besttile");
        if (besttile !== undefined) config.storage.write("besttile-4", besttile);
        /*  */
        config.storage.write("bestscore", null);
        config.storage.write("besttile", null);
      }
    },
    "newGame": function (size) {
      const n = size || (config.app.state ? config.app.state.size : 4);
      const grid = [];
      for (let i = 0; i < n; i++) {
        grid[i] = [];
        for (let j = 0; j < n; j++) {
          grid[i][j] = 0;
        }
      }
      /*  */
      config.app.state = {
        "time": 0,
        "size": n,
        "redo": [],
        "hints": 0,
        "score": 0,
        "moves": 0,
        "grid": grid,
        "won": false,
        "over": false,
        "history": [],
        "celebrated": false
      };
      /*  */
      config.app.spawn(grid);
      config.app.spawn(grid);
      config.stats.bump("played", 1);
      config.app.buildBoard(n);
      config.app.render(null);
      config.app.save();
    },
    "resetGame": function () {
      config.app.auto.stop();
      config.app.overlay.hide();
      /*  */
      ["hint", "qhint"].forEach(function (id) {
        const button = document.getElementById(id);
        if (button) button.textContent = "?";
      });
      /*  */
      config.app.newGame(config.app.state ? config.app.state.size : 4);
    },
    "applyMove": function (k, grid) {
      const n = grid.length;
      const trf = config.app.trf(n);
      const tmp = trf.itransform(k, grid);
      let gained = 0, merges = 0;
      const merged = [];
      /*  */
      for (let i = 0; i < n; i++) {
        const a = tmp[i];
        const out = new Array(n).fill(0);
        let q = 0;
        for (let j = 0; j < n; j++) {
          if (!a[j]) continue;
          if (j + 1 < n && a[j] === a[j + 1]) {
            const value = a[j] * 2;
            out[q] = value;
            gained += value;
            merges++;
            merged.push([i, q]);
            j++;
          } else {
            out[q] = a[j];
          }
          q++;
        }
        tmp[i] = out;
      }
      /*  */
      const result = trf.transform(k, tmp);
      const moved = !config.app.matrix.compare(result, grid);
      const mergedCoords = moved ? merged.map(function (c) {
        return trf.itable[c[0]][c[1]][k];
      }) : [];
      /*  */
      return {
        "grid": result,
        "gained": gained,
        "merges": merges,
        "moved": moved,
        "mergedCoords": mergedCoords
      };
    },
    "doMove": function (k, source) {
      const s = config.app.state;
      if (!s || s.over) return;
      if (!document.getElementById("overlay").hidden) return;
      /*  */
      const before = config.app.snapshot();
      const res = config.app.applyMove(k, s.grid);
      if (!res.moved) return;
      const coord = config.app.spawn(res.grid);
      /*  */
      s.grid = res.grid;
      s.score += res.gained;
      s.moves++;
      s.history.push(before);
      s.redo = [];
      const depth = config.app.depth();
      while (s.history.length > depth) {
        s.history.shift();
      }
      /*  */
      config.stats.bump("moves", 1);
      config.stats.bump("merges", res.merges);
      const max = config.app.maxTile(s.grid);
      const prevBest = config.app.best.read(s.size);
      if (s.score > prevBest.score) {
        config.storage.write("bestboard-" + s.size, config.app.copyGrid(s.grid));
      }
      config.app.best.write(s.size, s.score, max);
      /*  */
      const winNow = max >= 2048 && !s.won;
      if (winNow) s.won = true;
      s.over = !config.app.canMove(s.grid);
      /*  */
      if (source === "human") {
        if (config.sound.on()) config.sound.move();
      }
      if (res.merges && config.sound.on()) config.sound.merge();
      /*  */
      if (winNow) {
        config.app.auto.stop();
        if (!s.celebrated) {
          config.stats.bump("won", 1);
          s.celebrated = true;
        }
        if (config.sound.on()) config.sound.win();
        config.app.overlay.show("win");
      } else if (s.over) {
        if (config.app.auto.running) {
          config.app.render({"spawn": coord, "merged": res.mergedCoords});
          config.app.save();
          config.app.auto.end();
          return;
        } else {
          if (config.sound.on()) config.sound.over();
          config.app.overlay.show("over");
        }
      }
      /*  */
      config.app.render({"spawn": coord, "merged": res.mergedCoords});
      config.app.save();
    },
    "tileStyle": function (value) {
      const classic = config.app.color.mode() === "classic";
      const hsla = config.app.color.HSLA;
      if (!value) return null;
      if (classic) {
        const entry = config.app.classic[value] || config.app.classic[4096];
        return {"bg": entry[0], "fg": entry[1]};
      }
      const id = Math.round(Math.log2(value));
      const light = config.app.lightness[id] !== undefined ? config.app.lightness[id] : Math.max(20, 35 - (id - 11) * 4);
      /*  */
      return {
        "bg": "hsla(" + hsla.hue + ", " + hsla.saturation + "%, " + light + "%, " + hsla.alphavalue + ")",
        "fg": id > 4 ? "#fff" : "#333"
      };
    },
    "render": function (pops) {
      const s = config.app.state;
      const base = s.size === 3 ? 34 : (s.size === 4 ? 28 : 21);
      const scale = config.app.tiles.font();
      /*  */
      for (let i = 0; i < s.size; i++) {
        for (let j = 0; j < s.size; j++) {
          const td = config.app.table[i][j];
          const value = s.grid[i][j];
          td.removeAttribute("type");
          td.removeAttribute("mode");
          td.textContent = value ? value : '';
          if (value) {
            const style = config.app.tileStyle(value);
            const digits = String(value).length;
            const factor = digits < 3 ? 1 : (digits === 3 ? 0.8 : (digits === 4 ? 0.62 : 0.5));
            td.style.fontSize = Math.round(base * factor * scale) + "px";
            td.style.backgroundColor = style.bg;
            td.style.color = style.fg;
          } else {
            td.style.backgroundColor = '';
            td.style.color = '';
            td.style.fontSize = '';
          }
        }
      }
      /*  */
      if (pops) {
        if (pops.spawn) config.app.table[pops.spawn[0]][pops.spawn[1]].setAttribute("type", "pop-in");
        if (pops.merged.length) {
          const cells = pops.merged.map(function (coord) {
            return config.app.table[coord[0]][coord[1]];
          });
          if (config.app.popTimer) window.clearTimeout(config.app.popTimer);
          config.app.popTimer = window.setTimeout(function () {
            cells.forEach(function (td) {
              td.setAttribute("mode", "pop-out");
            });
          }, 100);
        }
      }
      /*  */
      config.app.renderStatus();
    },
    "renderStatus": function () {
      const s = config.app.state;
      const best = config.app.best.read(s.size);
      const stats = config.stats.cache;
      const bestLabel = best.score ? (best.tile ? best.score + " (" + best.tile + ")" : String(best.score)) : "0";
      /*  */
      document.getElementById("score").textContent = s.score;
      document.getElementById("quickscore").textContent = s.score;
      document.getElementById("moves").textContent = s.moves;
      document.getElementById("time").textContent = config.app.time.format(s.time);
      document.getElementById("best").textContent = bestLabel;
      document.getElementById("quickbest").textContent = bestLabel;
      document.getElementById("undo").classList.toggle("dim", !s.history.length);
      document.getElementById("redo").classList.toggle("dim", !s.redo.length);
      document.getElementById("hintcount").textContent = s.hints ? "(" + s.hints + ")" : '';
      /*  */
      document.getElementById("stat-played").textContent = stats.played || 0;
      document.getElementById("stat-won").textContent = stats.won || 0;
      document.getElementById("stat-max").textContent = config.app.best.maxtile();
      document.getElementById("stat-moves").textContent = stats.moves || 0;
      document.getElementById("stat-merges").textContent = stats.merges || 0;
      document.getElementById("stat-time").textContent = config.app.time.format(stats.time || 0);
    },
    "sync": function () {
      const s = config.app.state;
      const speed = config.storage.read("speed");
      const depth = config.storage.read("undo.depth");
      const strength = config.storage.read("strength") || "normal";
      const thememode = config.storage.read("theme") || "auto";
      const anim = config.storage.read("anim") || "on";
      const volume = config.storage.read("volume") || "normal";
      const newgame = config.storage.read("newgame") !== "hide";
      const quickbar = config.storage.read("quickbar") !== "hide";
      const tilesize = config.storage.read("tilesize") || "large";
      const tilefont = config.storage.read("tilefont") || "large";
      /*  */
      document.getElementById("speed").value = speed !== undefined ? Math.min(10000, Math.max(30, parseInt(speed) || 300)) : 300;
      document.getElementById("qspeed").value = document.getElementById("speed").value;
      document.getElementById("undodepth").value = depth !== undefined ? Math.min(50, Math.max(1, parseInt(depth) || 30)) : 30;
      document.getElementById("size-" + s.size).checked = true;
      document.getElementById("strength-" + strength).checked = true;
      document.getElementById("thememode-" + thememode).checked = true;
      document.getElementById("quickbar-show").checked = quickbar;
      document.getElementById("quickbar-hide").checked = !quickbar;
      document.getElementById("newgame-show").checked = newgame;
      document.getElementById("newgame-hide").checked = !newgame;
      document.getElementById("tilesize-" + tilesize).checked = true;
      document.getElementById("tilefont-" + tilefont).checked = true;
      document.getElementById("volume-" + volume).checked = true;
      document.getElementById("anim-" + anim).checked = true;
      document.getElementById("autorestart").checked = config.storage.read("autorestart") === true;
      document.getElementById("pausehidden").checked = config.storage.read("pausehidden") !== false;
      document.getElementById("motion").checked = config.storage.read("motion") === "reduced";
      document.documentElement.setAttribute("motion", config.storage.read("motion") === "reduced" ? "reduced" : "full");
      /*  */
      config.app.tiles.apply();
      config.app.newgame.apply();
      config.app.quickbar.apply();
      config.app.anim.apply();
      config.sound.icon();
      config.theme.button();
      config.app.paletteMark();
      config.app.renderStatus();
    },
    "paletteMark": function () {
      const classicMode = config.app.color.mode() === "classic";
      const hsla = config.app.color.HSLA;
      /*  */
      const classicSwatch = document.getElementById("swatch-classic");
      if (classicSwatch) classicSwatch.classList.toggle("selected", classicMode);
      /*  */
      document.querySelectorAll(".color td.HSLA").forEach(function (td) {
        const match = !classicMode && parseInt(td.getAttribute("hue")) === hsla.hue;
        td.classList.toggle("selected", match);
      });
    },
    "popout": function () {
      const context = document.documentElement.getAttribute("context");
      if (context === "webapp") return;
      if (context === "win") {
        chrome.tabs.create({
          "url": document.location.href.split("?")[0] + "?tab",
          "active": true
        }, function () {
          void chrome.runtime.lastError;
          window.close();
        });
        return;
      }
      const stored = config.storage.read("interface.size");
      const width = Math.max(300, Math.min(stored && stored.width ? stored.width : 600, window.screen.availWidth));
      const height = Math.max(400, Math.min(stored && stored.height ? stored.height : 800, window.screen.availHeight));
      const url = document.location.href.split("?")[0] + "?win";
      /*  */
      chrome.windows.create({
        "url": url,
        "type": "popup",
        "width": width,
        "height": height
      }, function () {
        void chrome.runtime.lastError;
        chrome.tabs.getCurrent(function (tab) {
          if (tab) chrome.tabs.remove(tab.id, function () {});
        });
      });
    },
    "exportGame": function () {
      const s = config.app.state;
      const bests = {};
      [3, 4, 5].forEach(function (size) {
        const entry = config.app.best.read(size);
        const board = config.app.best.board(size);
        if (board) entry.board = board;
        bests[size] = entry;
      });
      const envelope = {
        "app": "2048-prime",
        "format": 1,
        "settings": {
          "theme": config.storage.read("theme"),
          "palette": config.storage.read("palette"),
          "HSLA": config.storage.read("HSLA"),
          "speed": config.storage.read("speed"),
          "strength": config.storage.read("strength"),
          "sound": config.storage.read("sound"),
          "volume": config.storage.read("volume"),
          "motion": config.storage.read("motion"),
          "anim": config.storage.read("anim"),
          "undodepth": config.storage.read("undo.depth"),
          "toggle": config.storage.read("toggle"),
          "newgame": config.storage.read("newgame"),
          "quickbar": config.storage.read("quickbar"),
          "tilesize": config.storage.read("tilesize"),
          "tilefont": config.storage.read("tilefont"),
          "autorestart": config.storage.read("autorestart"),
          "pausehidden": config.storage.read("pausehidden")
        },
        "bests": bests,
        "stats": config.stats.cache,
        "game": {
          "grid": s.grid,
          "size": s.size,
          "won": s.won,
          "over": s.over,
          "time": s.time,
          "hints": s.hints,
          "score": s.score,
          "moves": s.moves
        }
      };
      /*  */
      const blob = new Blob([JSON.stringify(envelope, null, 2)], {"type": "application/json"});
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", "2048-prime-backup.json");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
    },
    "checkImport": function (text) {
      let data = null;
      try {
        data = JSON.parse(text);
      } catch (e) {
        data = null;
      }
      const valid = data && data.app === "2048-prime" && data.format === 1;
      if (!valid) {
        window.alert("Invalid settings file.");
        return null;
      }
      if (!config.app.validGame(data.game)) {
        window.alert("Invalid settings file.");
        return null;
      }
      /*  */
      return data;
    },
    "importGame": function (text) {
      const data = config.app.checkImport(text);
      if (!data) return;
      const power = function (v) {
        return v === 0 || (Number.isInteger(v) && v > 0 && (v & (v - 1)) === 0 && v <= 2097152);
      };
      const num = function (value, fallback) {
        const parsed = Number(value);
        return isNaN(parsed) ? fallback : parsed;
      };
      const game = data.game;
      /*  */
      const settings = data.settings || {};
      if (["light", "dark", "auto"].indexOf(settings.theme) !== -1) config.storage.write("theme", settings.theme);
      if (["hue", "classic"].indexOf(settings.palette) !== -1) config.storage.write("palette", settings.palette);
      if (settings.HSLA && typeof settings.HSLA.hue === "number") {
        config.storage.write("HSLA", {
          "hue": Math.min(360, Math.max(0, settings.HSLA.hue)),
          "saturation": Math.min(100, Math.max(0, num(settings.HSLA.saturation, 80))),
          "lightness": Math.min(100, Math.max(0, num(settings.HSLA.lightness, 75))),
          "alphavalue": Math.min(1, Math.max(0, num(settings.HSLA.alphavalue, 1)))
        });
      }
      if (settings.speed !== undefined) config.storage.write("speed", Math.min(10000, Math.max(30, parseInt(settings.speed) || 300)));
      if (["fast", "normal", "strong"].indexOf(settings.strength) !== -1) config.storage.write("strength", settings.strength);
      if (settings.sound !== undefined) config.storage.write("sound", settings.sound === true);
      if (settings.motion !== undefined) config.storage.write("motion", settings.motion === "reduced" ? "reduced" : "full");
      if (settings.undodepth !== undefined) config.storage.write("undo.depth", Math.min(50, Math.max(1, parseInt(settings.undodepth) || 30)));
      if (settings.autorestart !== undefined) config.storage.write("autorestart", settings.autorestart === true);
      if (settings.pausehidden !== undefined) config.storage.write("pausehidden", settings.pausehidden !== false);
      if (["show", "hide"].indexOf(settings.toggle) !== -1) config.storage.write("toggle", settings.toggle);
      if (["show", "hide"].indexOf(settings.newgame) !== -1) config.storage.write("newgame", settings.newgame);
      if (["show", "hide"].indexOf(settings.quickbar) !== -1) config.storage.write("quickbar", settings.quickbar);
      if (["small", "medium", "large"].indexOf(settings.tilesize) !== -1) config.storage.write("tilesize", settings.tilesize);
      if (["small", "medium", "large"].indexOf(settings.tilefont) !== -1) config.storage.write("tilefont", settings.tilefont);
      if (["quiet", "normal", "loud"].indexOf(settings.volume) !== -1) config.storage.write("volume", settings.volume);
      if (["on", "off", "fast"].indexOf(settings.anim) !== -1) config.storage.write("anim", settings.anim);
      /*  */
      if (data.bests) {
        [3, 4, 5].forEach(function (size) {
          const entry = data.bests[size];
          if (entry && entry.score >= 0) config.storage.write("best-" + size, parseInt(entry.score) || 0);
          if (entry && entry.tile >= 0) config.storage.write("besttile-" + size, parseInt(entry.tile) || 0);
          if (entry && entry.board && entry.board.length === size) {
            let boardok = true;
            for (let i = 0; i < size; i++) {
              if (!entry.board[i] || entry.board[i].length !== size) boardok = false;
              else for (let j = 0; j < size; j++) if (!power(entry.board[i][j])) boardok = false;
            }
            /*  */
            if (boardok) config.storage.write("bestboard-" + size, entry.board);
            else config.storage.write("bestboard-" + size, null);
          } else {
            config.storage.write("bestboard-" + size, null);
          }
        });
      }
      if (data.stats) {
        const stats = config.stats.defaults();
        ["played", "won", "moves", "merges", "time"].forEach(function (key) {
          if (data.stats[key] >= 0) stats[key] = parseInt(data.stats[key]) || 0;
        });
        config.stats.cache = stats;
        config.stats.save();
      }
      /*  */
      config.app.state = {
        "time": Math.max(0, parseInt(game.time) || 0),
        "hints": Math.max(0, parseInt(game.hints) || 0),
        "score": Math.max(0, parseInt(game.score) || 0),
        "moves": Math.max(0, parseInt(game.moves) || 0),
        "size": game.size,
        "grid": config.app.copyGrid(game.grid),
        "won": game.won === true,
        "over": false,
        "history": [],
        "redo": [],
        "celebrated": false
      };
      config.app.state.over = !config.app.canMove(config.app.state.grid);
      /*  */
      config.app.auto.stop();
      config.app.overlay.hide();
      config.app.view.show("game");
      config.app.buildBoard(config.app.state.size);
      config.app.sync();
      config.theme.apply();
      config.app.render(null);
      config.app.save();
      if (config.app.state.over) config.app.overlay.show("over");
    },
    "factory": function () {
      const reset = window.confirm("Factory reset? This clears the game, scores, stats and all settings (the window layout is kept).");
      if (!reset) return;
      chrome.storage.local.get(null, function (e) {
        const keep = ["interface.size", "interface.context", "window.id", "interface.id", "lastupdate"];
        const remove = Object.keys(e).filter(function (key) {
          return keep.indexOf(key) === -1;
        });
        /*  */
        chrome.storage.local.remove(remove, function () {
          document.location.reload();
        });
      });
    },
    "start": function () {
      config.app.migration();
      config.stats.load();
      const stored = config.storage.read("game");
      const valid = config.app.validGame(stored);
      /*  */
      if (valid) {
        stored.won = stored.won === true;
        stored.over = !config.app.canMove(stored.grid);
        stored.hints = Math.max(0, parseInt(stored.hints) || 0);
        stored.score = Math.max(0, parseInt(stored.score) || 0);
        stored.moves = Math.max(0, parseInt(stored.moves) || 0);
        stored.time = Math.max(0, parseInt(stored.time) || 0);
        stored.celebrated = stored.celebrated === true;
        stored.redo = Array.isArray(stored.redo) ? stored.redo.filter(function (snap) {
          return config.app.validSnapshot(snap, stored.size);
        }) : [];
        stored.history = Array.isArray(stored.history) ? stored.history.filter(function (snap) {
          return config.app.validSnapshot(snap, stored.size);
        }) : [];
        config.app.state = stored;
        config.app.buildBoard(stored.size);
        config.app.render(null);
      } else {
        config.app.newGame(4);
      }
      config.theme.apply();
      config.app.sync();
      config.app.time.start();
      if (config.app.state.over) config.app.overlay.show("over");
    },
    "view": {
      "current": "game",
      "show": function (name) {
        config.app.view.current = name;
        document.documentElement.setAttribute("view", name);
        document.getElementById("view-game").hidden = name !== "game";
        document.getElementById("view-settings").hidden = name !== "settings";
      },
      "toggle": function () {
        config.app.view.show(config.app.view.current === "game" ? "settings" : "game");
      }
    },
    "overlay": {
      "show": function (kind, size) {
        const title = document.getElementById("overlay-title");
        const text = document.getElementById("overlay-text");
        const keep = document.getElementById("overlay-keep");
        const undo = document.getElementById("overlay-undo");
        const close = document.getElementById("overlay-close");
        const gridEl = document.getElementById("overlay-grid");
        /*  */
        if (kind === "best") {
          const best = config.app.best.read(size);
          /*  */
          title.textContent = "Best board (" + size + "×" + size + ")";
          text.textContent = "Score " + best.score + " — best tile " + best.tile;
          keep.setAttribute("hidden", "");
          undo.setAttribute("hidden", "");
          close.removeAttribute("hidden");
          gridEl.removeAttribute("hidden");
          gridEl.replaceChildren();
          /*  */
          gridEl.style.gridTemplateColumns = "repeat(" + size + ", 1fr)";
          const grid = config.app.best.board(size);
          if (grid) {
            for (let i = 0; i < size; i++) {
              for (let j = 0; j < size; j++) {
                const cell = document.createElement("div");
                const value = grid[i][j];
                cell.className = value ? "tile" : "blank";
                cell.textContent = value ? value : '';
                const style = config.app.tileStyle(value);
                if (style) {
                  cell.style.backgroundColor = style.bg;
                  cell.style.color = style.fg;
                }
                gridEl.appendChild(cell);
              }
            }
          }
          /*  */
          document.getElementById("overlay").removeAttribute("hidden");
          /*  */
          return;
        }
        /*  */
        gridEl.setAttribute("hidden", "");
        close.setAttribute("hidden", "");
        /*  */
        if (kind === "win") {
          title.textContent = "You reached 2048!";
          text.textContent = "Score " + config.app.state.score + " — keep going?";
          keep.removeAttribute("hidden");
          undo.setAttribute("hidden", "");
        } else {
          title.textContent = "No moves left!";
          text.textContent = "Score " + config.app.state.score;
          keep.setAttribute("hidden", "");
          undo.removeAttribute("hidden");
        }
        document.getElementById("overlay").removeAttribute("hidden");
      },
      "hide": function () {
        document.getElementById("overlay").setAttribute("hidden", "");
      }
    },
    "time": {
      "count": 0,
      "interval": null,
      "start": function () {
        if (!config.app.time.interval) {
          config.app.time.interval = window.setInterval(config.app.time.tick, 1000);
        }
      },
      "format": function (total) {
        const seconds = Math.max(0, parseInt(total) || 0);
        const hh = Math.floor(seconds / 3600);
        const mm = Math.floor((seconds % 3600) / 60);
        const ss = seconds % 60;
        /*  */
        const pad = function (v) {
          return (v < 10 ? "0" : '') + v;
        };
        /*  */
        return (hh ? hh + ":" + pad(mm) : mm) + ":" + pad(ss);
      },
      "tick": function () {
        const s = config.app.state;
        if (!s || s.over || document.hidden) return;
        if (config.app.view.current !== "game") return;
        if (!document.getElementById("overlay").hidden) return;
        /*  */
        s.time++;
        config.stats.cache.time = (config.stats.cache.time || 0) + 1;
        config.app.time.count++;
        if (config.app.time.count % 5 === 0) {
          config.stats.save();
          config.app.save();
        }
        /*  */
        document.getElementById("time").textContent = config.app.time.format(s.time);
        document.getElementById("stat-time").textContent = config.app.time.format(config.stats.cache.time || 0);
      }
    },
    "auto": {
      "timer": null,
      "paused": false,
      "running": false,
      "labels": function (running) {
        ["auto", "qauto"].forEach(function (id) {
          const button = document.getElementById(id);
          if (button) button.textContent = running ? "STOP" : "Auto";
        });
      },
      "speed": function () {
        const value = parseInt(config.storage.read("speed"));
        return Math.min(10000, Math.max(30, value || 300));
      },
      "start": function () {
        config.sound.ensure();
        config.app.overlay.hide();
        config.app.auto.running = true;
        config.app.auto.paused = false;
        config.app.auto.labels(true);
        config.app.auto.loop();
      },
      "stop": function () {
        config.app.auto.running = false;
        config.app.auto.paused = false;
        if (config.app.auto.timer) window.clearTimeout(config.app.auto.timer);
        config.app.auto.timer = null;
        config.app.auto.labels(false);
      },
      "pause": function () {
        if (!config.app.auto.running || config.app.auto.paused) return;
        if (config.app.auto.timer) window.clearTimeout(config.app.auto.timer);
        config.app.auto.timer = null;
        config.app.auto.paused = true;
      },
      "resume": function () {
        if (!config.app.auto.paused) return;
        config.app.auto.paused = false;
        config.app.auto.loop();
      },
      "loop": function () {
        config.app.auto.timer = null;
        if (!config.app.auto.running || config.app.auto.paused) return;
        const s = config.app.state;
        if (!s || s.over) {
          config.app.auto.end();
          return;
        }
        if (document.getElementById("overlay").hidden) {
          const p = config.app.predict(s);
          if (p === null) {
            config.app.auto.end();
            return;
          }
          config.app.doMove(p, "auto");
        }
        if (config.app.auto.running && !config.app.state.over && !config.app.auto.timer) {
          config.app.auto.timer = window.setTimeout(config.app.auto.loop, config.app.auto.speed());
        }
      },
      "end": function () {
        const restart = config.storage.read("autorestart") === true;
        const size = config.app.state ? config.app.state.size : 4;
        config.app.auto.stop();
        /*  */
        if (restart) {
          config.app.newGame(size);
          config.app.auto.running = true;
          config.app.auto.labels(true);
          config.app.auto.timer = window.setTimeout(config.app.auto.loop, 400);
        } else {
          if (config.sound.on()) config.sound.over();
          config.app.overlay.show("over");
        }
      }
    },
    "predict": function (s) {
      const compute = function (n) {
        if (!n.children.length) {
          return n.score;
        } else {
          let v = n.children.map(compute);
          if (n.prob) {
            return Math.max.apply(null, v);
          } else {
            let avg = 0;
            for (let i = 0; i < v.length; i++) {
              avg += n.children[i].prob * v[i];
            }
            /*  */
            return avg / (v.length / 2);
          }
        }
      };
      /*  */
      const n = s.grid.length;
      const free = config.app.matrix.cell.free(s.grid);
      const fraction = free / (n * n);
      const strength = config.storage.read("strength") || "normal";
      let depth = fraction > 0.45 ? 1 : (fraction > 0.25 ? 2 : 3);
      if (strength === "strong") depth = Math.min(4, depth + 1);
      if (strength === "fast") depth = Math.max(1, depth - 1);
      /*  */
      config.app.matrix.budget = 9000;
      const root = {"path": [], "prob": 1, "grid": s.grid, "children": []};
      const e = {"depth": depth, "weight": [1, 1]};
      config.app.matrix.auto.move(root, e);
      /*  */
      if (!root.children.length) return null;
      const values = root.children.map(compute);
      const tmp = config.app.matrix.cell.max(values);
      /*  */
      return root.children[tmp[1]].path[0];
    },
    "matrix": {
      "budget": 0,
      "compare": function (a, b) {
        for (let i = 0; i < a.length; i++) {
          for (let j = 0; j < a.length; j++) {
            if (a[i][j] !== b[i][j]) {
              return false;
            }
          }
        }
        /*  */
        return true;
      },
      "statistics": function (c) {
        const dot2 = function (a, b) {
          let r = 0;
          for (let i = 0; i < a.length; i++) {
            for (let j = 0; j < a[0].length; j++) {
              r += a[i][j] * b[i][j];
            }
          }
          /*  */
          return r;
        };
        /*  */
        const n = c.length;
        const free = config.app.matrix.cell.free(c);
        const score = dot2(c, config.app.weights(n));
        /*  */
        return [score, (free * free) * (16 / (n * n))];
      },
      "compute": function (n) {
        let tmp_a = [], tmp_b = [];
        for (let i = 0; i < n; i++) {
          tmp_a[i] = [];
          tmp_b[i] = [];
          /*  */
          for (let j = 0; j < n; j++) {
            tmp_a[i][j] = [[j, i], [i, n - 1 - j], [j, n - 1 - i], [i, j]];
            tmp_b[i][j] = [[j, i], [i, n - 1 - j], [n - 1 - j, i], [i, j]];
          }
        }
        /*  */
        this.tables = tmp_a;
        this.itable = tmp_b;
        this.copy = function (e) {return this.transform(3, e)};
        this.transform = function (k, e) {return this.transformer(k, e, tmp_a)};
        this.itransform = function (k, e) {return this.transformer(k, e, tmp_b)};
        this.transformer = function (k, e, m) {
          let result = [];
          for (let i = 0; i < e.length; i++) {
            result[i] = [];
            for (let j = 0; j < e.length; j++) {
              result[i][j] = e[m[i][j][k][0]][m[i][j][k][1]];
            }
          }
          /*  */
          return result;
        }
      },
      "auto": {
        "random": function (node, e) {
          if (config.app.matrix.budget <= 0) {
            node.score = config.app.matrix.cell.cross(e.weight, config.app.matrix.statistics(node.grid));
            return 1;
          }
          config.app.matrix.budget--;
          let tmp = 0;
          for (let i = 0; i < node.grid.length; i++) {
            for (let j = 0; j < node.grid.length; j++) {
              if (!node.grid[i][j]) {
                const grid2 = config.app.copyGrid(node.grid);
                const grid4 = config.app.copyGrid(node.grid);
                grid2[i][j] = 2;
                grid4[i][j] = 4;
                /*  */
                const child2 = {"grid": grid2, "prob": 0.9, "path": node.path, "children": []};
                const child4 = {"grid": grid4, "prob": 0.1, "path": node.path, "children": []};
                node.children.push(child2);
                node.children.push(child4);
                /*  */
                tmp += config.app.matrix.auto.move(child2, e);
                tmp += config.app.matrix.auto.move(child4, e);
              }
            }
          }
          /*  */
          return tmp;
        },
        "move": function (node, e) {
          if (config.app.matrix.budget <= 0) {
            node.score = config.app.matrix.cell.cross(e.weight, config.app.matrix.statistics(node.grid));
            return 1;
          }
          config.app.matrix.budget--;
          let flag = true, tmp = 0;
          if (node.path.length < e.depth) {
            for (let i of [0, 1, 2, 3]) {
              const res = config.app.applyMove(i, node.grid);
              if (res.moved) {
                flag = false;
                const child = {"grid": res.grid, "path": node.path.concat([i]), "children": []};
                node.children.push(child);
                tmp += config.app.matrix.auto.random(child, e);
              }
            }
          }
          /*  */
          if (flag) node.score = config.app.matrix.cell.cross(e.weight, config.app.matrix.statistics(node.grid));
          return flag ? 1 : tmp;
        }
      },
      "cell": {
        "free": function (e) {
          return e.reduce(function (v, a) {
            return v + a.reduce(function (t, x) {
              return t + (x === 0);
            }, 0);
          }, 0);
        },
        "cross": function (a, b) {
          let r = 0;
          for (let i = 0; i < a.length; i++) r += a[i] * b[i];
          /*  */
          return r;
        },
        "max": function (e) {
          let m = [-Infinity, null];
          for (let i = 0; i < e.length; i++) {
            if (e[i] > m[0]) m = [e[i], i];
          }
          /*  */
          return m;
        }
      }
    }
  }
};

config.port.connect();

window.addEventListener("load", config.load, false);
window.addEventListener("resize", config.resize.method, false);
