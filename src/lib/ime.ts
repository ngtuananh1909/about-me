/**
 * True while an input method is composing text (Vietnamese Telex or VNI, for example). Enter then
 * commits the syllable and Escape cancels it, so neither belongs to a palette or a launcher.
 * Safari reports the Enter that ends a composition with `isComposing` already false, but with the
 * legacy keyCode 229, which is why that deprecated field is still read here.
 */
export function isComposing(event: { nativeEvent: KeyboardEvent }): boolean {
  const legacy = event.nativeEvent as { keyCode?: number };
  return event.nativeEvent.isComposing || legacy.keyCode === 229;
}
