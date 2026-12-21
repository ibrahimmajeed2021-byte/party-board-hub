// The standalone build replaces this module with an embedded WebP lookup.
export function artUrl(path) {
  return import.meta.env.BASE_URL + path + '.webp'
}

export function stageArtUrl(gameId) {
  return artUrl('arcade/' + gameId)
}
