const fs = require('fs')

module.exports = async (sock, msg) => {

    const from = msg.key.remoteJid

    const user = msg.message?.extendedTextMessage?.contextInfo?.participant

    if (!user) {
        return sock.sendMessage(from, 
            { text: "❌ Responde al usuario" }, 
            { quoted: msg }
        )
    }

    let data = []
    try {
        data = JSON.parse(fs.readFileSync("./muted.json"))
    } catch {}

    data = data.filter(u => u !== user)

    fs.writeFileSync("./muted.json", JSON.stringify(data, null, 2))

    await sock.sendMessage(from, {
        text: "🔊 Usuario desmuteado"
    }, { quoted: msg })
}
