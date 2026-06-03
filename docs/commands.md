# Commands Guide

Put command files in the `commands/` folder.

Basic command format:

```js
module.exports = async (sock, msg, args, ctx) => {
  await ctx.reply("Hello from my command!")
}
```

Object format:

```js
module.exports = {
  name: "hello",
  description: "Sends hello message",
  execute: async (sock, msg, args, ctx) => {
    await ctx.reply("Hello!")
  }
}
```
