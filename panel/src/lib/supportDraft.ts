/** Yarım kalan destek cevabının sekmedeki yeri; form yazar, liste "Taslak" olarak gösterir. */
export const supportDraftKey = (userId: string | undefined, key: string): string =>
  `panel-support-draft:${userId}:${key}`

export function readSupportDraft(userId: string | undefined, key: string): string {
  try {
    return sessionStorage.getItem(supportDraftKey(userId, key))?.trim() ?? ''
  } catch {
    // Depolama kapalıysa taslak da tutulmaz.
    return ''
  }
}
