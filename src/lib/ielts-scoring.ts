// Cambridge IELTS 40-mark raw score to Band conversion

export function rawToListeningBand(raw40: number): number {
  if (raw40 >= 39) return 9.0;
  if (raw40 >= 37) return 8.5;
  if (raw40 >= 35) return 8.0;
  if (raw40 >= 32) return 7.5;
  if (raw40 >= 30) return 7.0;
  if (raw40 >= 26) return 6.5;
  if (raw40 >= 23) return 6.0;
  if (raw40 >= 18) return 5.5;
  if (raw40 >= 16) return 5.0;
  if (raw40 >= 13) return 4.5;
  if (raw40 >= 10) return 4.0;
  if (raw40 >= 7) return 3.5;
  if (raw40 >= 4) return 3.0;
  return raw40 > 0 ? 2.5 : 1.0;
}

export function rawToReadingBand(raw40: number, track: "academic" | "general" = "academic"): number {
  if (track === "general") {
    if (raw40 >= 40) return 9.0;
    if (raw40 >= 39) return 8.5;
    if (raw40 >= 37) return 8.0;
    if (raw40 >= 36) return 7.5;
    if (raw40 >= 34) return 7.0;
    if (raw40 >= 32) return 6.5;
    if (raw40 >= 30) return 6.0;
    if (raw40 >= 27) return 5.5;
    if (raw40 >= 23) return 5.0;
    if (raw40 >= 19) return 4.5;
    if (raw40 >= 15) return 4.0;
    return raw40 > 0 ? 3.0 : 1.0;
  }

  // Academic Reading
  if (raw40 >= 39) return 9.0;
  if (raw40 >= 37) return 8.5;
  if (raw40 >= 35) return 8.0;
  if (raw40 >= 33) return 7.5;
  if (raw40 >= 30) return 7.0;
  if (raw40 >= 27) return 6.5;
  if (raw40 >= 23) return 6.0;
  if (raw40 >= 19) return 5.5;
  if (raw40 >= 15) return 5.0;
  if (raw40 >= 13) return 4.5;
  if (raw40 >= 10) return 4.0;
  return raw40 > 0 ? 3.0 : 1.0;
}

export function scaleTo40(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 40);
}

export function roundIeltsBand(avg: number): number {
  return Math.round(avg * 2) / 2;
}
