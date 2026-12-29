import { expect, test } from "bun:test"
import { selectBuilds } from "../.github/release/targets"

test("tags build every supported platform and architecture", () => {
  const builds = selectBuilds(true, {})
  expect(Object.fromEntries(builds.map(({ target, bundles }) => [target, bundles]))).toEqual({
    "aarch64-apple-darwin": "app",
    "x86_64-apple-darwin": "app",
    "x86_64-unknown-linux-gnu": "deb,appimage",
    "aarch64-unknown-linux-gnu": "deb,appimage",
    "x86_64-pc-windows-msvc": "nsis",
  })
})

test("manual builds can select any single workflow checkbox", async () => {
  const workflow = Bun.YAML.parse(await Bun.file(".github/workflows/release.yml").text())
  const inputs = Object.keys(workflow.on.workflow_dispatch.inputs)
  const builds = selectBuilds(true, {})
  expect(inputs).toHaveLength(builds.length)
  for (const build of builds) {
    const key = `${build.os}_${build.arch}`
    expect(inputs).toContain(key)
    expect(selectBuilds(false, { [key]: true })).toEqual([build])
  }
  expect(() => selectBuilds(false, {})).toThrow("Select at least one build")
})
