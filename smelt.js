const { goals } = require('mineflayer-pathfinder');

module.exports = async function smelt(bot) {
  try {
    const mcData = bot.mcData;
    const furnaceId = mcData.blocksByName.furnace?.id || mcData.blocksByName.blast_furnace?.id;
    const furnaceBlock = bot.findBlock({ matching: (b) => b && (b.name === 'furnace' || b.name === 'blast_furnace'), maxDistance: 32 });

    if (!furnaceBlock) {
      bot.chat('No furnace nearby. (Tip: place one near me.)');
      return;
    }

    await bot.pathfinder.goto(new (require('mineflayer-pathfinder').goals).GoalNear(furnaceBlock.position.x, furnaceBlock.position.y, furnaceBlock.position.z, 1));

    const openFn = bot.openFurnace || bot.openContainer;
    const furnace = await openFn.call(bot, furnaceBlock);

    // naive smeltables: ores & raw meats
    const smeltables = bot.inventory.items().filter(i =>
      /ore|raw_iron|raw_gold|raw_copper|beef|porkchop|chicken|mutton|rabbit/i.test(i.name)
    );
    if (smeltables.length === 0) {
      bot.chat('Nothing to smelt.');
      furnace.close();
      return;
    }

    // fuel preference: coal, charcoal, logs, planks
    const fuel = bot.inventory.items().find(i => /coal|charcoal|log|planks|wood/.test(i.name));
    if (!fuel) bot.chat('No fuel found; attempting to start anyway.');

    for (const it of smeltables) {
      try { await furnace.putInput(it.type, null, it.count); } catch {}
    }
    if (fuel) { try { await furnace.putFuel(fuel.type, null, Math.min(fuel.count, 16)); } catch {} }

    bot.chat('Smelting started.');
    setTimeout(()=>{ try { furnace.close(); } catch{} }, 500);
  } catch (e) {
    bot.chat(`Smelt error: ${e.message}`);
  }
};
