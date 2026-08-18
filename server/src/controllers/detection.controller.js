import { Detection } from '../models/Detection.js';
import { asyncRoute, badRequest } from '../utils/http.js';

const MAX_BATCH = 20;

/** Object-recognition history: labels and scores, never frames. */
export const record = asyncRoute(async (req, res) => {
  const items = Array.isArray(req.body?.detections) ? req.body.detections : [req.body];
  if (!items.length || items.length > MAX_BATCH) throw badRequest(`Send 1-${MAX_BATCH} detections`);

  const docs = items.map((item) => {
    const objectName = typeof item?.objectName === 'string' ? item.objectName.trim().slice(0, 60) : '';
    const confidence = Number(item?.confidence);
    if (!objectName) throw badRequest('objectName is required');
    if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
      throw badRequest('confidence must be between 0 and 1');
    }
    return { userId: req.user._id, objectName, confidence };
  });

  await Detection.insertMany(docs);
  res.status(201).json({ saved: docs.length });
});

export const list = asyncRoute(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const detections = await Detection.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  res.json({
    detections: detections.map((d) => ({
      id: d._id, objectName: d.objectName, confidence: d.confidence, createdAt: d.createdAt,
    })),
  });
});

export const clear = asyncRoute(async (req, res) => {
  const { deletedCount } = await Detection.deleteMany({ userId: req.user._id });
  res.json({ deleted: deletedCount });
});
