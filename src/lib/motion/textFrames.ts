import { createAmbientLoop } from "./ambient";

type TextFrame = (now: number) => boolean;
const jobs = new Set<TextFrame>();
const loop = createAmbientLoop(now => {
  for (const job of jobs) if (!job(now)) jobs.delete(job);
  if (jobs.size) loop.wake();
  else loop.stop();
});

/** Share one 30 Hz frame callback among all active text decoders. */
export function animateTextFrames(frame: TextFrame) {
  jobs.add(frame);
  loop.wake(true);
  return () => {
    jobs.delete(frame);
    if (!jobs.size) loop.stop();
  };
}
