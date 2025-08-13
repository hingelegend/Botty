const { goals } = require('mineflayer-pathfinder');
const { Vec3 } = require('vec3');

module.exports = async function grind(bot, amount, itemName, stacks) {
  try {
    bot.chat(`Starting grind: ${amount} ${stacks ? 'stack(s) of ' : ''}${itemName}`);
    bot.grindCancel = false;

    const mcData = bot.mcData;
    const item = mcData.itemsArray.find(i => i.name.toLowerCase() === itemName);
    const targetCount = stacks ? amount * 64 : amount;

    const countInInv = () => bot.inventory.items().filter(i => (i.name||'').toLowerCase() === itemName).reduce((a,b)=>a+b.count,0);

    // If unknown exact item, fallback: try ore/log/block name substring matches
    const blockIds = mcData.blocksArray
      .filter(b => (b.name || '').toLowerCase().includes(itemName) || (item && (b.drops||[]).includes(item.id)))
      .map(b => b.id);

    if (blockIds.length === 0 && !/mutton|beef|pork|chicken|feather|leather|string|bone|wool|rabbit/.test(itemName)) {
      bot.chat(`I don't recognize ${itemName} as a mineable block or common mob drop.`);
      return;
    }

    while (countInInv() < targetCount) {
      if (bot.grindCancel) { bot.chat('Grind cancelled.'); return; }

      // Mob hunting branch
      if (/mutton|beef|pork|chicken|feather|leather|string|bone|wool|rabbit|rotten_flesh/.test(itemName)) {
        const mobMap = {
          mutton: ['sheep'], beef: ['cow'], leather: ['cow','horse'], pork: ['pig'], porkchop: ['pig'],
          chicken: ['chicken'], feather: ['chicken'], rabbit: ['rabbit'], wool: ['sheep'],
          string: ['spider'], bone: ['skeleton'], rotten_flesh: ['zombie','husk','drowned']
        };
        const want = (mobMap[itemName] || []).map(n=>n.toLowerCase());
        const target = bot.nearestEntity(e => e.type === 'mob' && e.mobType && want.includes(e.mobType.toLowerCase()));
        if (!target) { await sleep(500); continue; }
        try { await bot.pvp.attack(target); } catch {}
        await sleep(600);
        continue;
      }

      // Mining branch
      const block = bot.findBlock({ matching: blockIds, maxDistance: 64 });
      if (!block) { 
        // wander a bit
        const pos = bot.entity.position.offset((Math.random()-0.5)*8, 0, (Math.random()-0.5)*8);
        await bot.pathfinder.setGoal(new goals.GoalNear(pos.x, pos.y, pos.z, 2));
        await sleep(400);
        continue; 
      }

      await bot.pathfinder.goto(new goals.GoalNear(block.position.x, block.position.y, block.position.z, 1));
      try { await bot.dig(block); } catch (e) {}

      // progress
      if (Math.random() < 0.25) bot.chat(`${countInInv()}/${targetCount} ${itemName}`);
    }

    bot.chat(`Done: ${targetCount} ${itemName}. Use !store all to deposit.`);
  } catch (e) {
    bot.chat(`Grind error: ${e.message}`);
  }
};

function sleep(ms){ return new Promise(r=>setTimeout(r, ms)); }
