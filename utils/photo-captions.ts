export type Caption = { id: number; generated_text: string };
export type CaptionSet = {
  generations: Caption[];
  voice?: { saved: number; rejected: number };
  selected: number;
};
export type Photo = { id: string; name: string; data: string };
export type PhotoSets = Record<string, CaptionSet | undefined>;

export function choice(set?: CaptionSet) {
  return set?.generations.find(option => option.id === set.selected);
}

// Never bind a caption to a position. Reordering a photo must move its pick too.
export function orderedCaptions(photos: Photo[], sets: PhotoSets) {
  const picks = photos.map(photo => choice(sets[photo.id]));
  if (!picks.length || picks.some(pick => !pick)) return "";
  return picks.map((pick, i) => `${i + 1}. ${pick!.generated_text}`).join("\n");
}

// Each photo uses the existing authenticated, three-option workflow. Limit
// concurrency and retain successes if the provider interrupts a longer batch.
export async function writeForPhotos(
  photos: Photo[],
  previous: PhotoSets,
  request: (images: string[]) => Promise<CaptionSet>,
  progress: (done: number) => void,
) {
  const sets = { ...previous };
  const errors: Record<string, string> = {};
  const pending = photos.filter(photo => !sets[photo.id]);
  let done = photos.length - pending.length;
  async function worker() {
    while (pending.length) {
      const photo = pending.shift()!;
      try {
        const set = await request([photo.data]);
        // Start with only one emoji across the post. Every photo still offers
        // the full set of alternatives, including its own paired emoji if enabled.
        const plain = set.generations.find(item => !/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(item.generated_text));
        sets[photo.id] = photo === photos[0] || !plain ? set : { ...set, selected: plain.id };
      } catch (error) {
        errors[photo.id] = error instanceof Error ? error.message : "Please try again.";
      }
      progress(++done);
    }
  }
  await Promise.all([worker(), worker()]);
  return { sets, errors };
}
