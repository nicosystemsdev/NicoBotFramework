module.exports = async (sock, msg, args = []) => {
    const from = msg.key.remoteJid

    if (!from.endsWith("@g.us")) {
        return sock.sendMessage(from, {
            text: "❌ Este comando solo funciona en grupos."
        }, { quoted: msg })
    }

    try {
        const metadata = await sock.groupMetadata(from)
        let users = metadata.participants.map(p => p.id)

        // quitar al bot
        const botId = sock.user?.id?.split(":")[0]
        users = users.filter(u => !u.includes(botId))

        if (users.length < 2) {
            return sock.sendMessage(from, {
                text: "❌ No hay suficientes personas para formar pareja."
            }, { quoted: msg })
        }

        // elegir 2 distintos
        const user1 = users[Math.floor(Math.random() * users.length)]

        let user2
        do {
            user2 = users[Math.floor(Math.random() * users.length)]
        } while (user2 === user1)

        const porcentaje = Math.floor(Math.random() * 101)

        const frases = [
            "pareja del año 😍",
            "se nota la química 💘",
            "aquí hay amor escondido 👀",
            "esto ya parece novela turca 😭",
            "cupido hizo su trabajo 💘",
            "yo solo digo que ahí hay algo 😏",
            "destinados por el algoritmo ❤️",
            "se ven bonitos juntos 🥰",
            "esto huele a boda 💍",
            "amor del bueno según el bot 🤖❤️"
        ]

        const frase = frases[Math.floor(Math.random() * frases.length)]

        const text =
`╭━━━〔 💘 PAREJA RANDOM 💘 〕━━━⬣

💞 @${clean(user1)}
❤️ +
💞 @${clean(user2)}

📊 Compatibilidad: *${porcentaje}%*

✨ Resultado:
${frase}

╰━━━━━━━━━━━━━━━━━━━━⬣`

        await sock.sendMessage(from, {
            text,
            mentions: [user1, user2]
        }, { quoted: msg })

    } catch (err) {
        console.log("PAREJA ERROR:", err)

        await sock.sendMessage(from, {
            text: "❌ Error formando pareja."
        }, { quoted: msg })
    }
}

function clean(jid = "") {
    return jid.split("@")[0].split(":")[0]
}
