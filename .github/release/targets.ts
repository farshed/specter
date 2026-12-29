const targets = [
  { os: "macos", arch: "aarch64", runner: "macos-15", target: "aarch64-apple-darwin", bundles: "app" },
  { os: "macos", arch: "x86_64", runner: "macos-15", target: "x86_64-apple-darwin", bundles: "app" },
  { os: "linux", arch: "x86_64", runner: "ubuntu-24.04", target: "x86_64-unknown-linux-gnu", bundles: "deb,appimage" },
  { os: "linux", arch: "aarch64", runner: "ubuntu-24.04-arm", target: "aarch64-unknown-linux-gnu", bundles: "deb,appimage" },
  { os: "windows", arch: "x86_64", runner: "windows-2025", target: "x86_64-pc-windows-msvc", bundles: "nsis" },
]

export function selectBuilds(tagged: boolean, inputs: Record<string, boolean>) {
  const builds = targets.filter(({ os, arch }) => tagged || inputs[`${os}_${arch}`] === true)
  if (!builds.length) throw new Error("Select at least one build.")
  return builds
}
