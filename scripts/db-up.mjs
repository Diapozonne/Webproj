import { spawnSync } from "node:child_process"
import net from "node:net"
import path from "node:path"
import EmbeddedPostgres from "embedded-postgres"

const PORT = 54329
const USER = "nado"
const PASSWORD = "nado"
const DATABASE = "nado"

function portOpen(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: "127.0.0.1" }, () => {
      socket.end()
      resolve(true)
    })
    socket.on("error", () => resolve(false))
  })
}

if (await portOpen(PORT)) {
  console.log(`PostgreSQL уже слушает 127.0.0.1:${PORT}`)
  process.exit(0)
}

const docker = spawnSync("docker", ["compose", "version"], { stdio: "ignore" })
if (docker.status === 0) {
  const up = spawnSync("docker", ["compose", "up", "-d"], { stdio: "inherit" })
  process.exit(up.status ?? 1)
}

const pg = new EmbeddedPostgres({
  databaseDir: path.join(process.cwd(), ".pgdata"),
  user: USER,
  password: PASSWORD,
  port: PORT,
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
})

try {
  await pg.initialise()
  console.log("Кластер PostgreSQL создан")
} catch (error) {
  console.log(`Инициализация пропущена: ${error instanceof Error ? error.message : error}`)
}

await pg.start()

try {
  await pg.createDatabase(DATABASE)
  console.log(`База ${DATABASE} создана`)
} catch (error) {
  console.log(`База уже есть или создана: ${error instanceof Error ? error.message : error}`)
}

console.log(`PostgreSQL слушает 127.0.0.1:${PORT}, база ${DATABASE}. Окно нужно оставить открытым.`)
await new Promise(() => {})
