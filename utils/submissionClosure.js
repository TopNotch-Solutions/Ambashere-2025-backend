/** Namibia local time (Africa/Windhoek, UTC+2, no DST). */
const CLOSURE_START = new Date("2026-12-17T16:00:00+02:00");
const CLOSURE_END = new Date("2027-01-06T00:00:00+02:00");

const CLOSURE_MESSAGE =
  "Handset, airtime and Support ticket submissions are closed from 17 December 2026, 16:00 until 6 January 2027, 00:00.";

function isSubmissionsClosed(now = new Date()) {
  const time = now instanceof Date ? now.getTime() : new Date(now).getTime();
  return time >= CLOSURE_START.getTime() && time < CLOSURE_END.getTime();
}

function getSubmissionClosureInfo(now = new Date()) {
  return {
    closed: isSubmissionsClosed(now),
    message: CLOSURE_MESSAGE,
    startsAt: CLOSURE_START.toISOString(),
    endsAt: CLOSURE_END.toISOString(),
  };
}

function blockIfSubmissionsClosed(req, res, next) {
  if (!isSubmissionsClosed()) {
    return next();
  }

  return res.status(403).json({
    success: false,
    closed: true,
    message: CLOSURE_MESSAGE,
  });
}

module.exports = {
  CLOSURE_MESSAGE,
  CLOSURE_START,
  CLOSURE_END,
  isSubmissionsClosed,
  getSubmissionClosureInfo,
  blockIfSubmissionsClosed,
};
