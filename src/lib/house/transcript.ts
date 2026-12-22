/**
 * What has been said so far, from the pieces a browser's speech recognition returns. Some Android phones repeat the
 * whole sentence in each piece instead of adding to it, so a piece that starts with what is already there replaces it.
 */
export function joinSpeech(pieces: readonly string[]): string {
  return pieces.map((p) => p.trim()).filter(Boolean).reduce((said, piece) => {
    const isRepeat = said !== '' && piece.toLowerCase().startsWith(said.toLowerCase())
    return isRepeat || said === '' ? piece : `${said} ${piece}`
  }, '')
}
