# TheFlayer Bot – PvP God + Universal Grinder (1.21.7, cracked/offline)

A human-like Mineflayer bot that fights (PvP), grinds anything (ores, mobs, crops, blocks), smelts, crafts furnaces, and stores items in a chest — all via chat commands.

## Setup
1) Install Node.js 18+  
2) In a terminal:
   ```bash
   npm install
   cp .env.example .env
   # edit .env with your server host + port (and keep MC_PASS blank for cracked)
   npm start
   ```

## Commands (only OWNER in .env can control)
- `!help` — list commands  
- `!status` — health/food/inventory/position summary  
- `!follow me` — follow you  
- `!guard here` — guard your current spot  
- `!stop` — cancel all tasks  
- `!smelt` — auto-smelt inventory (craft/place/fuel furnace if needed)  
- `!store all` — deposit items into a nearby (or newly placed) chest  
- `!grind <n> <item>` — grind until `<n>` of `<item>` is in inventory  
- `!grind <n> stack <item>` — same, but stacks (e.g., `!grind 2 stack mutton` => 128)  
- `!grind cancel` — cancel current grind

## Notes
- This is a general template — some servers/plugins may change container handling.
- For advanced farms (auto replant), consider farm coordinates or plugins.
- Be sure your server allows bots.
