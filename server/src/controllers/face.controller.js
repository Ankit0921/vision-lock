import { User } from '../models/User.js';
import { config } from '../config.js';
import {
  parseDescriptor, averageDescriptors, similarity, similarityPercent, isMatch,
} from '../services/face.service.js';
import { issueToken, tokenTtlSeconds } from '../services/token.service.js';
import { requireEmail } from '../middleware/validate.js';
import { asyncRoute, badRequest, unauthorized } from '../utils/http.js';

const MIN_SAMPLES = 3;
const MAX_SAMPLES = 10;

/**
 * FACE ENROLMENT. Stores the averaged template for the authenticated principal.
 * Descriptors arrive already computed in the browser: no image ever reaches us.
 */
export const enroll = asyncRoute(async (req, res) => {
  const raw = req.body?.descriptors;
  if (!Array.isArray(raw) || raw.length < MIN_SAMPLES || raw.length > MAX_SAMPLES) {
    throw badRequest(`Send between ${MIN_SAMPLES} and ${MAX_SAMPLES} face samples`);
  }
  const descriptors = raw.map(parseDescriptor);
  if (descriptors.some((d) => d === null)) {
    throw badRequest(`Each sample must be ${config.faceDescriptorLength} finite numbers`);
  }

  // samples must agree with each other, otherwise it is several people or a bad capture
  const template = averageDescriptors(descriptors);
  const worst = Math.min(...descriptors.map((d) => similarity(d, template)));
  if (worst < config.faceMatchThreshold) {
    throw badRequest('Samples do not look like the same face. Hold still and enroll again.', {
      consistency: similarityPercent(worst),
    });
  }

  const user = await User.findById(req.user._id);
  user.faceTemplate = template;
  user.faceEnrolledAt = new Date();
  user.faceSampleCount = descriptors.length;
  await user.save();

  // enrolment completes setup, so upgrade the token to a full session
  res.status(201).json({
    user: user.toPublic(),
    consistency: similarityPercent(worst),
    token: issueToken(user, 'session', 'face'),
    scope: 'session',
    expiresIn: tokenTtlSeconds(),
  });
});

/**
 * FACE VERIFICATION (1:1). Compares a live descriptor against one claimed identity.
 * The claim comes from the bearer token, never from the body.
 */
export const verify = asyncRoute(async (req, res) => {
  const probe = parseDescriptor(req.body?.descriptor);
  if (!probe) throw badRequest(`descriptor must be ${config.faceDescriptorLength} finite numbers`);

  const user = await User.findById(req.user._id).select('+faceTemplate');
  if (!user.faceTemplate?.length) throw badRequest('No face is enrolled for this account');

  const score = similarity(probe, user.faceTemplate);
  const recognized = isMatch(score);

  res.json({
    status: recognized ? 'recognized' : 'unknown',
    recognized,
    match: similarityPercent(score),
    threshold: similarityPercent(config.faceMatchThreshold),
    user: recognized ? { id: user._id, name: user.name } : null,
    token: recognized ? issueToken(user, 'session', 'face') : null,
    expiresIn: recognized ? tokenTtlSeconds() : null,
  });
});

/**
 * FACE RECOGNITION / identification (1:N). Unauthenticated on purpose: this is the
 * unlock screen. Rate limited, and it only ever returns the single best match above
 * threshold. Below threshold it says "unknown" rather than guessing.
 */
export const identify = asyncRoute(async (req, res) => {
  const probe = parseDescriptor(req.body?.descriptor);
  if (!probe) throw badRequest(`descriptor must be ${config.faceDescriptorLength} finite numbers`);

  const candidates = await User.find({ faceEnrolledAt: { $ne: null } }).select('+faceTemplate');
  let best = null;
  for (const candidate of candidates) {
    if (!candidate.faceTemplate?.length) continue;
    const score = similarity(probe, candidate.faceTemplate);
    if (!best || score > best.score) best = { candidate, score };
  }

  if (!best || !isMatch(best.score)) {
    return res.status(401).json({
      status: 'unknown',
      recognized: false,
      match: best ? similarityPercent(best.score) : 0,
      threshold: similarityPercent(config.faceMatchThreshold),
      message: 'Unknown person. Access denied.',
    });
  }

  return res.json({
    status: 'recognized',
    recognized: true,
    match: similarityPercent(best.score),
    threshold: similarityPercent(config.faceMatchThreshold),
    user: { id: best.candidate._id, name: best.candidate.name },
    token: issueToken(best.candidate, 'session', 'face'),
    expiresIn: tokenTtlSeconds(),
  });
});

/** Deletes the biometric template. The account survives, the face data does not. */
export const removeTemplate = asyncRoute(async (req, res) => {
  const user = await User.findById(req.user._id);
  user.faceTemplate = null;
  user.faceEnrolledAt = null;
  user.faceSampleCount = 0;
  await user.save();
  res.json({ ok: true, user: user.toPublic() });
});

/** Whether an email has a face enrolled, for the unlock screen's PIN fallback hint. */
export const status = asyncRoute(async (req, res) => {
  const email = requireEmail(req.query, 'email');
  const user = await User.findOne({ email });
  if (!user) throw unauthorized('Email or PIN is incorrect');
  res.json({ faceEnrolled: Boolean(user.faceEnrolledAt) });
});
