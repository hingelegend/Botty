require('dotenv').config();
const mineflayer = require('mineflayer');
const axios = require('axios');
const { Vec3 } = require('vec3');
const minecraftData = require('minecraft-data');

// Plugins
let pathfinder, Movements, goals, pvp, autoeat, collectBlock;

try {
  const pathfinderModule = require('mineflayer-pathfinder');
  pathfinder = pathfinderModule.pathfinder;
  Movements = pathfinderModule.Movements;
  goals = pathfinderModule.goals;
} catch (e) {
  console.error("Error loading mineflayer-pathfinder:", e.message);
}

try {
  pvp = require('mineflayer-pvp').plugin;
} catch (e) {
  console.error("Error loading mineflayer-pvp:", e.message);
}

try {
  autoeat = require('mineflayer-auto-eat').plugin;
} catch (e) {
  console.error("Error loading mineflayer-auto-eat:", e.message);
}

try {
  collectBlock = require('mineflayer-collectblock').plugin;
} catch (e) {
  console.error("Error loading mineflayer-collectblock:", e.message);
}

const OWNER = (process.env.OWNER || '').toLowerCase();
const AUTORECONNECT = (process.env.AUTORECONNECT || 'true') === 'true';
const HUMAN_MIN = parseInt(process.env.HUMAN_MIN_REACTION || '150', 10);
const HUMAN_MAX = parseInt(process.env.HUMAN_MAX_REACTION || '1400', 10);
const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL || '';

function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
async function humanDelay() { await sleep(randInt(HUMAN_MIN, HUMAN_MAX)); }
async function sendDiscord(msg) { if (!DISCORD_WEBHOOK_URL) return; try { await axios.post(DISCORD_WEBHOOK_URL, { content: msg }); } catch {} }

let bot;

