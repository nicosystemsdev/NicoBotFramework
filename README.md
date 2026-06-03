# NicoBot Framework

Open source WhatsApp bot framework for communities and support, built with Node.js and Baileys.

## Features

- Pairing code login
- Dynamic commands folder
- Dynamic listeners folder
- Hot reload for commands
- Public commands and admin/owner-only commands
- Built-in `.menu`, `.help`, `.ping`, `.info`, `.reload`, `.restart`
- Termux-friendly
- PM2 support
- No permanent “typing...” status

## Termux Installation

```bash
pkg update && pkg upgrade -y
pkg install nodejs git ffmpeg -y
git clone https://github.com/nicosystemsdev/NicoBotFramework.git
cd NicoBotFramework
npm install
npm start
```

When it asks for your number, enter it without `+`.

Example:

```txt
5493834939206
```

## Keep the bot running with PM2

```bash
npm install -g pm2
pm2 start index.js --name nicobot
pm2 save
```

Logs:

```bash
pm2 logs nicobot
```

Restart:

```bash
pm2 restart nicobot
```

Stop:

```bash
pm2 stop nicobot
```

## Commands

Create a file inside `commands/`.

Example: `commands/test.js`

```js
module.exports = async (sock, msg, args, ctx) => {
  await ctx.reply("✅ Test command working!")
}
```

Use it in WhatsApp:

```txt
.test
```

Commands are hot-reloaded automatically, so when you edit a command, use it again and it will load the new code.

## Listeners

Create a file inside `listeners/`.

Example: `listeners/log.js`

```js
module.exports = async (sock, msg, ctx) => {
  console.log("New message from:", ctx.sender)
}
```

## Edit owner numbers

Open `index.js` and edit:

```js
const OWNERS = [
  "584161245229",
  "5493834939206"
]
```

Use numbers without `+`.

## Public commands

Open `index.js` and edit:

```js
const PUBLIC_COMMANDS = [
  "menu",
  "help",
  "ping",
  "info",
  "play",
  "s",
  "sticker"
]
```

Commands not listed there are only for owners/admins.

## Storage mode for Termux

If you want to run it from `/storage/emulated/0/`:

```bash
termux-setup-storage
cd /storage/emulated/0
git clone https://github.com/YOUR_USERNAME/NicoBotFramework.git
cd NicoBotFramework
npm install
BOT_BASE_DIR=/storage/emulated/0/NicoBotFramework npm start
```

Recommended: use Termux home folder for better Node.js permissions.

## License

MIT
