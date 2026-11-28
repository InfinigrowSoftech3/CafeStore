import mongoose from 'mongoose';

const transactionsUnsupported = (error) => (
  error?.code === 20 || error?.codeName === 'IllegalOperation' ||
  /transaction numbers are only allowed/i.test(error?.message || '')
);

/**
 * Returns true when the error is a MongoDB driver state-machine error that
 * arises from attempting a session lifecycle transition that already occurred
 * (e.g. attempting to abort an already-aborted transaction, or end an already-
 * ended session). These are safe to suppress during session cleanup.
 *
 * Root cause: when a business error is thrown from inside session.withTransaction()
 * the driver calls abortTransaction() automatically, then re-throws the error.
 * If the outer catch also re-throws, the driver's withTransaction cleanup path
 * attempts a second abortTransaction() → MongoRuntimeError "Attempted illegal
 * state transition from [TRANSACTION_ABORTED] to [TRANSACTION_ABORTED]".
 *
 * The correct fix is to never throw business errors inside withTransaction callbacks
 * (use out-of-band sentinels — see inventoryService.js). This guard is a defensive
 * second layer that prevents the error from surfacing as a 500 when it leaks through.
 */
const isSessionStateError = (error) => (
  error?.name === 'MongoRuntimeError' &&
  /illegal state transition/i.test(error?.message || '')
);

let cachedTransactionsSupported = null;

/**
 * Run work in a MongoDB transaction. Local non-production standalone MongoDB
 * instances lack transaction support; callers may provide a compensating
 * fallback for that development/test environment. Production never falls back.
 *
 * CALLERS: Do NOT throw business (non-transient) errors directly from inside
 * the work() callback. The MongoDB driver calls abortTransaction() on any throw,
 * then re-throws the error. If the outer catch also re-throws, a second abort
 * attempt occurs → MongoRuntimeError. Store business errors in an out-of-band
 * variable, return from the callback early (signaling natural abort), then
 * throw the stored error after session.withTransaction() resolves.
 */
export const withMongoTransaction = async (work, fallback) => {
  if (process.env.NODE_ENV !== 'production' && fallback && cachedTransactionsSupported === false) {
    return fallback();
  }

  let session;
  try {
    session = await mongoose.startSession();
  } catch (err) {
    if (process.env.NODE_ENV !== 'production' && fallback) {
      cachedTransactionsSupported = false;
      return fallback();
    }
    throw err;
  }

  try {
    const result = await session.withTransaction(() => work(session));
    cachedTransactionsSupported = true;
    return result;
  } catch (error) {
    // Suppress driver-level double-abort state errors; real business or transient
    // errors are propagated normally. This is a defensive guard — the primary
    // prevention is inventoryService.js using out-of-band error sentinels.
    if (isSessionStateError(error)) {
      return undefined;
    }
    if (process.env.NODE_ENV !== 'production' && fallback && transactionsUnsupported(error)) {
      cachedTransactionsSupported = false;
      return fallback();
    }
    throw error;
  } finally {
    // Guard against already-ended sessions during cleanup
    await session.endSession().catch((e) => {
      if (!isSessionStateError(e)) {
        console.warn('[mongoTransaction] endSession warning:', e.message);
      }
    });
  }
};
