import { appendFileSync, readFileSync, writeFileSync } from "node:fs"
import { selectBuilds } from "./targets"
import { releaseVersions, validVersion } from "./versions"

const { GITHUB_EVENT_NAME, GITHUB_REF_NAME, GITHUB_REPOSITORY, GITHUB_OUTPUT } = Bun.env
const tagged = GITHUB_EVENT_NAME === "push"
const builds = selectBuilds(tagged, JSON.parse(Bun.env.BUILD_INPUTS || "{}"))

if (tagged) {
  const tag = GITHUB_REF_NAME ?? ""
  const version = tag.slice(1)
  if (!tag.startsWith("v") || !validVersion(version)) throw new Error("Expected a version tag such as v0.1.0.")
  const read = (path: string) => readFileSync(path, "utf8")
  const versions = {
    "package.json": JSON.parse(read("package.json")).version,
    "src-tauri/tauri.conf.json": JSON.parse(read("src-tauri/tauri.conf.json")).version,
    "src-tauri/Cargo.toml": Bun.TOML.parse(read("src-tauri/Cargo.toml")).package.version,
  }
  for (const [file, value] of Object.entries(versions)) {
    if (value !== version) throw new Error(`${tag} does not match ${file} version ${value}.`)
  }

  const tags = Bun.spawnSync(["git", "tag", "--list", "v*"])
  if (!tags.success) throw new Error(tags.stderr.toString())
  const earlier = releaseVersions(tags.stdout.toString().split("\n")).filter((v) => Bun.semver.order(v, version) < 0)
  const body = [read(".github/release/body.md").trim()]
  if (earlier.length) {
    const sections = read(".github/release/CHANGELOG.md").split(/^##\s+/m)
    const section = sections.find((s) => s.split(/\s/, 1)[0] === version)
    const changes = section?.split("\n").slice(1).join("\n").trim()
    if (!changes) throw new Error(`Add release notes under ## ${version} in .github/release/CHANGELOG.md.`)
    body.push("## What's new", changes)
    const previous = earlier.findLast((v) => !v.includes("-"))
    if (previous && Bun.env.RELEASE_REPO === GITHUB_REPOSITORY) {
      body.push(`[Full changelog](https://github.com/${GITHUB_REPOSITORY}/compare/v${previous}...${tag})`)
    }
  }
  writeFileSync("release-notes.md", body.join("\n\n") + "\n")
}

if (!GITHUB_OUTPUT) throw new Error("Missing GITHUB_OUTPUT.")
appendFileSync(GITHUB_OUTPUT, `builds=${JSON.stringify(builds)}\n`)
