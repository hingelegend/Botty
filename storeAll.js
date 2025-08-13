const { goals } = require('mineflayer-pathfinder');
const { Vec3 } = require('vec3');

module.exports = async function storeAll(bot) {
  try {
    const chestBlock = bot.findBlock({ matching: (b)=> b && /chest/.test(b.name), maxDistance: 16 });
    if (!chestBlock) {
      bot.chat('No chest found nearby. (Tip: place a chest near me.)');
      return;
    }
    await bot.pathfinder.goto(new goals.GoalNear(chestBlock.position.x, chestBlock.position.y, chestBlock.position.z, 1));

    const chest = await bot.openChest(chestBlock);
    const keep = ['sword','pickaxe','axe','shovel','torch','totem','bread','golden_apple'];
    for (const item of bot.inventory.items()) {
      if (keep.some(k => item.name.includes(k))) continue;
      try {
        await chest.deposit(item.type, null, item.count);
      } catch {}
      await sleep(80);
    }
    chest.close();
    bot.chat('Stored inventory in chest.');
  } catch (e) {
    bot.chat(`Store error: ${e.message}`);
  }
};

function sleep(ms){ return new Promise(r=>setTimeout(r, ms)); }
