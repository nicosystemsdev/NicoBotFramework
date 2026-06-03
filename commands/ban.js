module.exports = async (sock, msg) => {

    const from = msg.key.remoteJid

    // solo grupos
    if (!from.endsWith("@g.us")) {
        return sock.sendMessage(from, 
            { text: "❌ Solo en grupos" }, 
            { quoted: msg }
        )
    }

    let user

    // 📌 si responde a alguien
    user = msg.message?.extendedTextMessage?.contextInfo?.participant

    // 📌 si menciona
    if (!user) {
        const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid
        if (mentioned && mentioned.length > 0) {
            user = mentioned[0]
        }
    }

    if (!user) {
        return sock.sendMessage(from, 
            { text: "❌ Responde o menciona al usuario" }, 
            { quoted: msg }
        )
    }

    try {
        await sock.groupParticipantsUpdate(from, [user], "remove")

        await sock.sendMessage(from, {
            text: "🚫 Usuario expulsado del grupo"
        }, { quoted: msg })

    } catch (err) {
        console.log(err)

        sock.sendMessage(from, 
            { text: "❌ No pude expulsarlo (¿soy admin?)" }, 
            { quoted: msg }
        )
    }
}
