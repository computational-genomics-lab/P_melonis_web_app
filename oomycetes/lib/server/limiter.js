// A small counting semaphore. Heavy work (BLAST runs, zip downloads) goes
// through one of these so a burst of users queues up instead of starting an
// unbounded number of CPU- and disk-heavy jobs at once. When the queue is
// full the request is refused with 503 rather than piling up.

export class BusyError extends Error {}

export function createLimiter(name, { concurrency, maxQueue }) {
  const key = `__eumicrobeLimiter_${name}`;
  if (globalThis[key]) return globalThis[key];

  let active = 0;
  const queue = [];

  const next = () => {
    if (active >= concurrency || queue.length === 0) return;
    active++;
    const { fn, resolve, reject } = queue.shift();
    const release = () => {
      active--;
      next();
    };
    Promise.resolve()
      .then(fn)
      .then(
        (value) => { release(); resolve(value); },
        (error) => { release(); reject(error); }
      );
  };

  const limiter = {
    run(fn) {
      if (queue.length >= maxQueue) {
        return Promise.reject(new BusyError(`${name} is busy, please retry shortly`));
      }
      return new Promise((resolve, reject) => {
        queue.push({ fn, resolve, reject });
        next();
      });
    },
    stats: () => ({ active, queued: queue.length }),
  };

  globalThis[key] = limiter;
  return limiter;
}

// Shared limits for the external tools: at most 4 running per app process,
// with up to 20 waiting.
export const toolLimiter = createLimiter('tools', { concurrency: 4, maxQueue: 20 });
