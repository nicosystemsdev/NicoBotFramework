const fs = require('fs')

module.exports = async (sock, msg) => {

    const from = msg.key.remoteJid

    if (!from.endsWith("@g.us")) {
        return sock.sendMessage(from, 
            { text: "❌ Solo funciona en grupos" }, 
            { quoted: msg }
        )
    }

    const user = msg.message?.extendedTextMessage?.contextInfo?.participant

    if (!user) {
        return sock.sendMessage(from, 
            { text: "❌ Responde al mensaje del usuario" }, 
            { quoted: msg }
        )
    }

    let data = []
    try {
        data = JSON.parse(fs.readFileSync("./muted.json"))
    } catch {}

    if (!data.includes(user)) {
        data.push(user)
    }

    fs.writeFileSync("./muted.json", JSON.stringify(data, null, 2))

    await sock.sendMessage(from, {
        text: "🔇 Usuario muteado"
    }, { quoted: msg })
}
