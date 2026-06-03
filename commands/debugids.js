module.exports = async (sock, msg) => {
    const from = msg.key.remoteJid

    if (!from.endsWith("@g.us")) {
        return sock.sendMessage(from, {
            text: "❌ Solo funciona en grupos."
        }, { quoted: msg })
    }

    const metadata = await sock.groupMetadata(from)

    let text = "🧪 *DEBUG PARTICIPANTES*\n\n"

    metadata.participants.slice(0, 20).forEach((p, i) => {
        text += `#${i + 1}\n`
        text += `id: ${p.id || "null"}\n`
        text += `jid: ${p.jid || "null"}\n`
        text += `lid: ${p.lid || "null"}\n`
        text += `phoneNumber: ${p.phoneNumber || "null"}\n`
        text += `admin: ${p.admin || "no"}\n\n`
    })

    await sock.sendMessage(from, {
        text
    }, { quoted: msg })
}
