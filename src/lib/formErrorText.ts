/** Joins the validation messages currently on a form. */
export function formErrorText(bag: object | null | undefined): string | undefined {
  if (!bag) return undefined
  const messages: string[] = []
  const visit = (value: unknown) => {
    if (typeof value === 'string') {
      const text = value.trim()
      if (text && !messages.includes(text)) messages.push(text)
      return
    }
    if (Array.isArray(value)) {
      value.forEach(visit)
      return
    }
    if (value && typeof value === 'object') {
      Object.values(value).forEach(visit)
    }
  }
  visit(bag)
  return messages.length ? messages.join(' ') : undefined
}
