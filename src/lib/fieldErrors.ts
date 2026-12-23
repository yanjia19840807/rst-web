/** FieldError expects an errors array; omit the prop when there is no message. */
export function fieldErrors(message?: string | null) {
  const text = message?.trim()
  return text ? [text] : undefined
}
