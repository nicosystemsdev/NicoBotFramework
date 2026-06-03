const fs = require("fs")
const path = require("path")

const DB_PATH = path.join(__dirname, "../data/facts_used.json")

const facts = [
    "El pulpo tiene tres corazones.",
    "Los tiburones existen desde antes que los árboles.",
    "La miel nunca caduca si está bien guardada.",
    "Los plátanos son ligeramente radiactivos.",
    "Un día en Venus dura más que un año en Venus.",
    "Las nutrias marinas se toman de la mano mientras duermen.",
    "Los flamencos nacen grises, no rosados.",
    "El corazón de una ballena azul puede pesar más que un auto pequeño.",
    "Los gatos pueden hacer más de 100 sonidos diferentes.",
    "Los perros pueden oler algunas enfermedades humanas.",
    "La Torre Eiffel puede crecer varios centímetros en verano por el calor.",
    "Los caracoles pueden dormir durante años.",
    "El hielo caliente existe en condiciones extremas de presión.",
    "Los pingüinos tienen rodillas.",
    "El ADN humano es 60% similar al de una banana.",
    "La luz del Sol tarda unos 8 minutos en llegar a la Tierra.",
    "Los cuervos pueden recordar rostros humanos.",
    "Las abejas pueden reconocer caras.",
    "El agua puede hervir y congelarse al mismo tiempo en ciertas condiciones.",
    "Los koalas tienen huellas dactilares parecidas a las humanas.",
    "Un rayo puede ser cinco veces más caliente que la superficie del Sol.",
    "Los caballitos de mar machos son los que quedan embarazados.",
    "El océano produce gran parte del oxígeno que respiramos.",
    "Los elefantes no pueden saltar.",
    "Las jirafas tienen la misma cantidad de vértebras cervicales que los humanos.",
    "La sangre de los cangrejos herradura es azul.",
    "Las mariposas saborean con las patas.",
    "El sonido no viaja en el vacío.",
    "Saturno podría flotar en agua si existiera una bañera gigante.",
    "Los ojos de los avestruces son más grandes que su cerebro.",
    "Las ranas pueden congelarse parcialmente y sobrevivir.",
    "Los delfines duermen con medio cerebro despierto.",
    "Las hormigas no tienen pulmones.",
    "El récord de vuelo de una gallina es de 13 segundos.",
    "Los humanos comparten alrededor del 98% de ADN con los chimpancés.",
    "El metal más abundante en la corteza terrestre es el aluminio.",
    "La Luna se aleja de la Tierra unos centímetros cada año.",
    "El olor de la lluvia se llama petricor.",
    "Los camaleones no cambian de color solo para camuflarse, también por temperatura y comunicación.",
    "Los bebés tienen más huesos que los adultos.",
    "La lengua de una ballena azul puede pesar tanto como un elefante.",
    "Las estrellas de mar no tienen cerebro.",
    "Algunas tortugas pueden respirar por el trasero.",
    "El nombre completo de Barbie es Barbara Millicent Roberts.",
    "Los mosquitos se sienten atraídos por el dióxido de carbono que exhalamos.",
    "El planeta más caliente del sistema solar es Venus, no Mercurio.",
    "Las cebras tienen rayas únicas como huellas dactilares.",
    "Los escorpiones brillan bajo luz ultravioleta.",
    "La primera computadora pesaba varias toneladas.",
    "El ajedrez tiene más posibles partidas que átomos en el universo observable."
]

module.exports = async (sock, msg) => {
    const from = msg.key.remoteJid

    let db = loadDB()

    if (!db[from]) db[from] = []

    // Si ya usó todos, reinicia para que vuelva a rotar sin quedarse sin facts
    if (db[from].length >= facts.length) {
        db[from] = []
    }

    const available = facts
        .map((fact, index) => ({ fact, index }))
        .filter(item => !db[from].includes(item.index))

    const picked = available[Math.floor(Math.random() * available.length)]

    db[from].push(picked.index)
    saveDB(db)

    await sock.sendMessage(from, {
        text: `📌 Facto #${picked.index + 1}\n\n${picked.fact}`
    }, { quoted: msg })
}

function loadDB() {
    try {
        if (!fs.existsSync("./data")) fs.mkdirSync("./data")
        if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, JSON.stringify({}, null, 2))
        return JSON.parse(fs.readFileSync(DB_PATH))
    } catch {
        return {}
    }
}

function saveDB(db) {
    try {
        if (!fs.existsSync("./data")) fs.mkdirSync("./data")
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2))
    } catch (err) {
        console.log("Error guardando facts:", err.message)
    }
}
