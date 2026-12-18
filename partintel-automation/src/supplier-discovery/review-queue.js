'use strict';

const BLOCKED_REVIEWERS = ['agent', 'n8n', 'system', 'automation', 'workflow', 'bot', 'ai'];

function isImpersonatingReviewer(reviewer) {
  const text = String(reviewer || '').trim().toLowerCase();
  if (!text) return true;
  return BLOCKED_REVIEWERS.indexOf(text) !== -1;
}

function listQueue(store, filter) {
  const status = filter && filter.verificationStatus;
  const origin = filter && filter.dataOrigin;
  return (store.candidates || []).filter(function (candidate) {
    if (status && candidate.verificationStatus !== status) return false;
    if (origin && candidate.dataOrigin !== origin) return false;
    if (filter && filter.demoOnly && !candidate.isDemo) return false;
    if (filter && filter.liveOnly && candidate.isDemo) return false;
    return true;
  });
}

function partitionStore(store) {
  const candidates = store.candidates || [];
  return {
    demonstration: candidates.filter(function (item) { return item.isDemo === true; }),
    liveUnverified: candidates.filter(function (item) {
      return item.isDemo !== true && item.verificationStatus !== 'VERIFIED';
    }),
    humanVerified: candidates.filter(function (item) {
      return item.isDemo !== true && item.verificationStatus === 'VERIFIED';
    }),
  };
}

function exportApproved(store) {
  return (store.candidates || []).filter(function (item) {
    return item.isDemo !== true && item.verificationStatus === 'VERIFIED';
  });
}

module.exports = {
  BLOCKED_REVIEWERS: BLOCKED_REVIEWERS,
  isImpersonatingReviewer: isImpersonatingReviewer,
  listQueue: listQueue,
  partitionStore: partitionStore,
  exportApproved: exportApproved,
};
