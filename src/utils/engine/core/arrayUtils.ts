export function getIndexOfFirst<T>(
  source: ArrayLike<T>,
  checkCallback: (value: T) => boolean
): number | null {
  for (let i = 0; i < source.length; i++) {
    if (checkCallback(source[i])) {
      return i
    }
  }

  return null
}
