export type AutoFillDecisionInput = {
  signature: string
  lastAutoFilledSignature: string
  uiExists: boolean
  exactPageMatch: boolean
  hasPassword: boolean
}

export function shouldAutoFill(input: AutoFillDecisionInput): boolean {
  if (!input.hasPassword) return false
  if (!input.exactPageMatch) return false
  if (!input.signature) return false
  if (!input.uiExists) return true
  return input.signature !== input.lastAutoFilledSignature
}
