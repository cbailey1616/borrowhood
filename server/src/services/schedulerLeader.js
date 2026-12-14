import logger from '../utils/logger.js';

// One live PostgreSQL session owns the scheduler across replicas. The session
// stays out of the API and jobs pools. Closing it releases the lock, including
// after a process crash. As with any failover, individual jobs must be retry-safe.
const claim = 'SELECT pg_try_advisory_lock(812771) AS leader';

export function electScheduler(createSession, startJobs) {
  let stopping = false;
  let wake;
  const sleep = ms => new Promise(resolve => {
    const timer = setTimeout(resolve, ms);
    wake = () => { clearTimeout(timer); resolve(); };
  });

  const run = async () => {
    while (!stopping) {
      let client;
      let drain;
      let disconnected = false;
      const lost = () => {
        disconnected = true;
        wake?.();
      };
      try {
        client = createSession();
        client.on('error', lost);
        client.on('end', lost);
        await client.connect();
        const { rows } = await client.query(claim);
        if (!stopping && !disconnected && rows[0].leader) {
          logger.info('Scheduler leadership acquired');
          drain = startJobs();
          while (!stopping && !disconnected) {
            await sleep(10000);
            if (!stopping && !disconnected) await client.query('SELECT 1');
          }
        }
      } catch (error) {
        logger.warn('Scheduler coordination unavailable', { code: error.code || error.name });
      } finally {
        // Stop timers before releasing the lock on a planned restart.
        try { await drain?.(); }
        catch (error) { logger.error('Scheduler drain failed', { code: error.code || error.name }); }
        if (client) {
          try { await client.end(); }
          catch (error) { logger.warn('Scheduler session closed', { code: error.code || error.name }); }
        }
      }
      if (!stopping) await sleep(10000 + Math.floor(Math.random() * 5000));
    }
  };
  const finished = run();
  return () => {
    stopping = true;
    wake?.();
    return finished;
  };
}
