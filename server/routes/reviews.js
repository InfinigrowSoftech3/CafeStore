import express from 'express';
import mongoose from 'mongoose';
import Review from '../models/Review.js';
import Order from '../models/Order.js';
import { protect, ownerOrManager } from '../middleware/auth.js';
import { tenantFromAuthenticatedUser } from '../middleware/tenant.js';
import { branchScopeMiddleware } from '../middleware/branchIsolation.js';
import { writeAuditLog } from '../services/auditLog.js';
import { parsePagination, formatPagination } from '../utils/pagination.js';

const router = express.Router();

const runMiddleware = (middleware, req, res) =>
  new Promise((resolve, reject) => {
    middleware(req, res, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });

/**
 * Separates authenticated Admin Panel access from public customer storefront queries.
 * When a Bearer token is supplied, authenticates the user, enforces owner/manager role,
 * validates café ownership (preventing cross-tenant ?cafeId= tampering), and attaches branch context.
 */
const resolveReviewAccess = async (req, res, next) => {
  try {
    const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
    const hasExplicitCustomerContext = Boolean(
      req.query?.cafe ||
      req.query?.cafeSlug ||
      req.query?.slug ||
      req.query?.tenant ||
      req.query?.tableToken ||
      req.headers['x-tenant-slug'] ||
      req.headers['x-table-token']
    );

    if (hasBearer && !hasExplicitCustomerContext) {
      await runMiddleware(protect, req, res);
      if (res.headersSent) return;
      await runMiddleware(ownerOrManager, req, res);
      if (res.headersSent) return;
      await runMiddleware(tenantFromAuthenticatedUser, req, res);
      if (res.headersSent) return;
      await runMiddleware(branchScopeMiddleware, req, res);
      if (res.headersSent) return;
      req.isAdminReviewsRequest = true;
    } else {
      req.isAdminReviewsRequest = false;
      const rawBranchId = req.query?.branchId;
      if (rawBranchId && mongoose.isValidObjectId(rawBranchId)) {
        req.branchId = new mongoose.Types.ObjectId(rawBranchId);
      }
    }
    return next();
  } catch (error) {
    return next(error);
  }
};

const getStarBucketFilter = (starValue) => {
  const star = Number(starValue);
  if (!Number.isInteger(star) || star < 1 || star > 5) return null;
  if (star === 5) return { $gte: 4.5 };
  if (star === 1) return { $lt: 1.5 };
  return { $gte: star - 0.5, $lt: star + 0.5 };
};

const buildBranchFilter = async (branchId, isMainBranch = false) => {
  if (!branchId || !mongoose.isValidObjectId(branchId)) return null;
  const branchObjectId = new mongoose.Types.ObjectId(branchId);
  const orderQuery = isMainBranch
    ? { $or: [{ branchId: branchObjectId }, { branchId: null }, { branchId: { $exists: false } }] }
    : { branchId: branchObjectId };
  const branchOrderIds = await Order.find(orderQuery).distinct('_id');
  const orConditions = [
    { branchId: branchObjectId },
    { branchId: null, orderId: { $in: branchOrderIds } },
    { branchId: { $exists: false }, orderId: { $in: branchOrderIds } },
  ];
  if (isMainBranch) {
    orConditions.push({ branchId: null, orderId: null });
    orConditions.push({ branchId: { $exists: false }, orderId: null });
  }
  return { $or: orConditions };
};

const formatReviewDoc = (review) => ({
  ...review,
  rating: review.overallRating ?? 0,
  tableNumber: review.tableNumber ?? review.orderId?.tableNumber ?? null,
  branchId: review.branchId ?? review.orderId?.branchId ?? null,
  orderNumber: review.orderNumber || review.orderId?.orderNumber || '',
  ownerReply: review.reply?.text ? review.reply : null,
});

// GET /api/reviews — List reviews & rating breakdown
router.get('/', resolveReviewAccess, async (req, res, next) => {
  try {
    const { status, rating, minRating } = req.query;
    const { page, limit, skip } = parsePagination(req, 20, 100);

    const conditions = [];

    if (!req.isAdminReviewsRequest) {
      conditions.push({ status: 'published' });
    } else if (status && status !== 'ALL' && ['published', 'hidden', 'flagged'].includes(status)) {
      conditions.push({ status });
    }

    if (rating && rating !== 'ALL') {
      const bucketFilter = getStarBucketFilter(rating);
      if (bucketFilter) {
        conditions.push({ overallRating: bucketFilter });
      }
    } else if (minRating && minRating !== 'ALL') {
      const parsedMin = Number(minRating);
      if (Number.isFinite(parsedMin)) {
        conditions.push({ overallRating: { $gte: parsedMin } });
      }
    }

    const branchMatch = await buildBranchFilter(req.branchId, Boolean(req.branch?.isMain));
    if (branchMatch) {
      conditions.push(branchMatch);
    }

    const query = conditions.length > 0 ? { $and: conditions } : {};

    const statsMatchConditions = [{ status: 'published' }];
    if (branchMatch) statsMatchConditions.push(branchMatch);
    const statsMatch = statsMatchConditions.length === 1 ? statsMatchConditions[0] : { $and: statsMatchConditions };

    const [reviews, totalCount, statsData, distributionRows] = await Promise.all([
      Review.find(query)
        .populate('orderId', 'tableNumber branchId orderNumber')
        .populate('reply.repliedBy', 'name')
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Review.countDocuments(query),
      Review.aggregate([
        { $match: statsMatch },
        {
          $group: {
            _id: null,
            avgOverall: { $avg: '$overallRating' },
            avgFood: { $avg: '$foodRating' },
            avgService: { $avg: '$serviceRating' },
            avgAmbience: { $avg: '$ambienceRating' },
            count: { $sum: 1 },
          },
        },
      ]),
      Review.aggregate([
        { $match: statsMatch },
        {
          $project: {
            starBucket: {
              $min: [5, { $max: [1, { $round: ['$overallRating', 0] }] }],
            },
          },
        },
        {
          $group: {
            _id: '$starBucket',
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const row of distributionRows) {
      const bucket = Number(row._id);
      if (bucket >= 1 && bucket <= 5) {
        ratingDistribution[bucket] = row.count || 0;
      }
    }

    const hasReviews = statsData.length > 0 && statsData[0].count > 0;
    const stats = hasReviews
      ? {
          overall: Number((statsData[0].avgOverall || 0).toFixed(1)),
          averageRating: Number((statsData[0].avgOverall || 0).toFixed(1)),
          food: Number((statsData[0].avgFood || 0).toFixed(1)),
          service: Number((statsData[0].avgService || 0).toFixed(1)),
          ambience: Number((statsData[0].avgAmbience || 0).toFixed(1)),
          totalReviews: statsData[0].count,
          ratingDistribution,
        }
      : {
          overall: 0,
          averageRating: 0,
          food: 0,
          service: 0,
          ambience: 0,
          totalReviews: 0,
          ratingDistribution,
        };

    const normalizedReviews = reviews.map(formatReviewDoc);
    const pagination = formatPagination(page, limit, totalCount);

    return res.json({
      success: true,
      reviews: normalizedReviews,
      stats,
      ratingDistribution,
      totalCount,
      page,
      totalPages: pagination.totalPages,
      pagination,
      data: {
        reviews: normalizedReviews,
        statistics: {
          totalReviews: stats.totalReviews,
          averageRating: stats.averageRating,
          food: stats.food,
          service: stats.service,
          ambience: stats.ambience,
          ratingDistribution,
        },
        pagination: {
          page: pagination.page,
          limit: pagination.limit,
          totalPages: totalCount === 0 ? 0 : pagination.totalPages,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
});

// POST /api/reviews — Submit customer feedback
router.post('/', async (req, res, next) => {
  try {
    const { orderId, foodRating, serviceRating, ambienceRating, comment, customerName, customerPhone } = req.body;

    if (!orderId) {
      return res.status(400).json({ error: 'Order ID is required to submit a review.' });
    }
    if (!mongoose.isValidObjectId(orderId)) {
      return res.status(400).json({ error: 'Invalid order ID.' });
    }

    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const fRate = Number(foodRating);
    const sRate = Number(serviceRating);
    const aRate = Number(ambienceRating);

    if (!fRate || fRate < 1 || fRate > 5 || !sRate || sRate < 1 || sRate > 5 || !aRate || aRate < 1 || aRate > 5) {
      return res.status(400).json({ error: 'Ratings for food, service, and ambience must each be between 1 and 5.' });
    }

    // Check if review already exists for this order
    const existing = await Review.findOne({ orderId });
    if (existing) {
      return res.status(400).json({ error: 'A review has already been submitted for this order.' });
    }

    const overall = Math.round(((fRate + sRate + aRate) / 3) * 10) / 10;
    const review = await Review.create({
      tenantId: req.tenantId,
      branchId: order.branchId || req.branchId || null,
      orderId: order._id,
      orderNumber: order.orderNumber,
      tableNumber: order.tableNumber ?? null,
      customerName: customerName || order.customer?.name || 'Customer',
      customerPhone: customerPhone || order.customer?.phone || '',
      foodRating: fRate,
      serviceRating: sRate,
      ambienceRating: aRate,
      overallRating: overall,
      comment: String(comment || '').trim().slice(0, 1000),
      status: 'published',
    });

    return res.status(201).json({ success: true, review: formatReviewDoc(review.toObject()) });
  } catch (error) {
    return next(error);
  }
});

// POST /api/reviews/:id/reply — Management reply to review
router.post('/:id/reply', protect, ownerOrManager, tenantFromAuthenticatedUser, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid review ID.' });
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'Reply text cannot be empty.' });
    }

    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ error: 'Review not found.' });

    review.reply = {
      text: text.trim().slice(0, 1000),
      repliedAt: new Date(),
      repliedBy: req.user?._id || null,
    };

    await review.save();

    await writeAuditLog({
      actor: req.user,
      action: 'review.replied',
      targetType: 'Review',
      targetId: review._id,
      details: { orderNumber: review.orderNumber },
    });

    return res.json({ success: true, review: formatReviewDoc(review.toObject()) });
  } catch (error) {
    return next(error);
  }
});

// PATCH /api/reviews/:id/status — Moderate review visibility
router.patch('/:id/status', protect, ownerOrManager, tenantFromAuthenticatedUser, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'Invalid review ID.' });
    const { status } = req.body;
    if (!['published', 'hidden', 'flagged'].includes(status)) {
      return res.status(400).json({ error: 'Status must be published, hidden, or flagged.' });
    }

    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ error: 'Review not found.' });

    review.status = status;
    await review.save();

    return res.json({ success: true, review: formatReviewDoc(review.toObject()) });
  } catch (error) {
    return next(error);
  }
});

export default router;