function createBot() {
  bot = mineflayer.createBot({
    host: process.env.SERVER_IP,
    port: parseInt(process.env.SERVER_PORT || '25565'),
    username: process.env.MC_USER || 'TheFlayer',
    password: process.env.MC_PASS || undefined,
    version: process.env.MC_VERSION || false,
    auth: (process.env.MC_PASS && process.env.MC_PASS.length > 0) ? 'microsoft' : 'offline'
  });

  // Load plugins that don't depend on mcData immediately.
  if (pvp) bot.loadPlugin(pvp);
  if (autoeat) bot.loadPlugin(autoeat);

  // THIS IS THE CORRECTED SECTION
  bot.once('spawn', () => {
      console.log(`[TheFlayer] Spawned on ${process.env.SERVER_IP}:${process.env.SERVER_PORT}`);

      // --- Load minecraft-data safely ---
      let mcData;
      try {
          mcData = minecraftData(bot.version);
          if (!mcData) throw new Error(`minecraft-data returned null`);
      } catch (err) {
          console.error(`Failed to load minecraft-data for version '${bot.version}': ${err.message}`);
          console.error("Set a valid MC_VERSION in your .env (e.g., MC_VERSION=1.20.1)");
          return; // Stop bot initialization
      }

      bot.mcData = mcData;

      // --- Load basic plugins ---
      if (pvp) bot.loadPlugin(pvp);
      if (autoeat) bot.loadPlugin(autoeat);

      // --- Load pathfinder and configure movements ---
      if (pathfinder) {
          bot.loadPlugin(pathfinder);
          if (Movements) {
              try {
                  const defaultMovements = new Movements(bot, mcData);
                  bot.pathfinder.setMovements(defaultMovements);
              } catch (err) {
                  console.error("Error setting pathfinder movements:", err.message);
              }
          } else {
              console.error("Movements class not available");
          }
      } else {
          console.error("Pathfinder plugin not available");
      }

      // --- Load collectBlock plugin AFTER mcData & pathfinder ---
      if (collectBlock) {
          try {
              bot.loadPlugin(collectBlock);
          } catch (err) {
              console.error("Failed to load collectBlock plugin:", err.message);
          }
      }

      // --- Autoeat configuration ---
      bot.autoEat.options = { priority: 'saturation', startAt: 14 };
      bot.on('autoeat_started', () => console.log('Auto-eat started'));
      bot.on('autoeat_stopped', () => console.log('Auto-eat stopped'));
      bot.on('health', () => {
          if (bot.food < 20) bot.autoEat.options = { priority: 'foodPoints', startAt: 14, bannedFood: [] };
      });

      // --- Notify spawn ---
      bot.chat('TheFlayer online. Type !help');
      sendDiscord('TheFlayer is online.');

      // --- Human-like head movement ---
      setInterval(() => {
          try {
              bot.look(Math.random() * Math.PI * 2, (Math.random() - 0.5) * (Math.PI / 3), true);
          } catch {}
      }, randInt(2000, 6000));
  });



  // --- Chat commands ---
  bot.on('chat', async (username, message) => {
    if (username === bot.username) return;
    if ((username || '').toLowerCase() !== OWNER) return;
    const words = message.trim().split(/\s+/);
    const cmd = (words.shift() || '').toLowerCase();

    if (cmd === '!help') {
      bot.chat('Commands: !status, !follow me, !guard here, !stop, !smelt, !store all, !grind <n> <item> | !grind <n> stack <item>, !grind cancel');
      return;
    }
    if (cmd === '!status') {
      bot.chat(`HP:${Math.round(bot.health)} Food:${bot.food} Pos:${fmtPos()} Inv:${bot.inventory.items().length}`);
      return;
    }
    if (cmd === '!follow' && (words[0] || '').toLowerCase() === 'me') {
      const target = bot.players[username]?.entity;
      if (!target) return bot.chat('I cannot see you!');
      bot.pathfinder.setGoal(new goals.GoalFollow(target, 1), true);
      bot.chat('Following you.');
      return;
    }
    if (cmd === '!guard' && (words[0] || '').toLowerCase() === 'here') {
      const target = bot.players[username]?.entity;
      if (!target) return bot.chat('I cannot see you!');
      guardArea(target.position.clone());
      return;
    }
    if (cmd === '!stop') {
      stopAll();
      bot.chat('Stopped.');
      return;
    }
    if (cmd === '!smelt') {
      const smelt = require('./tasks/smelt');
      smelt(bot);
      return;
    }
    if (cmd === '!store' && (words[0] || '').toLowerCase() === 'all') {
      const storeAll = require('./tasks/storeAll');
      storeAll(bot);
      return;
    }
    if (cmd === '!grind') {
      if ((words[0] || '').toLowerCase() === 'cancel') {
        bot.grindCancel = true;
        bot.chat('Grind cancelled.');
        return;
      }
      const amount = parseInt(words[0], 10);
      if (isNaN(amount)) return bot.chat('Usage: !grind <n> <item> OR !grind <n> stack <item>');
      let stacks = false;
      let itemName;
      if ((words[1] || '').toLowerCase() === 'stack') {
        stacks = true;
        itemName = words.slice(2).join(' ').toLowerCase();
      } else {
        itemName = words.slice(1).join(' ').toLowerCase();
      }
      const grind = require('./tasks/grind');
      grind(bot, amount, itemName, stacks);
      return;
    }
  });

  // Autoeat events
  bot.on('autoeat_started', () => console.log('Auto-eat started'));
  bot.on('autoeat_stopped', () => console.log('Auto-eat stopped'));
  bot.on('health', () => {
    if (bot.food < 20) bot.autoEat.options = { priority: 'foodPoints', startAt: 14, bannedFood: [] };
  });

  // PvP opportunistic defense
  // FIX 3: Corrected 'physicTick' to 'physicsTick'
  bot.on('physicsTick', () => {
    if (!bot.pvp) return;
    const hostile = bot.nearestEntity(e => e.type === 'mob' && e.mobType && !['Armor Stand'].includes(e.mobType));
    if (hostile) {
      try { bot.pvp.attack(hostile); } catch {}
    }
  });

  bot.on('death', () => bot.chat('rip'));

  bot.on('end', () => {
    console.log('Bot disconnected.');
    if (AUTORECONNECT) {
      console.log('Reconnecting in 5s...');
      setTimeout(createBot, 5000);
    }
  });

  function guardArea(pos) {
    bot.chat(`Guarding at ${Math.round(pos.x)},${Math.round(pos.y)},${Math.round(pos.z)}`);
    bot.pvp.stop();
    if (bot.pathfinder) bot.pathfinder.setGoal(new goals.GoalNear(pos.x, pos.y, pos.z, 2));
  }

  function stopAll() {
    try { bot.pvp.stop(); } catch {}
    try { bot.pathfinder?.stop(); } catch {}
    bot.grindCancel = true;
  }

  function fmtPos() { const p = bot.entity?.position; return p ? `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.z)}` : '?'; }
}

createBot();
