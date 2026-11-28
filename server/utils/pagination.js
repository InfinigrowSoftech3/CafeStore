/**
 * Pagination helper utility for Brewhaus Backend
 * Standardizes page and limit extraction and response pagination metadata.
 */

export const parsePagination = (reqOrQuery, defaultLimitOrOptions = 20, maxLimitArg = 100) => {
  const query = reqOrQuery?.query || reqOrQuery || {};
  const isOptionsObj = defaultLimitOrOptions && typeof defaultLimitOrOptions === 'object';
  const defaultLimit = isOptionsObj
    ? (Number(defaultLimitOrOptions.defaultLimit) || 20)
    : (Number(defaultLimitOrOptions) || 20);
  const maxLimit = isOptionsObj
    ? (Number(defaultLimitOrOptions.maxLimit) || 100)
    : (Number(maxLimitArg) || 100);

  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const rawLimit = parseInt(query.limit, 10);
  const limit = Math.min(maxLimit, Math.max(1, rawLimit || defaultLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
};

export const formatPagination = (pageOrObj, limit, total) => {
  const p = pageOrObj && typeof pageOrObj === 'object' ? Number(pageOrObj.page) || 1 : Number(pageOrObj) || 1;
  const l = pageOrObj && typeof pageOrObj === 'object' ? Number(pageOrObj.limit) || 20 : Number(limit) || 20;
  const t = pageOrObj && typeof pageOrObj === 'object' ? Number(pageOrObj.total) || 0 : Number(total) || 0;
  return {
    page: p,
    limit: l,
    total: t,
    pages: Math.max(1, Math.ceil(t / l)) || 1,
  };
};
