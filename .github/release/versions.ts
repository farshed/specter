export function validVersion(value: string) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*))?$/.exec(value)
  if (!match) return false
  const [, major, minor, patch, pre = ""] = match
  return [major, minor, patch, ...pre.split(".")].every((id) => !/^0\d+$/.test(id))
}

export function releaseVersions(tags: Iterable<string>) {
  return [...tags]
    .filter((tag) => tag.startsWith("v") && validVersion(tag.slice(1)))
    .map((tag) => tag.slice(1))
    .sort(Bun.semver.order)
}
