module.exports = async (sock, msg, args) => {

    const from = msg.key.remoteJid

    let user

    // 🔹 1. si responde a alguien
    user = msg.message?.extendedTextMessage?.contextInfo?.participant

    // 🔹 2. si menciona
    if (!user) {
        const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid
        if (mentioned && mentioned.length > 0) {
            user = mentioned[0]
        }
    }

    // 🔹 3. si escribe número
    if (!user && args[0]) {
        let number = args.join(" ").replace(/[^0-9]/g, "")
        user = number + "@s.whatsapp.net"
    }

    // 🔹 4. si nada → usa el mismo usuario
    if (!user) {
        user = msg.key.participant || msg.key.remoteJid
    }

    try {

        // obtener foto de perfil
        const url = await sock.profilePictureUrl(user, 'image')

        await sock.sendMessage(from, {
            image: { url },
            caption: "📸 Foto de perfil"
        }, { quoted: msg })

    } catch (err) {

        console.log(err)

        sock.sendMessage(from, {
            text: "❌ No se pudo obtener la foto (privada o no existe)"
        }, { quoted: msg })
    }
}
